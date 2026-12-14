<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

const track = useTemplateRef<HTMLElement>("track");
const progress = ref(0);
let cleanup: (() => void) | undefined;

onMounted(() => {
	const element = track.value;
	const article = element?.closest("article");
	if (!element?.isConnected || !article) return;

	const listeners = new AbortController();
	const { signal } = listeners;
	let body: HTMLElement | null = null;
	const update = () => {
		if (signal.aborted) return;
		if (!body) {
			// The island can hydrate before its later siblings have streamed in.
			body = article.querySelector<HTMLElement>("[data-editorial-body]");
			if (!body) return;
			observer?.observe(body);
		}
		const scroll = window.scrollY;
		const end = Math.max(
			0,
			body.getBoundingClientRect().bottom + scroll - window.innerHeight,
		);
		progress.value = end > 0 ? Math.max(0, Math.min(scroll / end, 1)) : 0;
	};

	const observer =
		typeof ResizeObserver === "undefined"
			? undefined
			: new ResizeObserver(update);
	cleanup = () => {
		listeners.abort();
		observer?.disconnect();
	};
	window.addEventListener("scroll", update, { passive: true, signal });
	window.addEventListener("resize", update, { signal });
	document.addEventListener("astro:page-load", update, { once: true, signal });
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", update, {
			once: true,
			signal,
		});
	}
	document.addEventListener("astro:before-swap", cleanup, {
		once: true,
		signal,
	});
	update();
});

onBeforeUnmount(() => cleanup?.());
</script>

<template>
	<div
		ref="track"
		aria-hidden="true"
		class="pointer-events-none fixed inset-x-0 top-0 z-40 block h-0.5"
	>
		<span
			class="block h-full origin-left bg-ink"
			:style="{ scale: `${progress} 1` }"
		></span>
	</div>
</template>
