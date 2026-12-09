<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import { baseLocale, isLocale, type Locale } from "@fiori/i18n/runtime";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

const props = withDefaults(defineProps<{ locale?: string }>(), {
	locale: baseLocale,
});

const STORAGE_KEY = "fiori-theme";

/**
 * 只用于 aria-pressed。图标的显示/隐藏完全由 <html class="dark"> 驱动，
 * 因为那个类在首屏绘制前就被 BaseHead 的内联脚本贴好了 —— 服务端渲染的
 * HTML 猜不到主题，交给 CSS 就不会出现"先显示太阳再跳成月亮"的闪烁。
 */
const isDark = ref(false);

const current = computed<Locale>(() =>
	isLocale(props.locale) ? props.locale : baseLocale,
);

function sync() {
	isDark.value = document.documentElement.classList.contains("dark");
}

function toggle() {
	const next = !document.documentElement.classList.contains("dark");
	document.documentElement.classList.toggle("dark", next);
	isDark.value = next;
	try {
		localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
	} catch {
		// 隐私模式下写不进去，本次会话内主题仍然生效
	}
}

onMounted(() => {
	sync();
	// after-swap 比 page-load 早：router.js:252 在 swap 后立刻发，
	// page-load 要等 runScripts() 跑完（router.js:424-427）
	document.addEventListener("astro:after-swap", sync);
	document.addEventListener("astro:page-load", sync);
});

onBeforeUnmount(() => {
	document.removeEventListener("astro:after-swap", sync);
	document.removeEventListener("astro:page-load", sync);
});
</script>

<template>
	<button
		type="button"
		class="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-[rgb(var(--gray-light))] bg-transparent text-[rgb(var(--black))] transition-colors duration-300 hover:border-[var(--accent)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
		:aria-label="m.theme_toggle_label({}, { locale: current })"
		:aria-pressed="isDark"
		@click="toggle"
	>
		<i
			class="fa-solid fa-sun absolute rotate-0 scale-100 text-sm opacity-100 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] dark:rotate-90 dark:scale-0 dark:opacity-0"
			aria-hidden="true"
		></i>
		<i
			class="fa-solid fa-moon absolute -rotate-90 scale-0 text-sm opacity-0 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] dark:rotate-0 dark:scale-100 dark:opacity-100"
			aria-hidden="true"
		></i>
	</button>
</template>
