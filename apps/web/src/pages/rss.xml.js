import { getCollection } from "astro:content";
import rss from "@astrojs/rss";
import { m } from "@fiori/i18n/messages";
import { baseLocale } from "@fiori/i18n/runtime";

export async function GET(context) {
	const defaultLocale = baseLocale;
	const posts = (await getCollection("blog")).filter((p) =>
		p.id.startsWith(`${defaultLocale}/`),
	);
	return rss({
		// RSS 只有默认语言一个源，所以显式传 locale
		title: m.site_title({}, { locale: defaultLocale }),
		description: m.site_description({}, { locale: defaultLocale }),
		site: context.site,
		items: posts.map((post) => ({
			...post.data,
			link: `/blog/${post.id.slice(defaultLocale.length + 1)}/`,
		})),
	});
}
