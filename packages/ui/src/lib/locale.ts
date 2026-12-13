import { baseLocale, isLocale, type Locale } from "@fiori/i18n/runtime";

/**
 * 与 Astro i18n 的 routing.prefixDefaultLocale=false 保持一致：
 * baseLocale 不加前缀（/about/），其它语言加 /<locale>/（/zh/about/）。
 * 全站 trailingSlash: "always"，因此所有内部链接都以 / 结尾。
 */

/** 去掉 URL 上的语言前缀："/zh/blog/" → "/blog/" */
export function stripLocale(pathname: string): string {
	const clean = pathname.split(/[?#]/)[0] || "/";
	const [, first = "", ...rest] = clean.split("/");
	if (isLocale(first) && first !== baseLocale) {
		const tail = rest.join("/");
		return `/${tail}`.replace(/\/+$/, "/") || "/";
	}
	return clean;
}

/**
 * 生成目标语言下的站内链接。
 * localeUrl("zh", "/blog/") → "/zh/blog/"，localeUrl("en", "/zh/blog/") → "/blog/"
 */
export function localeUrl(locale: Locale | string, pathname = "/"): string {
	const target = isLocale(locale) ? locale : baseLocale;
	const bare = stripLocale(pathname).replace(/^\/+/, "");
	const prefixed = target === baseLocale ? bare : `${target}/${bare}`;
	return `/${prefixed}`.replace(/\/+$/, "/") || "/";
}

/** 规范化成「总是以 / 结尾」的形式，便于比较 */
function normalize(pathname: string): string {
	const bare = stripLocale(pathname).replace(/\/+$/, "");
	return bare === "" ? "/" : `${bare}/`;
}

/**
 * 导航高亮：去语言前缀、去尾斜杠后比较，并且命中「本栏目及其子页」。
 * isActiveLink("/zh/blog/", "/blog/") → true
 * isActiveLink("/blog/hello-world/", "/blog/") → true   （文章页仍高亮博客）
 * isActiveLink("/about/", "/") → false
 */
export function isActiveLink(pathname: string, href: string): boolean {
	const target = normalize(href);
	const here = normalize(pathname);
	if (target === "/") return here === "/";
	return here === target || here.startsWith(target);
}
