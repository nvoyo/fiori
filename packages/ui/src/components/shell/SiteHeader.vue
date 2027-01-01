<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import type { Locale } from "@fiori/i18n/runtime";
import { localeUrl } from "../../lib/locale";

const props = defineProps<{
	locale: Locale;
	pathname: string;
	home: boolean;
}>();

const messages = { locale: props.locale };
const homeHref = localeUrl(props.locale);
const normalize = (path: string) => `${path.replace(/\/+$/, "")}/`;
const here = normalize(props.pathname);
const links = [
	{ path: "/", label: m.nav_home({}, messages), section: false },
	{ path: "/blog/", label: m.nav_blog({}, messages), section: true },
	{ path: "/tag/", label: m.nav_tags({}, messages), section: true },
	{ path: "/about/", label: m.nav_about({}, messages), section: true },
	{ path: "/friends/", label: m.nav_friends({}, messages), section: false },
].map(({ path: route, label, section }) => {
	const href = localeUrl(props.locale, route);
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
		class="z-20 mx-auto w-full max-w-6xl px-6 md:px-10"
		:class="home ? 'absolute inset-x-0 top-0' : 'relative'"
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
					class="m-0 flex flex-wrap items-center gap-x-5 gap-y-0 p-0 text-sm max-[23rem]:gap-x-2 md:gap-x-4"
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
