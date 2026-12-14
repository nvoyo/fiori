<script setup lang="ts">
defineProps<{
	no: string;
	title: string;
	sub?: string;
	lang?: string;
}>();
</script>

<template>
	<header class="mb-16 md:mb-24">
		<div
			class="mb-8 flex items-center gap-3 text-sm text-muted"
			aria-hidden="true"
		>
			<span>{{ no }}</span>
			<span class="flex-1 border-t border-rule"></span>
		</div>
		<h1
			class="display font-display text-6xl font-normal text-balance text-ink md:text-8xl"
			:lang="lang"
		>
			{{ title }}
		</h1>
		<p v-if="sub" class="mt-6 max-w-md leading-relaxed text-muted" :lang="lang">
			{{ sub }}
		</p>
		<slot />
	</header>
</template>
