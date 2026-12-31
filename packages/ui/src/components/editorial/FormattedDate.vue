<script setup lang="ts">
import { baseLocale } from "@fiori/i18n/runtime";
import { formatCalendarDate } from "../../lib/date";

withDefaults(defineProps<{ date: Date; locale?: string }>(), {
	locale: baseLocale,
});
</script>

<template>
	<time :datetime="date.toISOString()">{{
		formatCalendarDate(date, locale)
	}}</time>
</template>
