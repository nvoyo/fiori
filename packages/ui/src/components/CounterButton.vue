<script setup lang="ts">
import { ref } from "vue";

const props = defineProps<{ label: string }>();
const n = ref(0);
</script>

<template>
	<button
		type="button"
		class="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500"
		@click="n++"
	>
		{{ props.label }}: {{ n }}
	</button>
</template>
