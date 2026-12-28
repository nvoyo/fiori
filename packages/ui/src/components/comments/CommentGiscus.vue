<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

interface Props {
	/** 不随界面语言变化的评论键。 */
	term: string;
	/** 启用 Giscus 严格匹配；旧博客讨论保持原有匹配方式。 */
	strict?: boolean;
	/** giscus 的 locale 代码，不是本项目的 locale（zh → zh-CN） */
	lang?: string;
	repo?: string;
	repoId?: string;
	category?: string;
	categoryId?: string;
}

const props = withDefaults(defineProps<Props>(), {
	lang: "en",
	repo: "nvoyo/fiori",
	repoId: "R_kgDOWJIDgQ",
	category: "Comments",
	categoryId: "DIC_kwDOWJIDgc4DNBUO",
});

const host = ref<HTMLElement | null>(null);

/** 主题真源就是 <html class="dark">，与 ThemeToggle / BaseHead 的内联脚本一致 */
function giscusTheme(): "dark" | "light" {
	if (typeof document === "undefined") return "light";
	return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

/**
 * 把 giscus 的 client.js 挂到本组件的容器里。
 *
 * 只做一次：SPA 导航后 ClientRouter 会换掉整个 <astro-island>，新元素上的
 * dataset 是空的，所以这个标记天然按页面重置，不需要手动清理。
 */
function mount(): void {
	const el = host.value;
	const { term, strict } = props;
	// isConnected：旧组件卸载后，它挂在 document 上的 page-load 监听还可能被
	// 触发，此时 el 已脱离文档，直接跳过
	if (!term || !el?.isConnected || el.dataset.mounted === "1") return;
	el.dataset.mounted = "1";

	const script = document.createElement("script");
	script.src = "https://giscus.app/client.js";
	script.async = true;
	script.crossOrigin = "anonymous";

	const attrs: Record<string, string> = {
		"data-repo": props.repo,
		"data-repo-id": props.repoId,
		"data-category": props.category,
		"data-category-id": props.categoryId,
		"data-mapping": "specific",
		"data-term": term,
		...(strict ? { "data-strict": "1" } : {}),
		"data-reactions-enabled": "1",
		"data-emit-metadata": "0",
		"data-input-position": "bottom",
		// 首屏就跟当前主题，避免暗色页面里闪一块白评论区
		"data-theme": giscusTheme(),
		"data-lang": props.lang,
		"data-loading": "lazy",
	};

	for (const [key, value] of Object.entries(attrs)) {
		script.setAttribute(key, value);
	}

	el.appendChild(script);
}

/**
 * 运行时换主题：giscus 官方支持向 iframe postMessage
 * `{ giscus: { setConfig: { theme } } }`，不用重载 iframe（评论不会丢）。
 */
function syncTheme(): void {
	const frame = host.value?.querySelector<HTMLIFrameElement>(
		"iframe.giscus-frame",
	);
	if (!frame?.contentWindow) return;
	frame.contentWindow.postMessage(
		{ giscus: { setConfig: { theme: giscusTheme() } } },
		"https://giscus.app",
	);
}

/**
 * 主题切换没有自定义事件：ThemeToggle 直接 toggle <html class="dark">，
 * BaseHead 的内联脚本在 after-swap / page-load 时重算。所以看类名变化最可靠，
 * 同时保留那两个事件作为兜底（首次 apply 时 iframe 可能还没建好）。
 */
let observer: MutationObserver | null = null;

onMounted(() => {
	mount();
	document.addEventListener("astro:page-load", mount);
	document.addEventListener("astro:page-load", syncTheme);

	observer = new MutationObserver(syncTheme);
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ["class"],
	});
});

onBeforeUnmount(() => {
	document.removeEventListener("astro:page-load", mount);
	document.removeEventListener("astro:page-load", syncTheme);
	observer?.disconnect();
	observer = null;
});
</script>

<template>
	<!-- giscus 自己创建的 iframe 在容器里，宽度铺满、去掉边框 -->
	<div ref="host" class="[&_.giscus-frame]:w-full [&_.giscus-frame]:border-0" />
</template>
