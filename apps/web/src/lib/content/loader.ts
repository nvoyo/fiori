import { promises as fs } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { ContentEntryType, DataEntryType } from "astro";
import type { LoaderContext } from "astro/loaders";

/** Astro 在运行时提供 entryTypes，但公开的 LoaderContext 未声明该字段。 */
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
}

/**
 * 单文件多语言 loader。
 *
 * 只支持 Markdown (.md)，每个文件产出「语言数」个 entry，id 形如 `zh/hello-world`。
 * MDX 按源文件延迟渲染，无法使用这里分好的语言正文。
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
export function singleFileI18n({ base }: SingleFileI18nOptions) {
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
				file.endsWith(".md") || /\.mdx$/i.test(file);

			const entryType = entryTypes.get(".md");
			let renderPromise:
				| ReturnType<NonNullable<ContentEntryType["getRenderFunction"]>>
				| undefined;
			const idsByFile = new Map<string, string[]>();

			async function syncFile(filePath: string): Promise<void> {
				const entry = relative(baseDir, filePath).split(sep).join("/");
				if (/\.mdx$/i.test(entry)) {
					throw new Error(
						`${entry}: multilingual content supports only Markdown (.md), not MDX (.mdx)`,
					);
				}
				if (
					!entryType ||
					!("getRenderFunction" in entryType) ||
					!entryType.getRenderFunction
				) {
					logger.warn("[i18n] no Markdown (.md) content entry type");
					return;
				}

				const contents = await fs.readFile(filePath, "utf-8");
				const fileUrl = pathToFileURL(filePath);
				const relativePath = relative(rootDir, filePath).split(sep).join("/");

				const { body, data } = await entryType.getEntryInfo({
					contents,
					fileUrl,
				});

				// translations 只是 loader 的输入约定，必须剥掉再交给 schema
				const { translations: rawTranslations, ...baseData } = data;
				const translations = isTranslationMap(rawTranslations)
					? rawTranslations
					: {};
				if (context.collection === "blog") {
					for (const [locale, fields] of Object.entries(translations)) {
						if (Object.hasOwn(fields, "tags")) {
							throw new Error(
								`${entry}: translations.${locale}.tags is not allowed; define tags at the top level`,
							);
						}
					}
				}

				const slug = entry.slice(0, -".md".length).normalize();
				const sections = splitBodyByLocale(body);
				const defaultBody =
					sections.get(defaultLocale) ?? sections.get("__default__") ?? body;
				const digest = generateDigest(contents);
				renderPromise ??= entryType.getRenderFunction(config);
				const render = await renderPromise;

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

					const rendered = await render({
						id,
						data: parsedData,
						body: localeBody,
						filePath,
						digest,
					});
					store.set({
						id,
						data: parsedData,
						body: localeBody,
						filePath: relativePath,
						// Markdown 未变时，Schema 新增的默认值也必须替换旧条目。
						digest: generateDigest({ digest, data: parsedData }),
						rendered,
						assetImports: rendered.metadata?.imagePaths,
					});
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

			// Astro shares one watcher between all collections. Check the path, not
			// just the extension, and use the same absolute key for sync and unlink.
			const watchedFile = (path: string): string | undefined => {
				const file = resolve(rootDir, path);
				const entry = relative(baseDir, file);
				if (
					!entry ||
					isAbsolute(entry) ||
					entry === ".." ||
					entry.startsWith(`..${sep}`) ||
					!matches(file)
				) {
					return;
				}
				return file;
			};

			const onChange = async (changed: string): Promise<void> => {
				const file = watchedFile(changed);
				if (!file) return;
				try {
					await syncFile(file);
					logger.info(`[i18n] reloaded ${relative(baseDir, file)}`);
				} catch (error) {
					const message =
						error instanceof Error ? error.message : String(error);
					logger.error(`[i18n] failed: ${message}`);
				}
			};
			watcher.on("change", onChange);
			watcher.on("add", onChange);
			watcher.on("unlink", (deleted: string): void => {
				const file = watchedFile(deleted);
				if (!file) return;
				for (const id of idsByFile.get(file) ?? []) store.delete(id);
				idsByFile.delete(file);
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
