<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import type { Locale } from "@fiori/i18n/runtime";

import { siGithub, siMastodon, siX } from "simple-icons";

const props = defineProps<{
	locale: Locale;
	home: boolean;
}>();

const messages = { locale: props.locale };
const year = new Date().getFullYear();
const newTab = m.link_new_tab({}, messages);
const socials = [
	{
		name: "mastodon",
		href: "https://m.webtoo.ls/@gintamashiichan",
		label: m.footer_mastodon({}, messages),
		icon: siMastodon.path,
	},
	{
		name: "x",
		href: "https://twitter.com/astrodotbuild",
		label: m.footer_twitter({}, messages),
		icon: siX.path,
	},
	{
		name: "github",
		href: "https://github.com/withastro/astro",
		label: m.footer_github({}, messages),
		icon: siGithub.path,
	},
] as const;
</script>

<template>
	<footer
		class="mx-auto w-full px-6 text-sm text-muted"
		:class="home ? 'max-w-6xl md:px-10' : 'max-w-2xl'"
	>
		<div
			class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-rule py-6"
		>
			<p>{{ m.footer_copyright({ year }, messages) }}</p>
			<ul class="m-0 flex list-none items-center gap-1 p-0">
				<li v-for="social in socials" :key="social.name">
					<a
						:href="social.href"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex size-11 items-center justify-center rounded-full text-muted no-underline transition-colors hover:text-ink"
					>
						<svg
							viewBox="0 0 24 24"
							aria-hidden="true"
							focusable="false"
							class="size-4 shrink-0 fill-current"
						>
							<path :d="social.icon" />
						</svg>
						<span class="sr-only">{{ social.label }} · {{ newTab }}</span>
					</a>
				</li>
			</ul>
		</div>
	</footer>
</template>
