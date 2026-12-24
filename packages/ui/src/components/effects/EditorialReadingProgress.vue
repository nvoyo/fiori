<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

const track = useTemplateRef<HTMLElement>("track");
const progress = ref(0);
const hidden = ref(false);
let cleanup: (() => void) | undefined;

onMounted(() => {
	const element = track.value;
	if (!element?.isConnected) return;

	const listeners = new AbortController();
	const { signal } = listeners;
	let body: HTMLElement | null = null;
	const update = () => {
		if (signal.aborted) return;
		if (!body) {
			body = document.querySelector<HTMLElement>("[data-editorial-body]");
			if (!body) return;
			observer?.observe(body);
		}
		const scroll = window.scrollY;
		const end = Math.max(
			0,
			body.getBoundingClientRect().bottom + scroll - window.innerHeight,
		);
		if (end <= 0) {
			hidden.value = true;
			progress.value = 1;
			return;
		}
		hidden.value = false;
		progress.value = Math.max(0, Math.min(scroll / end, 1));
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
		v-show="!hidden"
		ref="track"
		aria-hidden="true"
		class="pointer-events-none fixed inset-x-0 top-3 z-[85] mx-auto flex h-1 w-full max-w-2xl items-center px-6"
	>
		<div
			class="h-0.5 w-full overflow-hidden rounded-full bg-muted/25 dark:bg-ink/20"
		>
			<span
				class="block h-full origin-left rounded-full bg-muted dark:bg-ink"
				:style="{ scale: `${progress} 1` }"
			></span>
		</div>
	</div>
</template>
