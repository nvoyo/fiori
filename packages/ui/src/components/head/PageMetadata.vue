<script setup lang="ts">
defineProps<{
	title: string;
	description: string;
	type: "website" | "article";
	noindex: boolean;
	canonicalUrl?: string;
	alternates: readonly { hreflang: string; href: string }[];
	ogImage: string;
	ogSiteName: string;
	ogLocale: string;
	ogLocaleAlternates: readonly string[];
}>();
</script>

<template>
	<link v-if="!noindex && canonicalUrl" rel="canonical" :href="canonicalUrl">
	<meta v-if="noindex" name="robots" content="noindex, follow">
	<template v-if="!noindex">
		<link
			v-for="{ hreflang, href } in alternates"
			:key="hreflang"
			rel="alternate"
			:hreflang="hreflang"
			:href="href"
		>
	</template>

	<title>{{ title }}</title>
	<meta name="description" :content="description">

	<meta property="og:type" :content="type">
	<meta
		v-if="!noindex && canonicalUrl"
		property="og:url"
		:content="canonicalUrl"
	>
	<meta property="og:title" :content="title">
	<meta property="og:description" :content="description">
	<meta property="og:image" :content="ogImage">
	<meta property="og:image:alt" :content="title">
	<meta property="og:site_name" :content="ogSiteName">
	<meta property="og:locale" :content="ogLocale">
	<meta
		v-for="(locale, index) in ogLocaleAlternates"
		:key="index"
		property="og:locale:alternate"
		:content="locale"
	>

	<meta name="twitter:card" content="summary_large_image">
	<meta name="twitter:title" :content="title">
	<meta name="twitter:description" :content="description">
	<meta name="twitter:image" :content="ogImage">
</template>
