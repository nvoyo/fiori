<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import { baseLocale, isLocale, type Locale } from "@fiori/i18n/runtime";
import { Moon, Sun } from "lucide-vue-next";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

const props = withDefaults(defineProps<{ locale?: string }>(), {
	locale: baseLocale,
});

const STORAGE_KEY = "fiori-theme";

/**
 * 只用于 aria-pressed。图标显隐完全由 <html class="dark"> 驱动 —— 那个类在首屏
 * 绘制前就被 BaseHead 的内联脚本贴好了，服务端 HTML 猜不到主题，交给 CSS 就不会
 * 出现「先显示太阳再跳成月亮」的闪烁。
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
	// after-swap 比 page-load 早：router 在 swap 后立刻发，page-load 要等 runScripts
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
		class="relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-transparent text-ink transition-colors duration-300 motion-reduce:transition-none hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
		:aria-label="m.theme_toggle_label({}, { locale: current })"
		:aria-pressed="isDark"
		@click="toggle"
	>
		<Sun
			class="absolute size-5 rotate-0 scale-100 opacity-100 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none dark:rotate-90 dark:scale-0 dark:opacity-0"
			aria-hidden="true"
		/>
		<Moon
			class="absolute size-5 -rotate-90 scale-0 opacity-0 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none dark:rotate-0 dark:scale-100 dark:opacity-100"
			aria-hidden="true"
		/>
	</button>
</template>
