// @ts-check
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter } from "astro/markdown";

/**
 * sitemap 的 `<xhtml:link rel="alternate">` 必须和页面自身的 hrefLang 一致：
 * 只声明「正文里真的有该语言分段」的语言。
 *
 * `@astrojs/sitemap` 只按 URL 前缀推断语言，于是会给 `/about/` 登记一个
 * `hreflang="ja"` → `/ja/about/`，而该页正文其实是英文原文、canonical 也指回
 * `/about/`。这里按 `packages/content` 的真实文件算出「bare path → 真实语言」，
 * 规则与 `apps/web/src/lib/content/loader.ts` 的
 * `translated: locale === defaultLocale || sections.has(locale)` 完全一致：
 * 只有正文出现 `<!-- locale:xx -->` 分段才算有该语言译文。
 */

/**
 * 仓库根下的内容源：本文件在 `apps/web/config/`，所以回退三层到根。
 * 路径错会让 scan 扫到空目录、静默退化成「所有语言都有译文」，
 * 因此下面显式断言目录存在。
 */
const CONTENT_ROOT = fileURLToPath(
	new URL("../../../packages/content/src/", import.meta.url),
);

/** 源目录 → URL 前缀（博客 collection 的源目录是 posts）。 */
const CONTENT_PREFIX = {
	pages: "/",
	posts: "/blog/",
};

/**
 * @param {string} dir
 * @returns {string[]}
 */
function listMarkdown(dir) {
	/** @type {string[]} */
	let out = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) out = out.concat(listMarkdown(full));
		else if (/\.mdx$/i.test(entry.name)) {
			throw new Error(
				`${full}: multilingual content supports only Markdown (.md), not MDX (.mdx)`,
			);
		} else if (entry.name.endsWith(".md")) out.push(full);
	}
	return out;
}

/** @param {string} segment */
const encodeSegment = (segment) => encodeURIComponent(segment.normalize());

/** @param {string} segment */
function normalizeUrlSegment(segment) {
	try {
		// Decode only after splitting: an encoded slash is not a path separator.
		return encodeSegment(decodeURIComponent(segment));
	} catch {
		// URL accepts malformed percent sequences; keep them literal in the key.
		return encodeSegment(segment);
	}
}

/**
 * 扫内容源，得到每个 bare path 真正有译文语言集合。
 * 路由生成但不在 content 里的页面（首页、列表页）不在此表，调用方按「全部语言」处理。
 * @param {string} baseLocale
 * @param {string} [contentRoot]
 * @returns {Map<string, Set<string>>}
 */
export function scanContentLocales(baseLocale, contentRoot = CONTENT_ROOT) {
	/** @type {Map<string, Set<string>>} */
	const byPath = new Map();

	for (const [directory, prefix] of Object.entries(CONTENT_PREFIX)) {
		const dir = join(contentRoot, directory);
		for (const file of listMarkdown(dir)) {
			const { content } = parseFrontmatter(readFileSync(file, "utf-8"), {
				frontmatter: "empty-with-spaces",
			});
			const slug = relative(dir, file)
				.slice(0, -".md".length)
				.split(sep)
				.map(encodeSegment)
				.join("/");

			/** base 永远算一种；再加正文里所有 `<!-- locale:xx -->` 标记 */
			const realLocales = new Set([baseLocale]);
			for (const match of content.matchAll(/<!--\s*locale:([\w-]+)\s*-->/g)) {
				realLocales.add(match[1]);
			}

			byPath.set(`${prefix}${slug}/`, realLocales);
		}
	}

	return byPath;
}

/**
 * 绝对 URL → 语言与 bare path（去掉语言前缀），用于查该路径的真实语言。
 * @param {string} href
 * @param {readonly string[]} locales
 * @param {string} baseLocale
 */
function splitLocalizedPath(href, locales, baseLocale) {
	const { pathname } = new URL(href);
	const segments = pathname.split("/").filter(Boolean).map(normalizeUrlSegment);
	const [first] = segments;
	const prefixedLocale = locales.find(
		(locale) => locale !== baseLocale && encodeSegment(locale) === first,
	);
	if (prefixedLocale) segments.shift();
	return {
		locale: prefixedLocale ?? baseLocale,
		barePath: `/${segments.join("/")}${segments.length ? "/" : ""}`,
	};
}

/**
 * @param {string} href
 * @param {readonly string[]} locales
 * @param {string} baseLocale
 */
export function toBarePath(href, locales, baseLocale) {
	return splitLocalizedPath(href, locales, baseLocale).barePath;
}

/**
 * 构造 sitemap 的 `filter` + `serialize`：
 * 1. 丢掉「URL 语言没有真实译文」的 fallback 页（它们 canonical 指回原文语言版本，
 *    列进 sitemap 等于让搜索引擎去抓一个声明自己不是规范页的 URL）；
 * 2. 交替链接只保留该路径真实的语言，与页面 hreflang 集合逐项对齐。
 *
 * @param {{ baseLocale: string, locales: readonly string[], contentRoot?: string }} options
 */
export function sitemapI18n({ baseLocale, locales, contentRoot }) {
	const realByPath = scanContentLocales(baseLocale, contentRoot);

	/** 路径不在 content 表里 → 视为所有语言都有（首页、列表页由路由生成） */
	const allLocales = new Set(locales);
	/** @param {string} barePath */
	const realLocalesFor = (barePath) => realByPath.get(barePath) ?? allLocales;

	/** @param {string} page */
	const filter = (page) => {
		const { barePath, locale } = splitLocalizedPath(page, locales, baseLocale);
		return realLocalesFor(barePath).has(locale);
	};

	/** @param {{ url: string, links?: { url: string, lang: string }[] }} item */
	const serialize = (item) => {
		const real = realLocalesFor(toBarePath(item.url, locales, baseLocale));
		const links = (item.links ?? []).filter((link) => real.has(link.lang));
		return links.length > 1
			? { ...item, links }
			: { ...item, links: undefined };
	};

	return { filter, serialize };
}
