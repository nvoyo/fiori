## Development

Start the dev server from the repository root with Turborepo:

```
pnpm dev
```

This runs `astro dev` for `apps/web` (and any other dev tasks) through turbo. There is no `astro dev --background` wrapper in this repo; use your shell's backgrounding (`pnpm dev &` on POSIX) if you need the terminal back.

## Windows: turbo/biome "Access is denied (os error 5)"

Symptom: `pnpm typecheck` / `pnpm build` dies with `IO error: failed to create directory .turbo\cache` or `Failed to replay logs ... os error 5`. Clearing `.turbo/`, `--force`, or switching directories does NOT help — that is the tell.
Cause: the extracted binary `node_modules/.pnpm/@turbo+windows-64@*/node_modules/@turbo/windows-64/bin/turbo.exe` (and `@biomejs/cli-win32-x64/biome.exe`) carries `Mandatory Label\Low`; a Low-integrity process cannot create directories in a Medium-integrity workspace.
Fix: `icacls "<that exe path>" /setintegritylevel Medium`. A copy of the exe elsewhere also works because copying drops the label.
Retrigger: `pnpm install` re-extracts the binaries with Low again — re-raise the label after any reinstall.
Evidence discipline: a gate is green only when you see `Tasks: N successful, N total` plus exit code 0. Never report "should be fine".

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
