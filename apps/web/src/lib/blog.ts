import type { CollectionEntry } from "astro:content";

export type BlogEntry = CollectionEntry<"blog">;

/** entry id 形如 `zh/hello-world` → { locale: "zh", slug: "hello-world" } */
export function splitEntryId(id: string): { locale: string; slug: string } {
	const [locale, ...rest] = id.split("/");
	return { locale, slug: rest.join("/") };
}

/**
 * slug → { locale → entry }。
 * 用 get-or-create 而不是先 has 再 get，避免非空断言。
 */
export function groupBySlug(entries: BlogEntry[]) {
	const bySlug = new Map<string, Map<string, BlogEntry>>();
	for (const entry of entries) {
		const { locale, slug } = splitEntryId(entry.id);
		let versions = bySlug.get(slug);
		if (!versions) {
			versions = new Map();
			bySlug.set(slug, versions);
		}
		versions.set(locale, entry);
	}
	return bySlug;
}

/** 取本语言版本；缺失则回退默认语言，并标记「未翻译」 */
export function pickVersion(
	versions: Map<string, BlogEntry>,
	locale: string,
	defaultLocale: string,
): { entry: BlogEntry; isFallback: boolean } | undefined {
	const local = versions.get(locale);
	if (local)
		return { entry: local, isFallback: local.data.translated === false };
	const fallback = versions.get(defaultLocale);
	if (!fallback) return undefined;
	return { entry: fallback, isFallback: true };
}
