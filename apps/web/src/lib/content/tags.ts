import { z } from "astro/zod";
import type { PostSummary } from "../blog.ts";

const uncategorized = "Uncategorized";

export function tagSlug(tag: string): string {
	return tag
		.toLowerCase()
		.replaceAll("+", "-plus-")
		.replaceAll("#", "-sharp-")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

const tagName = z
	.string()
	.trim()
	.regex(/^[ -~]+$/, "Use a non-empty English tag")
	.regex(/[a-zA-Z0-9]/, "Include at least one letter or digit")
	.refine((name) => tagSlug(name) !== tagSlug(uncategorized), {
		message: "Omit tags or use [] for Uncategorized",
	});

export const postTags = z
	.array(tagName)
	.refine((tags) => new Set(tags.map(tagSlug)).size === tags.length, {
		message: "Each tag must have a unique URL within the post",
	})
	.default([]);

export function displayTags(tags: readonly string[]) {
	return tags.length ? tags : [uncategorized];
}

export function groupByTag(posts: PostSummary[]) {
	const groups = new Map<string, { name: string; posts: PostSummary[] }>();
	for (const post of posts) {
		for (const name of displayTags(post.entry.data.tags)) {
			const slug = tagSlug(name);
			const group = groups.get(slug);
			if (!group) {
				groups.set(slug, { name, posts: [post] });
			} else if (name.toLowerCase() === group.name.toLowerCase()) {
				group.posts.push(post);
			} else {
				throw new Error(
					`${post.entry.id}: tags "${name}" and "${group.name}" both map to /tag/${slug}/`,
				);
			}
		}
	}
	return groups;
}
