// @ts-check
import { readFileSync } from "node:fs";

import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import vue from "@astrojs/vue";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";

import { defineConfig, fontProviders } from "astro/config";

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

// https://astro.build/config
export default defineConfig({
	site: "https://asc.pub",
	integrations: [mdx(), sitemap(), vue()],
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
						src: ["./src/assets/fonts/atkinson-regular.woff"],
						weight: 400,
						style: "normal",
						display: "swap",
					},
					{
						src: ["./src/assets/fonts/atkinson-bold.woff"],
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
