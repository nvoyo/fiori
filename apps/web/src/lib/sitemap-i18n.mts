import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter } from "astro/markdown";
import { splitBodyByLocale } from "./content/locales.ts";

const CONTENT_ROOT = fileURLToPath(
	new URL("../../../../packages/content/src/", import.meta.url),
);

/** 源目录 → URL 前缀（博客 collection 的源目录是 posts）。 */
const CONTENT_PREFIX = {
	pages: "/",
	posts: "/blog/",
};

function listMarkdown(dir: string): string[] {
	let out: string[] = [];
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

const encodeSegment = (segment: string) =>
	encodeURIComponent(segment.normalize());

function normalizeUrlSegment(segment: string) {
	try {
		// Decode only after splitting: an encoded slash is not a path separator.
		return encodeSegment(decodeURIComponent(segment));
	} catch {
		// URL accepts malformed percent sequences; keep them literal in the key.
		return encodeSegment(segment);
	}
}

/** 仅读取正文分段，frontmatter 中的字段翻译不代表正文已翻译。 */
function scanContentLocales(baseLocale: string, contentRoot = CONTENT_ROOT) {
	const byPath = new Map<string, Set<string>>();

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

			const sections = splitBodyByLocale(content, baseLocale);
			byPath.set(`${prefix}${slug}/`, new Set(sections.keys()));
		}
	}

	return byPath;
}

interface SitemapLocales {
	baseLocale: string;
	locales: readonly string[];
	contentRoot?: string;
}

/** `@astrojs/sitemap` 用过滤后的 URL 生成 hreflang，因此只需排除正文回退页。 */
export function createSitemapFilter({
	baseLocale,
	locales,
	contentRoot,
}: SitemapLocales) {
	const realByPath = scanContentLocales(baseLocale, contentRoot);
	return (href: string) => {
		const { pathname } = new URL(href);
		const segments = pathname
			.split("/")
			.filter(Boolean)
			.map(normalizeUrlSegment);
		const [first] = segments;
		const prefixedLocale = locales.find(
			(locale) => locale !== baseLocale && encodeSegment(locale) === first,
		);
		if (prefixedLocale) segments.shift();
		const barePath = `/${segments.join("/")}${segments.length ? "/" : ""}`;
		// 首页、列表和标签等非 Markdown 路由保留所有语言。
		return realByPath.get(barePath)?.has(prefixedLocale ?? baseLocale) ?? true;
	};
}
