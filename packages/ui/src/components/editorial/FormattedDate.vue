<script setup lang="ts">
import { baseLocale } from "@fiori/i18n/runtime";

withDefaults(defineProps<{ date: Date; locale?: string }>(), {
	locale: baseLocale,
});

const formatOptions: Intl.DateTimeFormatOptions = {
	year: "numeric",
	month: "short",
	day: "numeric",
};
</script>

<template>
	<time :datetime="date.toISOString()">{{
		date.toLocaleDateString(locale, formatOptions)
	}}</time>
</template>
