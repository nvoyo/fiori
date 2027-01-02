import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import vue from "@astrojs/vue";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
// [DOC] https://docs.tresjs.org/getting-started/installation
import templateCompilerOptions from "@tresjs/core/template-compiler-options";

import { defineConfig, fontProviders } from "astro/config";
import inlang from "../../packages/i18n/project.inlang/settings.json" with {
	type: "json",
};
import { createSitemapFilter } from "./src/lib/sitemap-i18n.mts";

// 路由、语言切换器与 sitemap 使用同一份语言配置。
const { locales, baseLocale: defaultLocale } = inlang;

// https://astro.build/config
export default defineConfig({
	site: "https://asc.pub",
	integrations: [
		mdx(),
		sitemap({
			i18n: {
				defaultLocale,
				locales: Object.fromEntries(locales.map((locale) => [locale, locale])),
			},
			filter: createSitemapFilter({ baseLocale: defaultLocale, locales }),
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
