<script setup lang="ts">
import { siGithub, siMastodon, siX } from "simple-icons";
import { computed } from "vue";

/**
 * 品牌图标数据来自 npm 的 simple-icons（不是图标字体，也不是 CDN）。
 * 只取 path 数据，颜色交给 currentColor，跟随 text-* 与 dark: 变体。
 */
type IconName = "github" | "mastodon" | "x";

const ICONS = {
	github: siGithub,
	mastodon: siMastodon,
	x: siX,
} as const;

const props = withDefaults(
	defineProps<{
		name: IconName;
		/** 尺寸/颜色由调用方用工具类覆盖，默认 size-5 fill-current */
		class?: string;
	}>(),
	{ class: "" },
);

const icon = computed(() => ICONS[props.name]);
</script>

<template>
	<svg
		:viewBox="`0 0 24 24`"
		aria-hidden="true"
		focusable="false"
		:class="['shrink-0 fill-current', props.class || 'size-5']"
	>
		<path :d="icon.path" />
	</svg>
</template>
