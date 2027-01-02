import { mkdir, mkdtemp, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { DataStore, LoaderContext, ParseDataOptions } from "astro/loaders";
import { parseFrontmatter } from "astro/markdown";
import { assert, expect, onTestFinished, test } from "vitest";
import { singleFileI18n } from "../src/lib/content/loader.ts";
import { splitBodyByLocale } from "../src/lib/content/locales.ts";
import { postTags } from "../src/lib/content/tags.ts";
import { createSitemapFilter } from "../src/lib/sitemap-i18n.mts";

const baseLocale = "en";
const locales = [baseLocale, "zh", "ja"];

async function setup() {
	const root = await mkdtemp(join(tmpdir(), "fiori-content-i18n-"));
	onTestFinished(() => rm(root, { recursive: true, force: true }));
	await Promise.all(["pages", "posts"].map((dir) => mkdir(join(root, dir))));
	return root;
}

async function write(root: string, name: string, body: string) {
	const file = join(root, name);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, body);
	return file;
}

function sharedWatcher() {
	type Event = "add" | "change" | "unlink";
	type Listener = (file: string) => void | Promise<void>;
	const listeners = new Map<Event, Listener[]>();
	return {
		add() {},
		on(event: Event, callback: Listener) {
			const callbacks = listeners.get(event) ?? [];
			callbacks.push(callback);
			listeners.set(event, callbacks);
		},
		async emit(event: Event, file: string) {
			for (const callback of listeners.get(event) ?? []) await callback(file);
		},
	};
}

type Entry = Parameters<DataStore["set"]>[0];
type Input = ParseDataOptions<Entry["data"]>;

function loaderFixture(
	root: string,
	base: "pages" | "posts",
	watcher?: ReturnType<typeof sharedWatcher>,
) {
	const entries = new Map<string, Entry>();
	const errors: string[] = [];
	const deleted: string[] = [];
	const filesRead: string[] = [];
	const loader = singleFileI18n({ base: `./${base}/` });
	return {
		entries,
		errors,
		deleted,
		filesRead,
		load: (parseData: (input: Input) => Entry["data"] = ({ data }) => data) => {
			const context = {
				collection: base === "posts" ? "blog" : "pages",
				config: {
					root: pathToFileURL(`${root}/`),
					i18n: { defaultLocale: baseLocale, locales },
				},
				watcher,
				entryTypes: new Map([
					[
						".md",
						{
							getEntryInfo({
								contents,
								fileUrl,
							}: {
								contents: string;
								fileUrl: URL;
							}) {
								filesRead.push(fileURLToPath(fileUrl));
								const { content, frontmatter } = parseFrontmatter(contents, {
									frontmatter: "empty-with-spaces",
								});
								return { body: content.trim(), data: frontmatter };
							},
							getRenderFunction:
								() =>
								({ body }: { body: string }) => ({ html: body }),
						},
					],
				]),
				store: {
					keys: () => [...entries.keys()],
					set: (entry: Entry) => {
						const old = entries.get(entry.id);
						if (
							entry.digest &&
							old?.digest === entry.digest &&
							old.filePath === entry.filePath
						) {
							return false;
						}
						entries.set(entry.id, entry);
						return true;
					},
					delete: (id: string) => {
						deleted.push(id);
						return entries.delete(id);
					},
				},
				logger: {
					error: (error: string) => errors.push(error),
					info() {},
					warn() {},
				},
				parseData,
				generateDigest: (value: unknown) => JSON.stringify(value),
			};
			// Only the parts of the Astro context exercised by this loader are mocked.
			return loader.load(context as unknown as LoaderContext);
		},
	};
}

test("explicit default sections override the preamble and repeated sections concatenate", () => {
	const sections = splitBodyByLocale(
		"intro<!-- locale:zh -->甲<!-- locale:en -->body<!-- locale:zh -->乙",
		"en",
	);
	expect(sections.get("en")).toBe("body");
	expect(sections.get("zh")).toBe("甲乙");
	expect(splitBodyByLocale("intro<!-- locale:zh -->甲", "en").get("en")).toBe(
		"intro",
	);
});

test("a shared watcher updates only the owning collection on add/change/unlink", async () => {
	const root = await setup();
	const watcher = sharedWatcher();
	const pages = loaderFixture(root, "pages", watcher);
	const posts = loaderFixture(root, "posts", watcher);
	await Promise.all([pages.load(), posts.load()]);

	const pageFile = await write(root, "pages/..draft.md", "page body");
	const postFile = await write(root, "posts/..draft.md", "post body");
	const siblingFile = await write(root, "pages-copy/..draft.md", "outside");
	await watcher.emit("add", pageFile);
	await watcher.emit("add", "posts/..draft.md");
	await watcher.emit("add", siblingFile);
	expect([...pages.entries.keys()]).toStrictEqual(
		locales.map((id) => `${id}/..draft`),
	);
	expect([...posts.entries.keys()]).toStrictEqual([...pages.entries.keys()]);

	await writeFile(pageFile, "revised page body");
	await watcher.emit("change", siblingFile);
	await watcher.emit("change", pageFile);
	expect(pages.entries.get("en/..draft")?.body).toBe("revised page body");
	expect(posts.entries.get("en/..draft")?.body).toBe("post body");
	expect(pages.entries.size).toBe(locales.length);
	expect(posts.entries.size).toBe(locales.length);

	await unlink(siblingFile);
	await watcher.emit("unlink", siblingFile);
	await unlink(pageFile);
	await watcher.emit("unlink", "pages/..draft.md");
	expect(pages.entries.size).toBe(0);
	expect(posts.entries.size).toBe(locales.length);
	expect(posts.deleted).toStrictEqual([]);
	await unlink(postFile);
	await watcher.emit("unlink", postFile);
	expect(posts.entries.size).toBe(0);
	expect([...pages.errors, ...posts.errors]).toStrictEqual([]);
});

test("loader and sitemap agree on Unicode paths and ignore frontmatter-only locale markers", async () => {
	const root = await setup();
	const filename = "posts/指南/cafe\u0301#1.md";
	const file = await write(
		root,
		filename,
		[
			"---",
			"title: Base title",
			"description: '<!-- locale:ja -->'",
			"translations:",
			"  ja:",
			"    title: Japanese title",
			"---",
			"Base copy",
			"<!-- locale:zh -->",
			"中文正文",
		].join("\r\n"),
	);
	const posts = loaderFixture(root, "posts");
	await posts.load();
	expect(posts.filesRead).toStrictEqual([file]);
	const slug = "指南/café#1";
	const en = posts.entries.get(`en/${slug}`);
	const zh = posts.entries.get(`zh/${slug}`);
	const ja = posts.entries.get(`ja/${slug}`);
	expect(zh?.rendered?.html.trim()).toBe("中文正文");
	expect(ja?.rendered?.html).toBe(en?.rendered?.html);
	expect(ja?.filePath).toBe(filename);
	expect(ja?.data.title).toBe("Japanese title");
	expect(ja?.data.translated).toBe(false);
	expect(ja?.data.partial).toBe(true);
	expect(zh?.data.translated).toBe(true);
	expect(zh?.data.partial).toBe(false);
	expect(ja?.data).not.toHaveProperty("translations");

	const filter = createSitemapFilter({
		baseLocale,
		locales,
		contentRoot: root,
	});
	const url = "https://example.test/blog/指南/caf%C3%A9%231/";
	const zhUrl =
		"https://example.test/zh/blog/%e6%8c%87%e5%8d%97/cafe%CC%81%231/";
	const jaUrl = "https://example.test/ja/blog/指南/café%231/";
	expect(filter(url)).toBe(true);
	expect(filter(zhUrl)).toBe(true);
	expect(filter(jaUrl)).toBe(false);
	expect(filter("https://example.test/ja/blog/")).toBe(true);
});

test("sitemap does not treat an encoded slash as a directory separator", async () => {
	const root = await setup();
	await write(root, "pages/foo/bar.md", "Base only");
	const filter = createSitemapFilter({
		baseLocale,
		locales,
		contentRoot: root,
	});
	expect(filter("https://example.test/zh/foo/bar/")).toBe(false);
	expect(filter("https://example.test/zh/foo%2fbar/")).toBe(true);
});

test("unchanged Markdown picks up new tag defaults in a warm content store", async () => {
	const root = await setup();
	await write(root, "posts/untagged.md", "Original body");
	const posts = loaderFixture(root, "posts");
	await posts.load();
	const id = "en/untagged";
	expect(posts.entries.get(id)?.data.tags).toBe(undefined);
	const withTags = ({ data }: Input) => ({
		...data,
		tags: postTags.parse(data.tags),
	});
	await posts.load(withTags);
	const updated = posts.entries.get(id);
	assert.isDefined(updated);
	expect(updated.data.tags).toStrictEqual([]);
	await posts.load(withTags);
	expect(posts.entries.get(id)).toBe(updated);
});

test("post tags belong to the source, not individual translations", async () => {
	const root = await setup();
	await write(
		root,
		"posts/example.md",
		"---\ntags: [Astro]\ntranslations:\n  ja:\n    tags: [Vue]\n---\nBody",
	);
	await expect(loaderFixture(root, "posts").load()).rejects.toThrow(
		/example\.md: translations\.ja\.tags/,
	);
});

test("multilingual source directories report MDX during scans and watcher updates", async () => {
	const root = await setup();
	const watcher = sharedWatcher();
	const pages = loaderFixture(root, "pages", watcher);
	await pages.load();
	const post = await write(root, "posts/not-supported.mdx", "# MDX");
	await watcher.emit("add", post);
	expect(pages.errors).toStrictEqual([]);
	const page = await write(root, "pages/not-supported.mdx", "# MDX");
	await watcher.emit("add", page);
	const message =
		/not-supported\.mdx.*supports only Markdown \(\.md\), not MDX/;
	expect(pages.errors[0]).toMatch(message);
	expect(pages.entries.size).toBe(0);
	await expect(pages.load()).rejects.toThrow(message);
	expect(() =>
		createSitemapFilter({ baseLocale, locales, contentRoot: root }),
	).toThrow(message);
});
