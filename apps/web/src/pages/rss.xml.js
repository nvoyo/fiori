import { getCollection } from "astro:content";
import rss from "@astrojs/rss";
import { m } from "@fiori/i18n/messages";
import { baseLocale } from "@fiori/i18n/runtime";

export async function GET(context) {
	const defaultLocale = baseLocale;
	const posts = (await getCollection("blog"))
		.filter((post) => post.id.startsWith(`${defaultLocale}/`))
		.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());

	return rss({
		// RSS 只有默认语言一个源，所以显式传 locale
		title: m.site_title({}, { locale: defaultLocale }),
		description: m.site_description({}, { locale: defaultLocale }),
		site: context.site,
		// 显式声明 feed 语言，读器不用猜
		customData: `<language>${defaultLocale}</language>`,
		items: posts.map((post) => {
			const slug = post.id.slice(defaultLocale.length + 1);
			return {
				title: post.data.title,
				description: post.data.description,
				pubDate: post.data.pubDate,
				// trailingSlash: "always"，feed 里的链接也必须是绝对地址 + 斜杠
				link: new URL(`/blog/${slug}/`, context.site).href,
			};
		}),
	});
}
