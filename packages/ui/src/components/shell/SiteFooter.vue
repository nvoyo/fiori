<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import type { Locale } from "@fiori/i18n/runtime";

import { siBilibili, siBluesky, siGithub } from "simple-icons";

const props = defineProps<{
	locale: Locale;
	home: boolean;
}>();

const messages = { locale: props.locale };
const year = new Date().getFullYear();
const newTab = m.link_new_tab({}, messages);
const socials = [
	{
		name: "Bilibili",
		href: "https://space.bilibili.com/9760611",
		label: m.footer_bilibili({}, messages),
		icon: siBilibili.path,
	},
	{
		name: "bluesky",
		href: "https://bsky.app/profile/asc.pub",
		label: m.footer_bluesky({}, messages),
		icon: siBluesky.path,
	},
	{
		name: "github",
		href: "https://github.com/nvoyo/fiori",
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
