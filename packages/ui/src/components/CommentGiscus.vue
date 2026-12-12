<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

interface Props {
	/** 讨论 key，用不带语言前缀的 slug */
	term: string;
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

/**
 * 把 giscus 的 client.js 挂到本组件的容器里。
 *
 * 只做一次：SPA 导航后 ClientRouter 会换掉整个 <astro-island>，
 * 新元素上的 dataset 是空的，所以这个标记天然按页面重置，
 * 不需要手动清理。
 */
function mount(): void {
	const el = host.value;
	// isConnected：旧组件卸载后，它挂在 document 上的 page-load 监听
	// 还可能被触发，此时 el 已脱离文档，直接跳过
	if (!el?.isConnected || el.dataset.mounted === "1") return;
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
		"data-term": props.term,
		"data-reactions-enabled": "1",
		"data-emit-metadata": "0",
		"data-input-position": "bottom",
		"data-theme": "light",
		"data-lang": props.lang,
		"data-loading": "lazy",
	};

	for (const [key, value] of Object.entries(attrs)) {
		script.setAttribute(key, value);
	}

	el.appendChild(script);
}

onMounted(() => {
	mount();
	// 兜底：hydration 被推迟时，page-load 事件仍能触发挂载
	document.addEventListener("astro:page-load", mount);
});

onBeforeUnmount(() => {
	document.removeEventListener("astro:page-load", mount);
});
</script>

<template>
	<div ref="host" class="comment-giscus"></div>
</template>

<style scoped>
/* giscus 自己创建的 iframe，用 :deep 穿透 scoped 边界 */
.comment-giscus :deep(.giscus-frame) {
	width: 100%;
	border: none;
	color-scheme: light;
}
</style>
