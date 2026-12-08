# @fiori/web

Astro 站点本身。路由、布局、组件都在这里；文案在 `@fiori/i18n`，正文在 `@fiori/content`。

## 目录

```text
apps/web/
├── public/                 # favicon 等原样拷贝的静态资源
├── src/
│   ├── assets/fonts/       # Atkinson 字体（astro:assets 的 Font 用）
│   ├── components/         # 站点专属组件
│   │   ├── BaseHead.astro  # <head>：SEO / hreflang / LocaleGuard
│   │   ├── Footer.astro
│   │   ├── FormattedDate.astro
│   │   └── Header.astro
│   ├── layouts/BlogPost.astro
│   ├── lib/blog.ts         # slug 分组 + 语言回退（列表页和详情页共用）
│   ├── pages/
│   │   ├── [...locale]/    # 所有页面都在这一层，defaultLocale 不带前缀
│   │   │   ├── index.astro
│   │   │   ├── about.astro
│   │   │   └── blog/{index,[...slug]}.astro
│   │   └── rss.xml.js
│   ├── styles/global.css
│   ├── content.config.ts   # re-export @fiori/content 的 collections
│   └── middleware.ts       # 把当前 locale 注入 paraglide
├── astro.config.mjs
└── tsconfig.json
```

## 语言

`locales` / `defaultLocale` 只有一个真源：`packages/i18n/project.inlang/settings.json`。

- 路由：`[...locale]` 动态段，`defaultLocale` 不加前缀（`prefixDefaultLocale: false`）。
- 文案：`m.xxx()` 来自 paraglide，编译期生成，类型安全。
- 正文：`@fiori/content` 的 loader 把一个 md 文件展开成「语言数」个 entry。
- 切换：`LocaleToggle.vue` 写 cookie，`LocaleGuard.astro` 在下次访问无前缀 URL 时跳回。
- 缺译文：回退 `defaultLocale` 并显示「本文暂无 xx 译文」提示。

加一门语言只需改 `settings.json` 的 `locales`，然后补 `messages/<locale>.json`。

## 命令

```sh
pnpm dev                       # astro dev --background
pnpm exec astro dev status     # 查看后台 dev server
pnpm exec astro dev logs       # 看日志
pnpm exec astro dev stop       # 停掉
pnpm build                     # 输出到 dist/
pnpm preview
```

## 说明

- `apps/web/AGENTS.md` 要求 dev server 用 `--background` 启动。
- 0 引用的 `src/consts.ts` 已删除，站点名/描述改由 `m.site_title()` / `m.site_description()` 提供。
