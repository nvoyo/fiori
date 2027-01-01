import assert from "node:assert/strict";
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

const web = new URL("../", import.meta.url);
const content = new URL("../../packages/content/src/", web);
const astro = join(
	dirname(fileURLToPath(import.meta.resolve("astro/package.json"))),
	"bin/astro.mjs",
);
// Astro moves assets by rename, so the test outDir must be on the same filesystem.
const outDir = mkdtempSync(fileURLToPath(new URL(".site-build-test-", web)));
const fixtures = [];
const postSlug = "fiori-test-缺译";
const pageSlug = "fiori-test-card";

function fixture(path, text) {
	const url = new URL(path, content);
	writeFileSync(url, text, { flag: "wx" });
	fixtures.push(url);
}

function assertSitemap(sitemap, canonical, chinese, japanese) {
	const entries = sitemap.match(/<url>[\s\S]*?<\/url>/g) ?? [];
	for (const url of [canonical, chinese]) {
		const entry = entries.find((item) => item.includes(`<loc>${url}</loc>`));
		assert.ok(entry, `Expected sitemap entry ${url}`);
		assert.ok(
			entry.includes(`hreflang="en" href="${canonical}"`),
			`Missing English alternate on ${url}`,
		);
		assert.ok(
			entry.includes(`hreflang="zh" href="${chinese}"`),
			`Missing Chinese alternate on ${url}`,
		);
	}
	assert.ok(
		!sitemap.includes(japanese),
		`Fallback should be excluded: ${japanese}`,
	);
}

try {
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
	const read = (path) => readFileSync(join(outDir, path), "utf8");
	const sitemap = readdirSync(outDir)
		.filter((file) => /^sitemap-\d+\.xml$/.test(file))
		.map(read)
		.join("\n");
	const path = `blog/${postSlug}/`;
	const ja = read(`ja/${path}index.html`);
	const canonical = ja.match(
		/<link\b[^>]*\brel="canonical"[^>]*\bhref="([^"]+)"/,
	)?.[1];
	assert.ok(canonical, "Missing fallback canonical link");
	assert.equal(decodeURI(new URL(canonical).pathname), `/${path}`);
	const zhUrl = new URL(`/zh/${path}`, canonical).href;
	const jaUrl = new URL(`/ja/${path}`, canonical).href;
	assert.match(ja, /<p>English source for the untranslated article\.<\/p>/);
	assert.match(read(`zh/${path}index.html`), /<p>文章中文译文。<\/p>/);
	assert.doesNotMatch(ja, /<link\b[^>]*\bhreflang="ja"/);
	assertSitemap(sitemap, canonical, zhUrl, jaUrl);
	const english = read(`${path}index.html`);
	assert.match(english, /<time\b[^>]*>Dec 12, 2026<\/time>/);
	assert.match(english, /Dec 13, 2026/);

	for (const [prefix, label, title] of [
		["", "Tags", "Articles under tag Fiori Test:"],
		["zh/", "标签", "标签 Fiori Test 下的文章："],
		["ja/", "タグ", "Fiori Test タグの記事一覧："],
	]) {
		const indexPath = `${prefix}tag/`;
		const index = read(`${indexPath}index.html`);
		const indexUrl = new URL(`/${indexPath}`, canonical).href;
		assert.ok(index.includes(`rel="canonical" href="${indexUrl}"`));
		assert.ok(sitemap.includes(`<loc>${indexUrl}</loc>`));
		const main = index.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
		assert.ok(main);
		assert.match(main, /Another Tag[\s\S]*Fiori Test[\s\S]*Uncategorized/);
		const links = Array.from(
			main.matchAll(/<a\b[^>]*href="([^"]+)"/g),
			(match) => match[1],
		);
		const archives = readdirSync(join(outDir, indexPath), {
			withFileTypes: true,
		})
			.filter((entry) => entry.isDirectory())
			.map((entry) => `/${indexPath}${entry.name}/`);
		assert.deepEqual(links.sort(), archives.sort());

		const archivePath = `${indexPath}fiori-test/`;
		const archive = read(`${archivePath}index.html`);
		for (const [html, current] of [
			[index, "page"],
			[archive, "location"],
		]) {
			const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0];
			assert.ok(
				nav?.includes(`href="/${indexPath}" aria-current="${current}"`),
			);
			assert.ok(nav.includes(`>${label}</a>`));
		}
		const url = new URL(`/${archivePath}`, canonical).href;
		assert.ok(archive.includes(title));
		assert.ok(archive.includes(`rel="canonical" href="${url}"`));
		assert.ok(sitemap.includes(`<loc>${url}</loc>`));
		assert.match(archive, /Newer tagged post[\s\S]*Regression post/);
		assert.equal(archive.match(/Regression post/g)?.length, 1);
		assert.doesNotMatch(archive, /Post without tags/);
		assert.ok(archive.includes(`href="/${prefix}blog/${postSlug}/"`));
		const other = read(`${prefix}tag/another-tag/index.html`);
		assert.match(other, /Regression post/);
		assert.doesNotMatch(other, /Newer tagged post/);
		const untagged = read(`${prefix}tag/uncategorized/index.html`);
		assert.match(untagged, /Post without tags/);
		assert.doesNotMatch(untagged, /Regression post|Newer tagged post/);
		for (const page of [
			archive,
			read(`${prefix}blog/index.html`),
			read(`${prefix}${path}index.html`),
		]) {
			assert.ok(page.includes(`href="/${archivePath}"`));
			assert.ok(page.includes(`href="/${prefix}tag/another-tag/"`));
		}
		if (prefix === "ja/") {
			assert.match(archive, /未翻訳/);
			assert.match(archive, /<h2\b[^>]*lang="en"[^>]*>\s*Regression post/);
		}
	}

	for (const [lang, nameLang, name, descriptionLang, description] of [
		["en", "en", "English card name", "en", "English card description"],
		["zh", "zh", "中文卡片名", "en", "English card description"],
		["ja", "en", "English card name", "ja", "日本語の説明"],
	]) {
		const prefix = lang === "en" ? "" : `${lang}/`;
		const page = read(`${prefix}${pageSlug}/index.html`);
		assert.match(
			page,
			/<p>Unmarked English source for the untranslated page\.<\/p>/,
		);
		const cards = page.match(
			/<section\b[^>]*\baria-labelledby="page-links-title"[^>]*>([\s\S]*?)<\/section>/,
		)?.[1];
		assert.ok(cards, `Missing cards in ${lang}`);
		assert.match(cards, /href="https:\/\/example\.net\/"/);
		assert.match(
			cards,
			new RegExp(`<span\\b[^>]*lang="${nameLang}"[^>]*>${name}</span>`),
		);
		assert.match(
			cards,
			new RegExp(
				`<span\\b[^>]*lang="${descriptionLang}"[^>]*>${description}</span>`,
			),
		);
		assert.doesNotMatch(cards, /<astro-island\b/);
	}
} finally {
	for (const url of fixtures) rmSync(url, { force: true });
	rmSync(outDir, { recursive: true, force: true });
}

console.log(
	"Multilingual build: fallback body, canonical, sitemap, tag archives and link cards passed.",
);
