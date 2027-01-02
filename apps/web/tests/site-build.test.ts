import { execFileSync } from "node:child_process";
import {
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, assert, beforeAll, expect, test } from "vitest";

const web = new URL("../", import.meta.url);
const content = new URL("../../packages/content/src/", web);
const astro = join(
	dirname(fileURLToPath(import.meta.resolve("astro/package.json"))),
	"bin/astro.mjs",
);
// Astro moves assets by rename, so the test outDir must be on the same filesystem.
let outDir: string;
let sitemap: string;
const fixtures: URL[] = [];
const postSlug = "fiori-test-缺译";
const pageSlug = "fiori-test-card";
const postPath = `blog/${postSlug}/`;

function fixture(path: string, text: string) {
	const url = new URL(path, content);
	writeFileSync(url, text, { flag: "wx" });
	fixtures.push(url);
}

const read = (file: string) => readFileSync(join(outDir, file), "utf8");

beforeAll(() => {
	outDir = mkdtempSync(fileURLToPath(new URL(".site-build-test-", web)));
	fixture(
		`posts/${postSlug}.md`,
		`---
title: Regression post
description: Temporary test article
pubDate: "2026-12-12"
updatedDate: "2026-12-13"
tags: [Fiori Test, Another Tag]
---

<!-- locale:en -->

English source for the untranslated article.

<!-- locale:zh -->

文章中文译文。
`,
	);
	fixture(
		"posts/fiori-tag-newer.md",
		`---
title: Newer tagged post
description: Another article in the same archive
pubDate: "2026-12-14"
tags: [Fiori Test]
---
Newer post.
`,
	);
	fixture(
		"posts/fiori-no-tags.md",
		`---
title: Post without tags
description: No tags supplied
pubDate: "2026-12-11"
---
No tags.
`,
	);
	fixture(
		`pages/${pageSlug}.md`,
		`---
title: Regression page
description: Temporary test page
linkCards:
  - name: English card name
    description: English card description
    url: https://example.net/
    translations:
      zh:
        name: 中文卡片名
      ja:
        description: 日本語の説明
---

Unmarked English source for the untranslated page.
`,
	);
	execFileSync(process.execPath, [astro, "build", "--outDir", outDir], {
		cwd: web,
		env: { ...process.env, TZ: "America/Los_Angeles" },
		stdio: "inherit",
	});
	sitemap = readdirSync(outDir)
		.filter((file) => /^sitemap-\d+\.xml$/.test(file))
		.map(read)
		.join("\n");
}, 120_000);

afterAll(() => {
	for (const url of fixtures) rmSync(url, { force: true });
	if (outDir) rmSync(outDir, { recursive: true, force: true });
});

function canonicalUrl() {
	const ja = read(`ja/${postPath}index.html`);
	const canonical = ja.match(
		/<link\b[^>]*\brel="canonical"[^>]*\bhref="([^"]+)"/,
	)?.[1];
	assert.isDefined(canonical, "Missing fallback canonical link");
	return canonical;
}

test("fallback pages use the original body and canonical URL", () => {
	const ja = read(`ja/${postPath}index.html`);
	const canonical = canonicalUrl();
	expect(decodeURI(new URL(canonical).pathname)).toBe(`/${postPath}`);
	expect(ja).toMatch(/<p>English source for the untranslated article\.<\/p>/);
	expect(read(`zh/${postPath}index.html`)).toMatch(/<p>文章中文译文。<\/p>/);
	expect(ja).not.toMatch(/<link\b[^>]*\bhreflang="ja"/);
});

test("sitemap lists only real translations and their alternate links", () => {
	const canonical = canonicalUrl();
	const zhUrl = new URL(`/zh/${postPath}`, canonical).href;
	const jaUrl = new URL(`/ja/${postPath}`, canonical).href;
	const entries = sitemap.match(/<url>[\s\S]*?<\/url>/g) ?? [];
	for (const url of [canonical, zhUrl]) {
		const entry = entries.find((item) => item.includes(`<loc>${url}</loc>`));
		expect(entry).toContain(`hreflang="en" href="${canonical}"`);
		expect(entry).toContain(`hreflang="zh" href="${zhUrl}"`);
		expect(entry).not.toContain('hreflang="ja"');
	}
	expect(sitemap).not.toContain(jaUrl);
	const pageUrl = new URL(`/${pageSlug}/`, canonical).href;
	const page = entries.find((item) => item.includes(`<loc>${pageUrl}</loc>`));
	assert.isDefined(page);
	expect(page).not.toContain("hreflang=");
	for (const locale of ["zh", "ja"]) {
		expect(sitemap).not.toContain(
			new URL(`/${locale}/${pageSlug}/`, canonical).href,
		);
	}
});

test("RSS contains only the default language, newest first", () => {
	const rss = read("rss.xml");
	expect(rss).toContain("<language>en</language>");
	expect(rss).toMatch(
		/Newer tagged post[\s\S]*Regression post[\s\S]*Post without tags/,
	);
	expect(rss).toContain(`<link>${canonicalUrl()}</link>`);
	expect(rss.match(/<title>Regression post<\/title>/g)).toHaveLength(1);
});

test("calendar dates survive a build in a different time zone", () => {
	const english = read(`${postPath}index.html`);
	expect(english).toMatch(/<time\b[^>]*>Dec 12, 2026<\/time>/);
	expect(english).toMatch(/Dec 13, 2026/);
});

test("localized tag indexes, archives and post links agree", () => {
	const canonical = canonicalUrl();
	for (const [prefix, label, title] of [
		["", "Tags", "Articles under tag Fiori Test:"],
		["zh/", "标签", "标签 Fiori Test 下的文章："],
		["ja/", "タグ", "Fiori Test タグの記事一覧："],
	]) {
		const indexPath = `${prefix}tag/`;
		const index = read(`${indexPath}index.html`);
		const indexUrl = new URL(`/${indexPath}`, canonical).href;
		expect(index).toContain(`rel="canonical" href="${indexUrl}"`);
		expect(sitemap).toContain(`<loc>${indexUrl}</loc>`);
		const main = index.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
		assert.isDefined(main);
		expect(main).toMatch(/Another Tag[\s\S]*Fiori Test[\s\S]*Uncategorized/);
		const links = Array.from(
			main.matchAll(/<a\b[^>]*href="([^"]+)"/g),
			(match) => match[1],
		);
		const archives = readdirSync(join(outDir, indexPath), {
			withFileTypes: true,
		})
			.filter((entry) => entry.isDirectory())
			.map((entry) => `/${indexPath}${entry.name}/`);
		expect(links.sort()).toStrictEqual(archives.sort());

		const archivePath = `${indexPath}fiori-test/`;
		const archive = read(`${archivePath}index.html`);
		for (const [html, current] of [
			[index, "page"],
			[archive, "location"],
		]) {
			const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0];
			expect(nav).toContain(`href="/${indexPath}" aria-current="${current}"`);
			expect(nav).toContain(`>${label}</a>`);
		}
		const url = new URL(`/${archivePath}`, canonical).href;
		expect(archive).toContain(title);
		expect(archive).toContain(`rel="canonical" href="${url}"`);
		expect(sitemap).toContain(`<loc>${url}</loc>`);
		expect(archive).toMatch(/Newer tagged post[\s\S]*Regression post/);
		expect(archive.match(/Regression post/g)?.length).toBe(1);
		expect(archive).not.toMatch(/Post without tags/);
		expect(archive).toContain(`href="/${prefix}blog/${postSlug}/"`);
		const other = read(`${prefix}tag/another-tag/index.html`);
		expect(other).toMatch(/Regression post/);
		expect(other).not.toMatch(/Newer tagged post/);
		const untagged = read(`${prefix}tag/uncategorized/index.html`);
		expect(untagged).toMatch(/Post without tags/);
		expect(untagged).not.toMatch(/Regression post|Newer tagged post/);
		for (const page of [
			archive,
			read(`${prefix}blog/index.html`),
			read(`${prefix}${postPath}index.html`),
		]) {
			expect(page).toContain(`href="/${archivePath}"`);
			expect(page).toContain(`href="/${prefix}tag/another-tag/"`);
		}
		if (prefix === "ja/") {
			expect(archive).toMatch(/未翻訳/);
			expect(archive).toMatch(/<h2\b[^>]*lang="en"[^>]*>\s*Regression post/);
		}
	}
});

test("link cards localize each field independently without hydration", () => {
	for (const [lang, nameLang, name, descriptionLang, description] of [
		["en", "en", "English card name", "en", "English card description"],
		["zh", "zh", "中文卡片名", "en", "English card description"],
		["ja", "en", "English card name", "ja", "日本語の説明"],
	]) {
		const prefix = lang === "en" ? "" : `${lang}/`;
		const page = read(`${prefix}${pageSlug}/index.html`);
		expect(page).toMatch(
			/<p>Unmarked English source for the untranslated page\.<\/p>/,
		);
		const cards = page.match(
			/<section\b[^>]*\baria-labelledby="page-links-title"[^>]*>([\s\S]*?)<\/section>/,
		)?.[1];
		expect(cards, `Missing cards in ${lang}`).toBeTruthy();
		expect(cards).toMatch(/href="https:\/\/example\.net\/"/);
		expect(cards).toMatch(
			new RegExp(`<span\\b[^>]*lang="${nameLang}"[^>]*>${name}</span>`),
		);
		expect(cards).toMatch(
			new RegExp(
				`<span\\b[^>]*lang="${descriptionLang}"[^>]*>${description}</span>`,
			),
		);
		expect(cards).not.toMatch(/<astro-island\b/);
	}
});
