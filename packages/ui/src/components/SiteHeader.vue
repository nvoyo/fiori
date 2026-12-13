<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import { baseLocale, isLocale, type Locale } from "@fiori/i18n/runtime";
import { Menu, X } from "lucide-vue-next";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

import { isActiveLink, localeUrl } from "../lib/locale";
import LocaleToggle from "./LocaleToggle.vue";
import ThemeToggle from "./ThemeToggle.vue";

const props = withDefaults(
	defineProps<{ locale?: string; pathname?: string }>(),
	{ locale: baseLocale, pathname: "/" },
);

const current = computed<Locale>(() =>
	isLocale(props.locale) ? props.locale : baseLocale,
);

const links = computed(() => [
	{
		key: "home",
		label: m.nav_home({}, { locale: current.value }),
		href: localeUrl(current.value, "/"),
	},
	{
		key: "blog",
		label: m.nav_blog({}, { locale: current.value }),
		href: localeUrl(current.value, "/blog/"),
	},
	{
		key: "about",
		label: m.nav_about({}, { locale: current.value }),
		href: localeUrl(current.value, "/about/"),
	},
]);

/** 窄屏的导航抽屉：只折叠三个导航链接，主题/语言切换始终可见 */
const open = ref(false);
const panel = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);

function closeMenu(restoreFocus = false) {
	if (!open.value) return;
	open.value = false;
	if (restoreFocus) trigger.value?.focus();
}

function onDocumentClick(event: MouseEvent) {
	if (!open.value) return;
	const target = event.target as Node;
	if (!panel.value?.contains(target) && !trigger.value?.contains(target)) {
		open.value = false;
	}
}

function onKeydown(event: KeyboardEvent) {
	if (event.key === "Escape") closeMenu(true);
}

onMounted(() => {
	document.addEventListener("click", onDocumentClick);
	document.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => {
	document.removeEventListener("click", onDocumentClick);
	document.removeEventListener("keydown", onKeydown);
});

// 客户端导航换页后收起抽屉
watch(
	() => props.pathname,
	() => (open.value = false),
);
</script>

<template>
	<header
		class="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur"
	>
		<nav
			class="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-2 px-4"
			:aria-label="m.menu_label({}, { locale: current })"
		>
			<a
				:href="localeUrl(current, '/')"
				class="py-3 text-base font-semibold tracking-tight text-ink no-underline hover:text-accent focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				{{ m.site_title({}, { locale: current }) }}
			</a>

			<div class="flex items-center gap-2 py-2">
				<!-- 桌面：内联导航 -->
				<ul class="m-0 hidden list-none items-center gap-1 p-0 sm:flex">
					<li v-for="link in links" :key="link.key">
						<a
							:href="link.href"
							class="inline-flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm text-ink no-underline transition-colors duration-200 motion-reduce:transition-none hover:text-accent focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
							:class="
								isActiveLink(props.pathname, link.href)
									? 'border-accent font-semibold text-accent'
									: ''
							"
							:aria-current="
								isActiveLink(props.pathname, link.href) ? 'page' : undefined
							"
						>
							{{ link.label }}
						</a>
					</li>
				</ul>

				<!-- 窄屏：导航抽屉开关（主题/语言切换不折叠） -->
				<button
					ref="trigger"
					type="button"
					class="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-line bg-transparent text-ink transition-colors duration-300 motion-reduce:transition-none hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:hidden"
					aria-controls="site-nav-menu"
					:aria-expanded="open"
					:aria-label="m.menu_label({}, { locale: current })"
					@click="open = !open"
				>
					<X v-if="open" class="size-5" aria-hidden="true" />
					<Menu v-else class="size-5" aria-hidden="true" />
				</button>

				<ThemeToggle :locale="current" />
				<LocaleToggle :locale="current" :pathname="props.pathname" />
			</div>

			<!-- 窄屏展开的导航列表：整行铺满 -->
			<ul
				v-show="open"
				id="site-nav-menu"
				ref="panel"
				class="m-0 w-full list-none border-t border-line p-0 pt-1 pb-2 sm:hidden"
			>
				<li v-for="link in links" :key="link.key">
					<a
						:href="link.href"
						class="flex min-h-11 items-center rounded-md px-3 text-sm text-ink no-underline transition-colors duration-200 motion-reduce:transition-none hover:bg-canvas hover:text-accent focus-visible:bg-canvas focus-visible:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						:class="
							isActiveLink(props.pathname, link.href)
								? 'font-semibold text-accent'
								: ''
						"
						:aria-current="
							isActiveLink(props.pathname, link.href) ? 'page' : undefined
						"
						@click="closeMenu()"
					>
						{{ link.label }}
					</a>
				</li>
			</ul>
		</nav>
	</header>
</template>
