import assert from "node:assert/strict";
import test from "node:test";
import {
	displayTags,
	groupByTag,
	postTags,
	tagSlug,
} from "../src/lib/content/tags.ts";

test("missing and empty tags share the virtual Uncategorized archive", () => {
	for (const input of [undefined, []]) {
		const tags = postTags.parse(input);
		assert.deepEqual(tags, []);
		assert.deepEqual(displayTags(tags), ["Uncategorized"]);
	}
});

test("custom English tags preserve spelling and order and produce safe paths", () => {
	const tags = postTags.parse([" Web Development ", "C++", "C#", "Node.js"]);
	assert.deepEqual(displayTags(tags), [
		"Web Development",
		"C++",
		"C#",
		"Node.js",
	]);
	assert.deepEqual(tags.map(tagSlug), [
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
		assert.equal(
			postTags.safeParse(input).success,
			false,
			JSON.stringify(input),
		);
	}
});

test("case variants share an archive but distinct names cannot silently collide", () => {
	const post = (tag) => ({ entry: { id: tag, data: { tags: [tag] } } });
	const posts = [post("Web Dev"), post("web dev")];
	assert.deepEqual(groupByTag(posts).get("web-dev"), {
		name: "Web Dev",
		posts,
	});
	assert.throws(
		() => groupByTag([...posts, post("Web-Dev")]),
		/\/tag\/web-dev\//,
	);
});
