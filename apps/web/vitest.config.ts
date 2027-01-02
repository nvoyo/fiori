/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";

export default getViteConfig(
	{ test: { environment: "node", include: ["tests/**/*.test.ts"] } },
	// Only the build suite needs the site's plugins and Markdown scan. It runs Astro separately.
	{ configFile: false },
);
