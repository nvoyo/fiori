import { defineCollection, type SchemaContext } from "astro:content";
import { z } from "astro/zod";
import { calendarDate } from "./date.ts";
import { singleFileI18n } from "./loader.ts";
import { postTags } from "./tags.ts";

/** loader 注入到每个 entry 的两个语义位，博客和静态页共用 */
const i18nFlags = {
	/** 当前 locale 是否真的有译文（正文里确实有该语言分段） */
	translated: z.boolean().optional(),
	/** 有 frontmatter 译文但正文缺失 → 正文仍是原文，UI 要提示「部分翻译」 */
	partial: z.boolean().optional(),
};

const postSchema = ({ image }: SchemaContext) =>
	z.object({
		title: z.string(),
		description: z.string(),
		pubDate: calendarDate,
		tags: postTags,
		updatedDate: calendarDate.optional(),
		heroImage: z.optional(image()),
		...i18nFlags,
	});

const linkCardText = z.string().trim().min(1);
const linkCardSchema = z.object({
	name: linkCardText,
	url: z.url({ protocol: /^https?$/ }),
	description: linkCardText.optional(),
	avatar: z.url({ protocol: /^https?$/ }).optional(),
	translations: z
		.record(
			z.string(),
			z.object({
				name: linkCardText.optional(),
				description: linkCardText.optional(),
			}),
		)
		.optional(),
});

/**
 * 静态页：没有发布日期、没有 hero，也不该为它们编造。
 * 评论默认关闭，在 frontmatter 中用 comments: true 开启。
 */
const pageSchema = z.object({
	title: z.string(),
	description: z.string(),
	comments: z.boolean().default(false),
	linkCards: z.array(linkCardSchema).default([]),
	...i18nFlags,
});

const contentRoot = new URL(
	"../../../../../packages/content/src/",
	import.meta.url,
);

const blog = defineCollection({
	loader: singleFileI18n({
		base: new URL("posts/", contentRoot).href,
	}),
	schema: postSchema,
});

const pages = defineCollection({
	loader: singleFileI18n({
		base: new URL("pages/", contentRoot).href,
	}),
	schema: pageSchema,
});

export const collections = { blog, pages };
