<script setup lang="ts">
import { TresCanvas } from "@tresjs/core";
import { PerspectiveCamera } from "three";
import { onErrorCaptured, ref } from "vue";
import HeroParticles from "./HeroParticles.vue";

// [DOC] https://docs.tresjs.org/api/components/tres-canvas
// [TYPES] @tresjs/core@5.12.0/dist/index-Db13D0ot.d.ts
const camera = new PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(0, 0, 7);
const unavailable = ref(false);
const dpr = Math.min(window.devicePixelRatio, 2);

// [DOC] https://vuejs.org/api/composition-api-lifecycle.html#onerrorcaptured
onErrorCaptured(() => {
	unavailable.value = true;
	return false;
});
</script>

<template>
	<div
		class="pointer-events-none absolute inset-0"
		aria-hidden="true"
		data-particle-scene
	>
		<TresCanvas
			v-if="!unavailable"
			:camera="camera"
			:dpr="dpr"
			:alpha="true"
			:clear-alpha="0"
			:antialias="false"
			:disable-pointer-events="true"
		>
			<HeroParticles />
		</TresCanvas>
	</div>
</template>
