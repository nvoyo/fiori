<script setup lang="ts">
import { getRelativeLocaleUrl, pathHasLocale } from "astro:i18n";
import { navigate } from "astro:transitions/client";
// 单一真源：locales / baseLocale 全部来自 project.inlang/settings.json
// （paraglide 编译时写进 runtime.js，这里只 import，不重复声明）
import { m } from "@fiori/i18n/messages";
import {
	baseLocale,
	isLocale,
	locales as LOCALES,
	type Locale,
} from "@fiori/i18n/runtime";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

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

/** 去掉 URL 上的语言前缀："/zh/blog/" → "/blog/" */
function stripLocale(pathname: string): string {
	const clean = pathname.split(/[?#]/)[0];
	return pathHasLocale(clean) ? clean.replace(/^\/[^/]+/, "") || "/" : clean;
}

/** 生成目标语言 URL，交给 astro:i18n 处理 base / trailingSlash */
function withLocale(pathname: string, locale: string): string {
	return getRelativeLocaleUrl(locale, stripLocale(pathname).replace(/^\//, ""));
}

/** 当前语言收窄成 paraglide 的 `Locale` 字面量联合，m.* 只接受它 */
const current = computed<Locale>(() =>
	isLocale(props.locale) ? props.locale : baseLocale,
);

const options = computed(() =>
	LOCALES.map((locale) => ({
		locale,
		label: endonym(locale),
		href: withLocale(props.pathname, locale),
		active: locale === current.value,
	})),
);

const open = ref(false);
const root = ref<HTMLElement | null>(null);

/** 记住选择：写 cookie，下次访问无前缀 URL 时由 LocaleGuard 跳回来 */
function remember(locale: string) {
	if (typeof document === "undefined") return;
	document.cookie = `fiori-locale=${encodeURIComponent(locale)}; path=/; max-age=31536000; samesite=lax`;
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
	if (event.key === "Escape") open.value = false;
}

onMounted(() => {
	document.addEventListener("click", onDocumentClick);
	document.addEventListener("keydown", onKeydown);
	// 直接输 URL 进来时也记住当前语言
	remember(current.value);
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
	<div ref="root" class="locale-toggle">
		<button
			type="button"
			class="locale-toggle__button"
			aria-controls="locale-toggle-menu"
			:aria-expanded="open"
			:aria-label="m.locale_toggle_label({}, { locale: current })"
			@click="open = !open"
		>
			<i class="fa-solid fa-language" aria-hidden="true"></i>
			<span>{{ short(current) }}</span>
			<i
				class="fa-solid fa-chevron-down locale-toggle__caret"
				aria-hidden="true"
			></i>
		</button>

		<div
			v-show="open"
			id="locale-toggle-menu"
			class="locale-toggle__menu"
			:aria-label="m.locale_toggle_list_label({}, { locale: current })"
		>
			<ul>
				<li v-for="option in options" :key="option.locale">
					<a
						:href="option.href"
						:aria-current="option.active ? 'true' : undefined"
						:hreflang="option.locale"
						@click="go($event, option.href, option.locale)"
					>
						<span>{{ option.label }}</span>
						<span
							v-if="option.active"
							class="locale-toggle__check"
							aria-hidden="true"
							>✓</span
						>
					</a>
				</li>
			</ul>
		</div>
	</div>
</template>

<style scoped>
.locale-toggle {
	position: relative;
	display: inline-flex;
	align-self: center;
}

.locale-toggle__button {
	display: inline-flex;
	align-items: center;
	gap: 0.35em;
	padding: 0.4em 0.7em;
	border: 1px solid rgb(var(--gray-light));
	border-radius: 999px;
	background: transparent;
	color: rgb(var(--black));
	font-size: 0.85em;
	line-height: 1;
	white-space: nowrap;
	cursor: pointer;
}
.locale-toggle__button:hover {
	border-color: var(--accent);
	color: var(--accent);
}
.locale-toggle__button:focus-visible {
	outline: 2px solid var(--accent);
	outline-offset: 2px;
}
.locale-toggle__caret {
	font-size: 0.75em;
	opacity: 0.7;
}

.locale-toggle__menu {
	position: absolute;
	top: calc(100% + 0.35em);
	right: 0;
	z-index: 20;
	min-width: 9em;
	padding: 0.25em;
	background: var(--surface);
	border: 1px solid rgb(var(--gray-light));
	border-radius: 0.75em;
	box-shadow: var(--box-shadow);
}

.locale-toggle__menu ul {
	margin: 0;
	padding: 0;
	list-style: none;
}

.locale-toggle__menu a {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1em;
	padding: 0.5em 0.6em;
	border-radius: 0.5em;
	color: rgb(var(--black));
	font-size: 0.9em;
	text-decoration: none;
	white-space: nowrap;
}
.locale-toggle__menu a:hover,
.locale-toggle__menu a:focus-visible {
	background: rgba(var(--gray-light), 0.4);
	color: var(--accent);
	outline: none;
}
.locale-toggle__menu a[aria-current="true"] {
	font-weight: bolder;
}
.locale-toggle__check {
	color: var(--accent);
}
</style>
