// @ts-check
import { readFileSync } from "node:fs";

import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import vue from "@astrojs/vue";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
// [DOC] https://docs.tresjs.org/getting-started/installation
import templateCompilerOptions from "@tresjs/core/template-compiler-options";

import { defineConfig, fontProviders } from "astro/config";

import { sitemapI18n } from "./config/sitemap-i18n.mjs";

// ---- 唯一真源：packages/i18n/project.inlang/settings.json ----
// 加语言只改这个 json，路由 / paraglide / 语言切换器全部自动跟随。
const inlang = JSON.parse(
	readFileSync(
		new URL(
			"../../packages/i18n/project.inlang/settings.json",
			import.meta.url,
		),
		"utf8",
	),
);
const { locales, baseLocale: defaultLocale } = inlang;

/**
 * sitemap 与页面 hreflang 必须同一套事实：只登记真实有译文的语言。
 * `@astrojs/sitemap` 只按 URL 前缀猜语言，会把 fallback 页（如 `/ja/about/`，
 * 正文英文、canonical 指回 `/about/`）登记成 ja 版本，形成 sitemap 与页面自相矛盾。
 */
const { filter: sitemapFilter, serialize: sitemapSerialize } = sitemapI18n({
	baseLocale: defaultLocale,
	locales,
});

// https://astro.build/config
export default defineConfig({
	site: "https://asc.pub",
	integrations: [
		mdx(),
		sitemap({
			i18n: {
				defaultLocale,
				// astro sitemap 需要 locale → hreflang 的显式映射
				/** @type {Record<string, string>} */
				locales: Object.fromEntries(
					/** @type {string[]} */ (locales).map((locale) => [locale, locale]),
				),
			},
			filter: sitemapFilter,
			serialize: sitemapSerialize,
		}),
		// [DOC] https://docs.astro.build/en/guides/integrations-guide/vue/#options
		vue(templateCompilerOptions),
	],
	trailingSlash: "always",
	build: { format: "directory" },
	vite: {
		plugins: [
			paraglideVitePlugin({
				project: "../../packages/i18n/project.inlang",
				outdir: "../../packages/i18n/src/paraglide",
				strategy: ["url", "globalVariable", "baseLocale"],
				cookieName: "fiori-locale",
			}),
			tailwindcss(),
		],
	},
	fonts: [
		{
			provider: fontProviders.local(),
			name: "Atkinson",
			cssVariable: "--font-atkinson",
			fallbacks: ["sans-serif"],
			options: {
				variants: [
					{
						src: [
							"./src/assets/fonts/atkinson-regular.woff2",
							"./src/assets/fonts/atkinson-regular.woff",
						],
						weight: 400,
						style: "normal",
						display: "swap",
					},
					{
						src: [
							"./src/assets/fonts/atkinson-bold.woff2",
							"./src/assets/fonts/atkinson-bold.woff",
						],
						weight: 700,
						style: "normal",
						display: "swap",
					},
				],
			},
		},
	],
	i18n: {
		defaultLocale,
		locales,
		routing: { prefixDefaultLocale: false },
	},
});
