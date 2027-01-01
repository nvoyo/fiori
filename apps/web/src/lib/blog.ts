import type { CollectionEntry } from "astro:content";

export type BlogEntry = CollectionEntry<"blog">;

export type PostSummary = {
	slug: string;
	entry: BlogEntry;
	isFallback: boolean;
};

export type PostLink = {
	href: string;
	title: string;
	lang: string;
};

export type PostNavigation = {
	previous?: PostLink;
	next?: PostLink;
};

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

/** 每篇文章只选一个语言版本，列表和标签归档共享排序与回退规则。 */
export function listPosts(
	bySlug: ReturnType<typeof groupBySlug>,
	locale: string,
	defaultLocale: string,
): PostSummary[] {
	return [...bySlug]
		.flatMap(([slug, versions]) => {
			const picked = pickVersion(versions, locale, defaultLocale);
			return picked ? [{ slug, ...picked }] : [];
		})
		.sort((a, b) => +b.entry.data.pubDate - +a.entry.data.pubDate);
}

/** 生成文章导航链接；链接始终指向实际存在的那个语言版本。 */
export function getPostLink(
	post: PostSummary,
	defaultLocale: string,
): PostLink {
	const targetLocale = splitEntryId(post.entry.id).locale;
	const href =
		targetLocale === defaultLocale
			? `/blog/${post.slug}/`
			: `/${targetLocale}/blog/${post.slug}/`;
	return {
		href,
		title: post.entry.data.title,
		lang:
			!post.isFallback || post.entry.data.partial
				? targetLocale
				: defaultLocale,
	};
}

/** 文章列表按当前顺序导航，首尾不循环；只有一篇文章时不提供导航。 */
export function getPostNavigation(
	posts: readonly PostSummary[],
	index: number,
	defaultLocale: string,
): PostNavigation {
	const previous = index > 0 ? posts[index - 1] : undefined;
	const next = index + 1 < posts.length ? posts[index + 1] : undefined;
	return {
		previous: previous ? getPostLink(previous, defaultLocale) : undefined,
		next: next ? getPostLink(next, defaultLocale) : undefined,
	};
}
