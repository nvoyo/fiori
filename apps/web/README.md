# @fiori/web

Astro handles static routing, layouts, and building; `packages/ui` provides Vue components, and only components marked with `client:*` will be hydrated in the browser. UI text is located in `packages/i18n/messages` (using @fiori/i18n as an alias); `packages/content/` stores only Markdown (using @fiori/content as an alias); content collections, loaders, and validation rules are in `apps/web/src/lib/content/`

## Local Development

Run the following commands from the repository root directory; ensure the Node version matches the CI version (24):

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm check
pnpm typecheck
pnpm --filter @fiori/web test           # Vitest unit tests
pnpm build                             # Outputs to apps/web/dist/
pnpm --filter @fiori/web test:build     # Vitest integration tests with a real Astro build
pnpm --filter @fiori/web preview
```

Use `pnpm --filter @fiori/web test:watch` to watch unit tests, or `pnpm --filter @fiori/web test:all` to run both suites in sequence.
**Stop the dev server and any other builds before running `test:build` or `test:all`.** The build suite temporarily adds Markdown files to `packages/content/src/` and writes to a separate output directory.

Pulls are for verification only; when pushed to `dev`, `main`, or triggered manually, content is uploaded and deployed only after passing the same set of checks.

## Writing and Translation

- Place blog posts in `packages/content/src/posts/` and regular pages in `packages/content/src/pages/`; use `.md` files for multilingual content.
- Define languages and the default language in `packages/i18n/project.inlang/settings.json`. English URLs do not include a language prefix; Chinese and Japanese use `/zh/` and `/ja/`, respectively.
- In the frontmatter of the same Markdown file, use the top-level `translations` section to translate the title and summary. Mark up sections of the main text with tags such as `<!-- locale:zh -->`; the original English text can be marked with `<!-- locale:en -->` or placed before the first such tag.
- Pages without translations remain accessible, displaying the English content with a notice indicating that a translation is missing. The `canonical` tag points to the original English page, and these pages are not included in the sitemap as translations. RSS feeds provide only the default language version. The sitemap filter (`src/lib/sitemap-i18n.mts`) and content loader share the same Markdown section parser (`src/lib/content/locales.ts`).

### Post tags

Add a top-level `tags: [Astro, Web Development]` array to a post. Tags are free-form English names shared by every language, not translation keys. Omit `tags` or use `tags: []` for the automatic `Uncategorized` archive. Do not put `tags` under `translations`.

Each tag creates a newest-first archive, e.g. `/tag/web-development/`, `/zh/tag/web-development/` and `/ja/tag/web-development/`. Names keep their spelling on the post. URLs use lowercase letters and digits with hyphen separators (`C++` → `c-plus-plus`, `C#` → `c-sharp`). Case variants share an archive. Duplicate URLs within a post, different names that collide across posts, and the reserved `Uncategorized` name are rejected.

### Links and Comments

Add links to the frontmatter in `packages/content/src/pages/friends.md`. For each entry, specify the URL and avatar only once; the default language is English. The site name and description fall back to their respective fields:

```yaml
linkCards:
  - name: Example Blog
    url: https://example.com/
    description: A blog about technology and everyday life.
    translations:
      zh:
        name: 示例博客
        description: 写技术，也写日常。
      ja:
        name: サンプルブログ
```

Comments are not displayed by default on regular pages; set `comments: true` as needed. All language versions of the same page share a single Giscus discussion thread.
