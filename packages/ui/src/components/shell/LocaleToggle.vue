<script setup lang="ts">
import { navigate } from "astro:transitions/client";
import { m } from "@fiori/i18n/messages";
import {
	baseLocale,
	isLocale,
	type Locale,
	locales,
} from "@fiori/i18n/runtime";
import { Check, ChevronDown, Languages } from "lucide-vue-next";
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	ref,
	watch,
} from "vue";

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

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);
const menu = ref<HTMLElement | null>(null);

/** 菜单里可 Tab 的项：当前只有 <a role="menuitem">，保持通用一点 */
function focusables(): HTMLElement[] {
	if (!menu.value) return [];
	return Array.from(
		menu.value.querySelectorAll<HTMLElement>(
			'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
		),
	);
}

/**
 * 轻量 FocusTrap：打开时把焦点送进菜单第一项，Tab 在首/末项之间循环，
 * 不会跑到菜单外。不引依赖、不接管除 Tab 之外的键（↑↓ 交给浏览器/使用者）。
 */
function trapTab(event: KeyboardEvent): void {
	if (event.key !== "Tab" || !open.value) return;
	const items = focusables();
	if (items.length === 0) return;
	const first = items[0];
	const last = items[items.length - 1];
	const active = document.activeElement as HTMLElement | null;

	if (event.shiftKey) {
		if (active === first || !menu.value?.contains(active)) {
			event.preventDefault();
			last.focus();
		}
		return;
	}
	if (active === last || !menu.value?.contains(active)) {
		event.preventDefault();
		first.focus();
	}
}

/** 打开后把焦点送进菜单，键盘用户不必再 Tab 一次才进得去 */
watch(open, (isOpen) => {
	if (!isOpen) return;
	// nextTick 保证 v-show 已经从 display:none 切回来，否则 focus() 是空操作
	void nextTick(() => focusables()[0]?.focus());
});

/** 记住选择：写 cookie，下次访问无前缀 URL 时由 LocaleGuard 跳回来 */
function remember(locale: string) {
	if (typeof document === "undefined") return;
	document.cookie = `fiori-locale=!${encodeURIComponent(locale)}; path=/; max-age=31536000; samesite=lax`;
}

function go(event: MouseEvent, href: string, locale: string) {
	// ⌘/Ctrl/Shift/Alt + 点击、中键 → 交还给浏览器（新标签页、新窗口等）
	if (
		event.button !== 0 ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey
	) {
		return;
	}
	event.preventDefault();
	remember(locale);
	open.value = false;
	navigate(href);
}

function onDocumentClick(event: MouseEvent) {
	if (!root.value?.contains(event.target as Node)) open.value = false;
}

function onKeydown(event: KeyboardEvent) {
	if (event.key === "Escape" && open.value) {
		open.value = false;
		// 关闭后焦点回到触发按钮，键盘用户不会丢失位置
		button.value?.focus();
		return;
	}
	trapTab(event);
}

onMounted(() => {
	document.addEventListener("click", onDocumentClick);
	document.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => {
	document.removeEventListener("click", onDocumentClick);
	document.removeEventListener("keydown", onKeydown);
});

watch(
	() => props.locale,
	() => (open.value = false),
);
</script>

<template>
	<div ref="root" class="relative inline-flex self-center">
		<button
			ref="button"
			type="button"
			class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-transparent px-3 text-sm leading-none whitespace-nowrap text-ink transition-colors duration-300 motion-reduce:transition-none hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			aria-controls="locale-toggle-menu"
			aria-haspopup="menu"
			:aria-expanded="open"
			:aria-label="m.locale_toggle_label({}, { locale: current })"
			@click="open = !open"
		>
			<Languages class="size-4" aria-hidden="true" />
			<span>{{ short(current) }}</span>
			<ChevronDown
				class="size-3.5 opacity-70 transition-transform duration-200 motion-reduce:transition-none"
				:class="open ? 'rotate-180' : ''"
				aria-hidden="true"
			/>
		</button>

		<div
			v-show="open"
			id="locale-toggle-menu"
			ref="menu"
			role="menu"
			class="absolute top-[calc(100%+0.35em)] right-0 z-20 min-w-36 rounded-xl border border-line bg-surface p-1 shadow-card"
			:aria-label="m.locale_toggle_list_label({}, { locale: current })"
		>
			<ul class="m-0 list-none p-0" role="none">
				<li v-for="option in options" :key="option.locale" role="none">
					<a
						:href="option.href"
						role="menuitem"
						class="flex min-h-11 items-center justify-between gap-4 rounded-lg px-3 text-sm whitespace-nowrap text-ink no-underline transition-colors duration-200 motion-reduce:transition-none hover:bg-canvas hover:text-accent focus-visible:bg-canvas focus-visible:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						:class="option.active ? 'font-bold' : ''"
						:aria-current="option.active ? 'true' : undefined"
						:hreflang="option.locale"
						@click="go($event, option.href, option.locale)"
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
		</div>
	</div>
</template>
