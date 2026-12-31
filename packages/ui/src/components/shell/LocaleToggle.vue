<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import {
	baseLocale,
	isLocale,
	type Locale,
	locales,
} from "@fiori/i18n/runtime";
import { Check, ChevronDown, Languages } from "lucide-vue-next";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

import { localeUrl } from "../../lib/locale";

const props = withDefaults(
	defineProps<{ locale?: string; pathname?: string }>(),
	{ locale: baseLocale, pathname: "/" },
);

/** 语言代码 → 该语言的自称。Intl 自带数据，不用维护映射表。 */
function endonym(code: string): string {
	try {
		return new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code;
	} catch {
		return code; // 老浏览器没有 Intl.DisplayNames
	}
}

/** 徽标缩写：en→EN，pt-BR→PT，zh-Hant→ZH。不需要翻译。 */
function short(code: string): string {
	return code.split("-")[0].toUpperCase();
}

const current = computed<Locale>(() =>
	isLocale(props.locale) ? props.locale : baseLocale,
);

const options = computed(() =>
	locales.map((locale) => ({
		locale,
		label: endonym(locale),
		href: localeUrl(locale, props.pathname),
		active: locale === current.value,
	})),
);

const root = ref<HTMLDetailsElement | null>(null);
const trigger = ref<HTMLElement | null>(null);

function close() {
	if (root.value?.open) root.value.open = false;
}

function choose(event: MouseEvent, locale: Locale) {
	// ⌘/Ctrl/Shift/Alt + 点击、中键 → 交还给浏览器（新标签页、新窗口等）
	if (
		event.defaultPrevented ||
		event.button !== 0 ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey
	) {
		return;
	}
	// 只记住当前页里的显式选择；链接仍由 Astro ClientRouter 或浏览器正常导航。
	document.cookie = `fiori-locale=!${encodeURIComponent(locale)}; path=/; max-age=31536000; samesite=lax`;
	close();
	trigger.value?.focus();
}

function onOutside(event: Event) {
	if (root.value?.open && !event.composedPath().includes(root.value)) close();
}

function onEscape(event: KeyboardEvent) {
	if (!root.value?.open) return;
	event.preventDefault();
	close();
	trigger.value?.focus();
}

onMounted(() => {
	document.addEventListener("click", onOutside);
	document.addEventListener("focusin", onOutside);
});
onBeforeUnmount(() => {
	document.removeEventListener("click", onOutside);
	document.removeEventListener("focusin", onOutside);
});

watch(() => props.locale, close);
</script>

<template>
	<details
		ref="root"
		class="group relative inline-flex self-center"
		@keydown.esc="onEscape"
	>
		<summary
			ref="trigger"
			class="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-transparent px-3 text-sm leading-none whitespace-nowrap text-ink transition-colors duration-300 motion-reduce:transition-none hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
			:aria-label="m.locale_toggle_label({}, { locale: current })"
		>
			<Languages class="size-4" aria-hidden="true" />
			<span>{{ short(current) }}</span>
			<ChevronDown
				class="size-3.5 opacity-70 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
				aria-hidden="true"
			/>
		</summary>

		<nav
			class="absolute top-[calc(100%+0.35em)] right-0 z-20 min-w-36 rounded-xl border border-line bg-surface p-1 shadow-card"
			:aria-label="m.locale_toggle_list_label({}, { locale: current })"
		>
			<ul class="m-0 list-none p-0">
				<li v-for="option in options" :key="option.locale">
					<a
						:href="option.href"
						class="flex min-h-11 items-center justify-between gap-4 rounded-lg px-3 text-sm whitespace-nowrap text-ink no-underline transition-colors duration-200 motion-reduce:transition-none hover:bg-canvas hover:text-accent focus-visible:bg-canvas focus-visible:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						:class="option.active ? 'font-bold' : ''"
						:aria-current="option.active ? 'page' : undefined"
						:lang="option.locale"
						:hreflang="option.locale"
						@click="choose($event, option.locale)"
					>
						<span>{{ option.label }}</span>
						<Check
							v-if="option.active"
							class="size-4 shrink-0 text-accent"
							aria-hidden="true"
						/>
					</a>
				</li>
			</ul>
		</nav>
	</details>
</template>
