import { expect, test } from "vitest";
import type { PostSummary } from "../src/lib/blog.ts";
import {
	displayTags,
	groupByTag,
	postTags,
	tagSlug,
} from "../src/lib/content/tags.ts";

test("missing and empty tags share the virtual Uncategorized archive", () => {
	for (const input of [undefined, []]) {
		const tags = postTags.parse(input);
		expect(tags).toStrictEqual([]);
		expect(displayTags(tags)).toStrictEqual(["Uncategorized"]);
	}
});

test("custom English tags preserve spelling and order and produce safe paths", () => {
	const tags = postTags.parse([" Web Development ", "C++", "C#", "Node.js"]);
	expect(displayTags(tags)).toStrictEqual([
		"Web Development",
		"C++",
		"C#",
		"Node.js",
	]);
	expect(tags.map(tagSlug)).toStrictEqual([
		"web-development",
		"c-plus-plus",
		"c-sharp",
		"node-js",
	]);
	for (const input of [
		"Astro",
		[123],
		["  "],
		["..."],
		["中文"],
		["Uncategorized"],
		["Vue", "vue"],
		["Web Dev", "Web-Dev"],
	]) {
		expect(postTags.safeParse(input).success, JSON.stringify(input)).toBe(
			false,
		);
	}
});

test("case variants share an archive but distinct names cannot silently collide", () => {
	const post = (tag: string): PostSummary => ({
		slug: tag,
		isFallback: false,
		entry: {
			collection: "blog",
			id: tag,
			data: { title: tag, description: tag, pubDate: new Date(0), tags: [tag] },
		},
	});
	const posts = [post("Web Dev"), post("web dev")];
	expect(groupByTag(posts).get("web-dev")).toStrictEqual({
		name: "Web Dev",
		posts,
	});
	expect(() => groupByTag([...posts, post("Web-Dev")])).toThrow(
		/\/tag\/web-dev\//,
	);
});
