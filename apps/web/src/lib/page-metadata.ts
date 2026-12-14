import { baseLocale, isLocale } from "@fiori/i18n/runtime";

const ogLocales: Record<string, string> = {
	en: "en_US",
	zh: "zh_CN",
	ja: "ja_JP",
};
const toOgLocale = (locale: string) => ogLocales[locale] ?? locale;

interface Input {
	pathname: string;
	site: URL | undefined;
	urlLocale?: string;
	contentLocale?: string;
	translatedLocales?: string[];
	noindex?: boolean;
}

export function getPageMetadata({
	pathname,
	site,
	urlLocale,
	contentLocale,
	translatedLocales,
	noindex,
}: Input) {
	const uiLocale = isLocale(urlLocale) ? urlLocale : baseLocale;
	const pageLocale = contentLocale ?? uiLocale;
	const barePath =
		uiLocale === baseLocale
			? pathname
			: pathname.replace(new RegExp(`^/${uiLocale}(?=/|$)`), "") || "/";
	const shouldNoindex = noindex ?? /^\/404\/?$/.test(pathname);
	const alternateLocales = [...new Set(translatedLocales ?? [pageLocale])];

	function localeUrl(locale: string) {
		const rest = barePath.replace(/^\/+|\/+$/g, "");
		const prefix = locale === baseLocale ? "" : `/${locale}`;
		return new URL(`${prefix}/${rest}${rest ? "/" : ""}`, site).href;
	}

	return {
		noindex: shouldNoindex,
		canonicalUrl: shouldNoindex
			? undefined
			: pageLocale === uiLocale
				? new URL(pathname, site).href
				: localeUrl(pageLocale),
		alternates: shouldNoindex
			? []
			: [
					...alternateLocales.map((locale) => ({
						hreflang: locale,
						href: localeUrl(locale),
					})),
					{
						hreflang: "x-default",
						href: localeUrl(
							alternateLocales.includes(baseLocale) ? baseLocale : pageLocale,
						),
					},
				],
		ogLocale: toOgLocale(pageLocale),
		ogLocaleAlternates: alternateLocales
			.filter((locale) => locale !== pageLocale)
			.map(toOgLocale),
	};
}
