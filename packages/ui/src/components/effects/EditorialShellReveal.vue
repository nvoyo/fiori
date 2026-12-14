<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";

let cleanup: (() => void) | undefined;

onMounted(() => {
	if (typeof IntersectionObserver === "undefined") return;

	const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
	const listeners = new AbortController();
	const { signal } = listeners;
	const active = new Map<Element, () => void>();
	let observer: IntersectionObserver | undefined;
	let pageReady = false;

	function stop() {
		observer?.disconnect();
		observer = undefined;
		for (const clear of active.values()) clear();
	}

	function syncMotion() {
		stop();
		if (!pageReady || !motion.matches || signal.aborted) return;
		const main = document.getElementById("main");
		if (!main) return;

		observer = new IntersectionObserver(
			(entries, current) => {
				if (current !== observer) return;
				for (const { target, isIntersecting } of entries) {
					if (!isIntersecting) continue;
					current.unobserve(target);
					if (target.matches(":focus-within")) continue;

					const clear = () => {
						target.removeAttribute("data-editorial-revealing");
						target.removeEventListener("animationend", onAnimationDone);
						target.removeEventListener("animationcancel", onAnimationDone);
						target.removeEventListener("focusin", clear);
						active.delete(target);
					};
					const onAnimationDone = (event: Event) => {
						if (
							event.target === target &&
							(event as AnimationEvent).animationName === "editorial-reveal"
						) {
							clear();
						}
					};
					active.set(target, clear);
					target.addEventListener("animationend", onAnimationDone);
					target.addEventListener("animationcancel", onAnimationDone);
					target.addEventListener("focusin", clear);
					target.setAttribute("data-editorial-revealing", "");
				}
			},
			{ rootMargin: "0px 0px 24px", threshold: 0 },
		);

		for (const element of main.querySelectorAll("[data-editorial-reveal]")) {
			// In-view and scroll-restored content must not flash out after paint.
			if (element.getBoundingClientRect().top >= window.innerHeight)
				observer.observe(element);
		}
	}

	function start() {
		if (pageReady) return;
		pageReady = true;
		syncMotion();
	}

	cleanup = () => {
		listeners.abort();
		stop();
	};
	motion.addEventListener("change", syncMotion, { signal });
	document.addEventListener("astro:before-swap", cleanup, {
		once: true,
		signal,
	});
	// On a router swap the scroll position is restored before the incoming island mounts.
	// Hydration can also run after astro:page-load, so do not depend on seeing that event.
	if (document.readyState === "complete") start();
	else {
		document.addEventListener("astro:page-load", start, { once: true, signal });
		window.addEventListener("load", start, { once: true, signal });
	}
});

onBeforeUnmount(() => cleanup?.());
</script>

<template>
	<span hidden></span>
</template>

<style>
@media (prefers-reduced-motion: no-preference) {
	#main [data-editorial-revealing]:not(:focus-within) {
		animation: editorial-reveal 800ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
		animation-delay: clamp(0ms, var(--editorial-delay, 0ms), 360ms);
	}
}

@keyframes editorial-reveal {
	from {
		opacity: 0;
		transform: translateY(16px);
	}
	to {
		opacity: 1;
		transform: translateY(0);
	}
}
</style>
