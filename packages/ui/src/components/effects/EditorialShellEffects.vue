<script setup lang="ts">
import { m } from "@fiori/i18n/messages";
import type { Locale } from "@fiori/i18n/runtime";
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

const props = defineProps<{ home: boolean; locale: Locale }>();
const loading = computed(() => m.loading_label({}, { locale: props.locale }));
const loadingAttribute = "data-editorial-loading";
const loaderVisible = ref(true);
const leaving = ref(false);
const number = ref(0);
const progress = ref(0);
const cursor = useTemplateRef<HTMLElement>("cursor");
const cursorLabel = useTemplateRef<HTMLElement>("cursorLabel");

let stopLoader: (() => void) | undefined;
let stopCursor: (() => void) | undefined;

function startLoader(root: HTMLElement) {
	const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
	// Only Astro's inline head script can opt into the first-load overlay.
	if (!root.hasAttribute(loadingAttribute) || !motion.matches) {
		root.removeAttribute(loadingAttribute);
		loaderVisible.value = false;
		return;
	}

	const start = performance.now();
	const listeners = new AbortController();
	const { signal } = listeners;
	let frame = 0;
	let reveal = 0;
	let remove = 0;
	let timeout = 0;
	let shown = 0;
	let fontsReady = !document.fonts;
	let pageReady = document.readyState === "complete";

	const release = () => root.removeAttribute(loadingAttribute);
	const stop = () => {
		if (signal.aborted) return;
		listeners.abort();
		cancelAnimationFrame(frame);
		window.clearTimeout(reveal);
		window.clearTimeout(remove);
		window.clearTimeout(timeout);
		release();
		loaderVisible.value = false;
	};
	stopLoader = stop;

	function tick(now: number) {
		if (
			signal.aborted ||
			!motion.matches ||
			!root.hasAttribute(loadingAttribute)
		) {
			stop();
			return;
		}
		const elapsed = now - start;
		const cap =
			elapsed > 3100
				? 1
				: 0.3 + 0.35 * (Number(fontsReady) + Number(pageReady));
		shown += (Math.min(elapsed / 1300, cap) - shown) * 0.13;
		if (shown > 0.995) shown = 1;
		const next = Math.floor(shown * 100);
		if (next !== number.value) {
			number.value = next;
			progress.value = shown;
		}
		if (shown === 1) {
			window.clearTimeout(timeout);
			leaving.value = true;
			reveal = window.setTimeout(release, 180);
			remove = window.setTimeout(stop, 620);
		} else {
			frame = requestAnimationFrame(tick);
		}
	}

	document.fonts?.ready.then(() => {
		if (!signal.aborted) fontsReady = true;
	});
	if (!pageReady) {
		window.addEventListener(
			"load",
			() => {
				pageReady = true;
			},
			{ once: true, signal },
		);
	}
	// Don't cover keyboard focus or keep the overlay in a cached or swapped page.
	window.addEventListener("keydown", stop, { once: true, signal });
	window.addEventListener("pagehide", stop, { once: true, signal });
	document.addEventListener("astro:before-preparation", stop, {
		once: true,
		signal,
	});
	document.addEventListener("astro:before-swap", stop, { once: true, signal });
	motion.addEventListener(
		"change",
		() => {
			if (!motion.matches) stop();
		},
		{ signal },
	);
	timeout = window.setTimeout(stop, 4800);
	frame = requestAnimationFrame(tick);
}

function startCursor(
	root: HTMLElement,
	element: HTMLElement,
	text: HTMLElement,
) {
	const finePointer = window.matchMedia(
		"(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
	);
	const listeners = new AbortController();
	const { signal } = listeners;
	function hide() {
		element.removeAttribute("data-visible");
	}

	function usesNativeCursor(target: EventTarget | null) {
		return (
			!(target instanceof Element) ||
			!document.body.contains(target) ||
			Boolean(
				target.closest(
					"iframe, input, textarea, select, [contenteditable]:not([contenteditable='false'])",
				),
			)
		);
	}

	function move(event: PointerEvent) {
		const { clientX, clientY, target } = event;
		if (
			event.pointerType !== "mouse" ||
			root.hasAttribute(loadingAttribute) ||
			clientX < 0 ||
			clientX >= root.clientWidth ||
			clientY < 0 ||
			clientY >= root.clientHeight ||
			usesNativeCursor(target)
		) {
			hide();
			return;
		}
		element.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;
		const label =
			target instanceof Element
				? target.closest("[data-cursor]")?.getAttribute("data-cursor")
				: null;
		if (text.textContent !== (label ?? "")) text.textContent = label ?? "";
		element.toggleAttribute("data-labelled", Boolean(label));
		element.setAttribute("data-visible", "");
	}

	function leave(event: PointerEvent) {
		if (usesNativeCursor(event.relatedTarget)) hide();
	}

	function syncPointer() {
		if (finePointer.matches) {
			window.addEventListener("pointermove", move, { passive: true, signal });
		} else {
			window.removeEventListener("pointermove", move);
			hide();
		}
	}

	stopCursor = () => {
		listeners.abort();
		hide();
	};
	finePointer.addEventListener("change", syncPointer, { signal });
	document.addEventListener("astro:before-swap", stopCursor, {
		once: true,
		signal,
	});
	root.addEventListener("pointerout", leave, { signal });
	root.addEventListener("pointerleave", hide, { signal });
	root.addEventListener("pointercancel", hide, { signal });
	window.addEventListener("blur", hide, { signal });
	window.addEventListener("pagehide", hide, { signal });
	syncPointer();
}

onMounted(() => {
	if (!cursor.value?.isConnected || !cursorLabel.value) return;
	const root = document.documentElement;
	startLoader(root);
	startCursor(root, cursor.value, cursorLabel.value);
});

onBeforeUnmount(() => {
	stopLoader?.();
	stopCursor?.();
});
</script>

<template>
	<div aria-hidden="true" class="pointer-events-none fixed inset-0 z-0">
		<div
			class="mx-auto grid h-full grid-cols-2 border-x border-rule opacity-60 md:grid-cols-4"
			:class="home ? 'max-w-6xl' : 'max-w-2xl'"
		>
			<div class="border-r border-rule"></div>
			<div class="md:border-r md:border-rule"></div>
			<div class="hidden border-r border-rule md:block"></div>
			<div class="hidden md:block"></div>
		</div>
	</div>
	<div
		aria-hidden="true"
		class="grain pointer-events-none fixed inset-0 z-[80]"
	></div>

	<div
		v-if="loaderVisible"
		data-editorial-loader
		:data-leaving="leaving ? '' : undefined"
		class="editorial-loader fixed inset-0 z-[100] flex-col justify-between bg-ink px-6 py-6 text-paper md:px-10 md:py-10 dark:bg-surface dark:text-ink"
		role="progressbar"
		:aria-label="loading"
		aria-valuemin="0"
		aria-valuemax="100"
		:aria-valuenow="number"
	>
		<div class="flex flex-wrap items-baseline justify-between gap-x-6 text-sm">
			<span class="font-medium tracking-tight">{{
				m.site_title({}, { locale })
			}}</span>
			<span>{{ loading }}</span>
		</div>
		<div aria-hidden="true">
			<div
				data-editorial-count
				class="font-display text-[clamp(6rem,26vw,20rem)] leading-[0.8] tracking-tight tabular-nums"
			>
				{{ String(number).padStart(3, "0") }}
			</div>
			<div class="mt-8 h-px w-full bg-paper/20 dark:bg-ink/20">
				<div
					data-editorial-progress
					class="h-full origin-left bg-paper dark:bg-ink"
					:style="{ scale: `${progress} 1` }"
				></div>
			</div>
		</div>
	</div>

	<div
		ref="cursor"
		data-editorial-cursor
		aria-hidden="true"
		class="editorial-cursor pointer-events-none fixed top-0 left-0 z-[90]"
	>
		<div
			class="editorial-ring flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-ink/40 text-center text-xs tracking-wide"
		>
			<span ref="cursorLabel"></span>
		</div>
	</div>
</template>

<style>
.editorial-loader,
.editorial-cursor {
	display: none;
}

@media (prefers-reduced-motion: no-preference) {
	html[data-editorial-loading] {
		overflow: hidden;
	}

	html[data-editorial-loading] .editorial-loader,
	.editorial-loader[data-leaving] {
		display: flex;
		transition: transform 600ms cubic-bezier(0.76, 0, 0.24, 1);
	}

	.editorial-loader[data-leaving] {
		transform: translateY(-100%);
	}
}

@media (hover: hover) and (pointer: fine) and (
		prefers-reduced-motion: no-preference
	) {
	.editorial-cursor[data-visible] {
		display: block;
	}

	/* Derive native-cursor hiding from the visible ring, so removing it restores the default. */
	html:not([data-editorial-loading]) body:has(.editorial-cursor[data-visible]),
	html:not([data-editorial-loading])
		body:has(.editorial-cursor[data-visible])
		*:not(
			:is(
				iframe,
				input,
				textarea,
				select,
				[contenteditable]:not([contenteditable="false"]),
				[contenteditable]:not([contenteditable="false"]) *
			)
		) {
		cursor: none;
	}

	.editorial-ring {
		width: 1.25rem;
		height: 1.25rem;
		transition:
			width 300ms ease-out,
			height 300ms ease-out,
			background-color 300ms ease-out;
	}

	.editorial-cursor[data-labelled] .editorial-ring {
		width: 6rem;
		height: 6rem;
		padding: 0.5rem;
		color: var(--editorial-paper);
		background: var(--editorial-ink);
	}
}
</style>
