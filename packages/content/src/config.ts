import { defineCollection, type SchemaContext } from "astro:content";
import { z } from "astro/zod";

import { singleFileI18n } from "../../../apps/web/src/lib/i18n.ts";

const postSchema = ({ image }: SchemaContext) =>
	z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		heroImage: z.optional(image()),
		/** loader 注入：当前 locale 是否真的有译文 */
		translated: z.boolean().optional(),
	});

export const blog = defineCollection({
	loader: singleFileI18n({
		base: new URL("./posts/", import.meta.url).href,
	}),
	schema: postSchema,
});

export const pages = defineCollection({
	loader: singleFileI18n({
		base: new URL("./pages/", import.meta.url).href,
	}),
	schema: postSchema,
});

export const collections = { blog, pages };
