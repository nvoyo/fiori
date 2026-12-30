import { promises as fs } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { ContentEntryType, DataEntryType } from "astro";
import type { LoaderContext } from "astro/loaders";

/** loader 运行时会拿到 entryTypes，但 astro 的公开 `LoaderContext` 类型还没声明它。 */
type ContextWithEntryTypes = LoaderContext & {
	entryTypes: Map<string, ContentEntryType | DataEntryType>;
};

type EntryType = ContentEntryType | DataEntryType;

/**
 * Astro 的 `LoaderContext` 缺 `entryTypes` 字段（官方 glob loader 自己也用它，
 * 只是没写进 .d.ts）。这是上游的类型缺口，所以集中在这一处做一次断言，
 * 其余代码全部走真实类型。
 */
function getEntryTypes(context: LoaderContext): Map<string, EntryType> {
	const { entryTypes } = context as ContextWithEntryTypes;
	if (!entryTypes) {
		throw new Error(
			"[single-file-i18n] 运行时未提供 entryTypes，Astro 版本可能已变更",
		);
	}
	return entryTypes;
}

/** 只有 content 类型（.md/.mdx）才有渲染能力；data 类型（.json/.yaml）没有。 */
function isContentEntryType(
	entryType: EntryType,
): entryType is ContentEntryType {
	return "getRenderFunction" in entryType || "contentModuleTypes" in entryType;
}

/** frontmatter 里的 `translations:` 是否形如 `{ zh: { title: ... } }`。 */
function isTranslationMap(
	value: unknown,
): value is Record<string, Record<string, unknown>> {
	if (typeof value !== "object" || value === null) return false;
	return Object.values(value).every(
		(entry) => typeof entry === "object" && entry !== null,
	);
}

/** 从 astro 配置里取语言列表，兼容 `string` 和 `{ path, codes }` 两种写法。 */
function readLocales(config: LoaderContext["config"]): {
	defaultLocale: string;
	locales: readonly string[];
} {
	const i18n = config.i18n;
	const defaultLocale = i18n?.defaultLocale ?? "en";
	const configured = i18n?.locales ?? [defaultLocale];
	const locales = configured.map((entry) =>
		typeof entry === "string" ? entry : entry.path,
	);
	return { defaultLocale, locales };
}

export interface SingleFileI18nOptions {
	/** 内容目录，相对 `config.root` 的 URL 字符串，或绝对 URL。 */
	base: string;
	/** 参与加载的扩展名，默认 `.md` / `.mdx`。 */
	extensions?: readonly string[];
}

/**
 * 单文件多语言 loader。
 *
 * 一个 .md 文件产出「语言数」个 collection entry，id 形如 `zh/hello-world`。
 * 语言列表来自 astro 配置的 `i18n.locales`，而 `astro.config.mjs` 又是从
 * `packages/i18n/project.inlang/settings.json` 读的 —— 全链路只有一个真源，
 * 加语言不需要改这里的任何代码。
 *
 * frontmatter 约定：
 *   translations:
 *     zh:
 *       title: ...
 *       description: ...
 * 正文用 `<!-- locale:zh -->` 分段，第一段（无标记）属于 baseLocale。
 */
export function singleFileI18n({
	base,
	extensions = [".md", ".mdx"],
}: SingleFileI18nOptions) {
	return {
		name: "i18n-loader",
		load: async (context: LoaderContext): Promise<void> => {
			const { config, logger, parseData, store, generateDigest, watcher } =
				context;
			const entryTypes = getEntryTypes(context);

			const { defaultLocale, locales } = readLocales(config);

			const baseUrl = new URL(base, config.root);
			if (!baseUrl.pathname.endsWith("/")) baseUrl.pathname += "/";
			const baseDir = fileURLToPath(baseUrl);
			const rootDir = fileURLToPath(config.root);
			const matches = (file: string): boolean =>
				extensions.some((ext) => file.endsWith(ext));

			/** entryType → 已创建的渲染函数，避免每个文件重复初始化 parser */
			const renderFnByType = new Map<
				ContentEntryType,
				Awaited<ReturnType<NonNullable<ContentEntryType["getRenderFunction"]>>>
			>();
			const idsByFile = new Map<string, string[]>();

			async function syncFile(filePath: string): Promise<void> {
				const entry = relative(baseDir, filePath).replace(/\\/g, "/");
				const ext = `.${filePath.split(".").at(-1) ?? ""}`;
				const entryType = entryTypes.get(ext);

				if (!entryType) {
					logger.warn(`[i18n] no entry type for ${ext}`);
					return;
				}
				if (!isContentEntryType(entryType)) {
					logger.warn(`[i18n] ${ext} is not a content entry type`);
					return;
				}

				const contents = await fs.readFile(filePath, "utf-8");
				const fileUrl = new URL(entry, baseUrl);
				const relativePath = relative(rootDir, filePath).replace(/\\/g, "/");

				const { body, data } = await entryType.getEntryInfo({
					contents,
					fileUrl,
				});

				// translations 只是 loader 的输入约定，必须剥掉再交给 schema
				const { translations: rawTranslations, ...baseData } = data;
				const translations = isTranslationMap(rawTranslations)
					? rawTranslations
					: {};

				const slug = entry.replace(/\.(md|mdx)$/, "");
				const sections = splitBodyByLocale(body);
				const defaultBody =
					sections.get(defaultLocale) ?? sections.get("__default__") ?? body;
				const digest = generateDigest(contents);
				// MDX 需要 deferredRender，和 glob.js 的判定一致
				const isDeferred = "contentModuleTypes" in entryType;

				const ids: string[] = [];
				for (const locale of locales) {
					const id = `${locale}/${slug}`;
					ids.push(id);

					const overrides = translations[locale] ?? {};
					const localeData = {
						...baseData,
						...overrides,
						translated: locale === defaultLocale || sections.has(locale),
						partial:
							locale !== defaultLocale &&
							!sections.has(locale) &&
							Object.keys(overrides).length > 0,
					};
					const localeBody = sections.get(locale) ?? defaultBody;

					const parsedData = await parseData({
						id,
						data: localeData,
						filePath,
					});

					const entryBase = {
						id,
						data: parsedData,
						body: localeBody,
						filePath: relativePath,
						digest,
					};

					if (isDeferred) {
						store.set({ ...entryBase, deferredRender: true });
					} else {
						let render = renderFnByType.get(entryType);
						if (!render && entryType.getRenderFunction) {
							render = await entryType.getRenderFunction(config);
							renderFnByType.set(entryType, render);
						}
						const rendered = await render?.({
							id,
							data: parsedData,
							body: localeBody,
							filePath,
							digest,
						});
						store.set({
							...entryBase,
							rendered,
							assetImports: rendered?.metadata?.imagePaths,
						});
					}
				}
				idsByFile.set(filePath, ids);
			}

			const files = (await walk(baseDir)).filter(matches);
			logger.info(
				`[i18n] ${files.length} file(s) × ${locales.length} locale(s)`,
			);

			const untouched = new Set(store.keys());
			for (const file of files) await syncFile(file);
			for (const ids of idsByFile.values())
				for (const id of ids) untouched.delete(id);
			for (const id of untouched) store.delete(id);

			if (!watcher) return;
			watcher.add(baseDir);

			const onChange = async (changed: string): Promise<void> => {
				if (!matches(changed)) return;
				try {
					await syncFile(changed);
					logger.info(`[i18n] reloaded ${relative(baseDir, changed)}`);
				} catch (error) {
					const message =
						error instanceof Error ? error.message : String(error);
					logger.error(`[i18n] failed: ${message}`);
				}
			};
			watcher.on("change", onChange);
			watcher.on("add", onChange);
			watcher.on("unlink", (deleted: string): void => {
				if (!matches(deleted)) return;
				for (const id of idsByFile.get(deleted) ?? []) store.delete(id);
				idsByFile.delete(deleted);
			});
		},
	};
}

async function walk(dir: string): Promise<string[]> {
	const out: string[] = [];
	const entries = await fs
		.readdir(dir, { withFileTypes: true })
		.catch((): never[] => []);
	for (const entry of entries) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) out.push(...(await walk(full)));
		else out.push(full);
	}
	return out;
}

/** "a<!-- locale:zh -->b" → Map{ __default__: "a", zh: "b" } */
function splitBodyByLocale(body: string): Map<string, string> {
	const map = new Map<string, string>();
	const marker = /<!--\s*locale:([\w-]+)\s*-->/g;
	const segments: { locale: string; text: string }[] = [];
	let current = "__default__";
	let last = 0;
	for (const match of body.matchAll(marker)) {
		segments.push({ locale: current, text: body.slice(last, match.index) });
		current = match[1] ?? current;
		last = match.index + match[0].length;
	}
	segments.push({ locale: current, text: body.slice(last) });
	for (const segment of segments)
		map.set(segment.locale, (map.get(segment.locale) ?? "") + segment.text);
	return map;
}
