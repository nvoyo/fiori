import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseFrontmatter } from "astro/markdown";
import {
	scanContentLocales,
	sitemapI18n,
	toBarePath,
} from "../config/sitemap-i18n.mjs";
import { singleFileI18n } from "../src/lib/content/loader.ts";
import { postTags } from "../src/lib/content/tags.ts";

const baseLocale = "en";
const locales = [baseLocale, "zh", "ja"];

async function setup(t) {
	const root = await mkdtemp(join(tmpdir(), "fiori-content-i18n-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await Promise.all(["pages", "posts"].map((dir) => mkdir(join(root, dir))));
	return root;
}

async function write(root, name, body) {
	const file = join(root, name);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, body);
	return file;
}

function sharedWatcher() {
	const listeners = new Map();
	return {
		add() {},
		on(event, callback) {
			const callbacks = listeners.get(event) ?? [];
			callbacks.push(callback);
			listeners.set(event, callbacks);
		},
		async emit(event, file) {
			for (const callback of listeners.get(event) ?? []) await callback(file);
		},
	};
}

function loaderFixture(root, base, watcher) {
	const entries = new Map();
	const errors = [];
	const deleted = [];
	const filesRead = [];
	const loader = singleFileI18n({ base: `./${base}/` });
	return {
		entries,
		errors,
		deleted,
		filesRead,
		load: (parseData = ({ data }) => data) =>
			loader.load({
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
							getEntryInfo({ contents, fileUrl }) {
								filesRead.push(fileURLToPath(fileUrl));
								const { content, frontmatter } = parseFrontmatter(contents, {
									frontmatter: "empty-with-spaces",
								});
								return { body: content.trim(), data: frontmatter };
							},
							getRenderFunction:
								() =>
								({ body }) => ({ html: body }),
						},
					],
				]),
				store: {
					keys: () => entries.keys(),
					set: (entry) => {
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
					delete: (id) => {
						deleted.push(id);
						return entries.delete(id);
					},
				},
				logger: { error: (error) => errors.push(error), info() {}, warn() {} },
				parseData,
				generateDigest: (value) => JSON.stringify(value),
			}),
	};
}

test("a shared watcher updates only the owning collection on add/change/unlink", async (t) => {
	const root = await setup(t);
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
	assert.deepEqual(
		[...pages.entries.keys()],
		locales.map((id) => `${id}/..draft`),
	);
	assert.deepEqual([...posts.entries.keys()], [...pages.entries.keys()]);

	await writeFile(pageFile, "revised page body");
	await watcher.emit("change", siblingFile);
	await watcher.emit("change", pageFile);
	assert.equal(pages.entries.get("en/..draft")?.body, "revised page body");
	assert.equal(posts.entries.get("en/..draft")?.body, "post body");
	assert.equal(pages.entries.size, locales.length);
	assert.equal(posts.entries.size, locales.length);

	await unlink(siblingFile);
	await watcher.emit("unlink", siblingFile);
	await unlink(pageFile);
	await watcher.emit("unlink", "pages/..draft.md");
	assert.equal(pages.entries.size, 0);
	assert.equal(posts.entries.size, locales.length);
	assert.deepEqual(posts.deleted, []);
	await unlink(postFile);
	await watcher.emit("unlink", postFile);
	assert.equal(posts.entries.size, 0);
	assert.deepEqual([...pages.errors, ...posts.errors], []);
});

test("loader and sitemap agree on Unicode paths and ignore frontmatter-only locale markers", async (t) => {
	const root = await setup(t);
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
	assert.deepEqual(posts.filesRead, [file]);
	const slug = "指南/café#1";
	const en = posts.entries.get(`en/${slug}`);
	const zh = posts.entries.get(`zh/${slug}`);
	const ja = posts.entries.get(`ja/${slug}`);
	assert.equal(zh?.rendered.html.trim(), "中文正文");
	assert.equal(ja?.rendered.html, en?.rendered.html);
	assert.equal(ja?.filePath, filename);
	assert.equal(ja?.data.title, "Japanese title");
	assert.equal(ja?.data.translated, false);
	assert.equal(ja?.data.partial, true);
	assert.equal(zh?.data.translated, true);
	assert.equal(zh?.data.partial, false);
	assert.ok(!("translations" in ja.data));

	const contentRoot = root;
	const { filter, serialize } = sitemapI18n({
		baseLocale,
		locales,
		contentRoot,
	});
	const url = "https://example.test/blog/指南/caf%C3%A9%231/";
	const zhUrl =
		"https://example.test/zh/blog/%e6%8c%87%e5%8d%97/cafe%CC%81%231/";
	const jaUrl = "https://example.test/ja/blog/指南/café%231/";
	assert.equal(filter(url), true);
	assert.equal(filter(zhUrl), true);
	assert.equal(filter(jaUrl), false);
	assert.equal(filter("https://example.test/ja/blog/"), true);
	const links = [
		{ url, lang: "en" },
		{ url: zhUrl, lang: "zh" },
		{ url: jaUrl, lang: "ja" },
	];
	assert.deepEqual(serialize({ url: zhUrl, links }).links, links.slice(0, 2));
	assert.equal(
		toBarePath("https://example.test/zh/foo%2fbar/", locales, baseLocale),
		"/foo%2Fbar/",
	);
});

test("unchanged Markdown picks up new tag defaults in a warm content store", async (t) => {
	const root = await setup(t);
	await write(root, "posts/untagged.md", "Original body");
	const posts = loaderFixture(root, "posts");
	await posts.load();
	const id = "en/untagged";
	assert.equal(posts.entries.get(id).data.tags, undefined);
	const withTags = ({ data }) => ({ ...data, tags: postTags.parse(data.tags) });
	await posts.load(withTags);
	const updated = posts.entries.get(id);
	assert.deepEqual(updated.data.tags, []);
	await posts.load(withTags);
	assert.equal(posts.entries.get(id), updated);
});

test("post tags belong to the source, not individual translations", async (t) => {
	const root = await setup(t);
	await write(
		root,
		"posts/example.md",
		"---\ntags: [Astro]\ntranslations:\n  ja:\n    tags: [Vue]\n---\nBody",
	);
	await assert.rejects(
		loaderFixture(root, "posts").load(),
		/example\.md: translations\.ja\.tags/,
	);
});

test("multilingual source directories report MDX during scans and watcher updates", async (t) => {
	const root = await setup(t);
	const watcher = sharedWatcher();
	const pages = loaderFixture(root, "pages", watcher);
	await pages.load();
	const post = await write(root, "posts/not-supported.mdx", "# MDX");
	await watcher.emit("add", post);
	assert.deepEqual(pages.errors, []);
	const page = await write(root, "pages/not-supported.mdx", "# MDX");
	await watcher.emit("add", page);
	const message =
		/not-supported\.mdx.*supports only Markdown \(\.md\), not MDX/;
	assert.match(pages.errors[0], message);
	assert.equal(pages.entries.size, 0);
	await assert.rejects(pages.load(), message);
	assert.throws(() => scanContentLocales(baseLocale, root), message);
});
