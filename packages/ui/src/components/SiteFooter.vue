<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import { baseLocale, isLocale, type Locale } from "@fiori/i18n/runtime";
import { computed } from "vue";

import SocialIcon from "./SocialIcon.vue";

const props = withDefaults(defineProps<{ locale?: string }>(), {
	locale: baseLocale,
});

const current = computed<Locale>(() =>
	isLocale(props.locale) ? props.locale : baseLocale,
);

const year = new Date().getFullYear();

/** 三个外链；文案走 i18n，新窗口提示放在 sr-only 里给读屏用户 */
const socials = computed(() => [
	{
		name: "mastodon" as const,
		href: "https://m.webtoo.ls/@astro",
		label: `${m.footer_mastodon({}, { locale: current.value })} · ${m.link_new_tab({}, { locale: current.value })}`,
	},
	{
		name: "x" as const,
		href: "https://twitter.com/astrodotbuild",
		label: `${m.footer_twitter({}, { locale: current.value })} · ${m.link_new_tab({}, { locale: current.value })}`,
	},
	{
		name: "github" as const,
		href: "https://github.com/withastro/astro",
		label: `${m.footer_github({}, { locale: current.value })} · ${m.link_new_tab({}, { locale: current.value })}`,
	},
]);
</script>

<template>
	<footer
		class="border-t border-line bg-canvas px-4 py-10 text-center text-sm text-muted"
	>
		<p class="m-0">
			{{ m.footer_copyright({ year }, { locale: current }) }}
		</p>
		<ul class="mt-4 flex list-none items-center justify-center gap-1 p-0">
			<li v-for="social in socials" :key="social.name">
				<a
					:href="social.href"
					class="inline-flex size-11 items-center justify-center rounded-full text-muted no-underline transition-colors duration-200 motion-reduce:transition-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					target="_blank"
					rel="noopener noreferrer"
				>
					<SocialIcon :name="social.name" class="size-5" />
					<span class="sr-only">{{ social.label }}</span>
				</a>
			</li>
		</ul>
	</footer>
</template>
