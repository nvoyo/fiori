<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import type { Locale } from "@fiori/i18n/runtime";

const props = defineProps<{
	locale: Locale;
	pathname: string;
	home: boolean;
	homeHref: string;
	blogHref: string;
	aboutHref: string;
}>();

const messages = { locale: props.locale };
const normalize = (path: string) => `${path.replace(/\/+$/, "")}/`;
const here = normalize(props.pathname);
const links = [
	{ href: props.homeHref, label: m.nav_home({}, messages), section: false },
	{ href: props.blogHref, label: m.nav_blog({}, messages), section: true },
	{ href: props.aboutHref, label: m.nav_about({}, messages), section: true },
].map(({ href, label, section }) => {
	const path = normalize(href);
	const exact = here === path;
	const active = exact || (section && here.startsWith(path));
	return {
		href,
		label,
		active,
		ariaCurrent: exact ? "page" : active ? "location" : undefined,
	} as const;
});
</script>

<template>
	<header
		class="z-20 mx-auto w-full px-6"
		:class="
			home
				? 'absolute inset-x-0 top-0 max-w-6xl md:px-10'
				: 'relative max-w-2xl'
		"
	>
		<div
			class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-5 md:py-8"
		>
			<a
				:href="homeHref"
				class="font-medium tracking-tight text-ink no-underline"
			>
				{{ m.site_title({}, messages) }}
			</a>
			<nav
				:aria-label="m.menu_label({}, messages)"
				class="order-3 w-full md:order-none md:w-auto"
			>
				<ul
					class="m-0 flex flex-wrap items-center gap-x-5 gap-y-0 p-0 text-sm md:gap-x-4"
				>
					<li v-for="link in links" :key="link.href" class="list-none">
						<a
							:href="link.href"
							:aria-current="link.ariaCurrent"
							class="inline-flex min-h-11 items-center no-underline transition-colors hover:text-ink"
							:class="link.active ? 'font-medium text-ink' : 'text-muted'"
						>
							{{ link.label }}
						</a>
					</li>
				</ul>
			</nav>
			<div class="flex shrink-0 items-center gap-2">
				<slot name="theme" />
				<slot name="locale-control" />
			</div>
		</div>
	</header>
</template>
