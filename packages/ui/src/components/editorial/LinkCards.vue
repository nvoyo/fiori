<script setup lang="ts">
import { baseLocale, type Locale } from "@fiori/i18n/runtime";
import { computed } from "vue";

interface LinkCard {
	name: string;
	url: string;
	description?: string;
	avatar?: string;
	translations?: Partial<
		Record<Locale, { name?: string; description?: string }>
	>;
}

const { cards, lang } = defineProps<{
	cards: readonly LinkCard[];
	title: string;
	lang: Locale;
}>();

const initials = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const localizedCards = computed(() =>
	cards.map(({ name, url, description, avatar, translations }) => {
		const translated = lang === baseLocale ? undefined : translations?.[lang];
		return {
			url,
			avatar,
			name: translated?.name ?? name,
			nameLang: translated?.name === undefined ? baseLocale : lang,
			description: translated?.description ?? description,
			descriptionLang:
				translated?.description === undefined ? baseLocale : lang,
		};
	}),
);
</script>

<template>
	<section class="mt-12" :lang="lang" aria-labelledby="page-links-title">
		<h2 id="page-links-title" class="mb-4 font-display text-3xl">
			{{ title }}
		</h2>
		<ul class="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
			<li
				v-for="({ name, nameLang, url, description, descriptionLang, avatar }, index) in localizedCards"
				:key="`${url}:${index}`"
				class="min-w-0"
			>
				<a
					:href="url"
					class="group flex h-full items-start gap-3 border border-rule bg-surface p-4 text-ink no-underline transition-colors hover:border-ink/40 focus-visible:border-ink/40"
				>
					<img
						v-if="avatar"
						:src="avatar"
						alt=""
						width="40"
						height="40"
						loading="lazy"
						decoding="async"
						referrerpolicy="no-referrer"
						class="size-10 shrink-0 rounded-full bg-paper object-cover"
					>
					<span
						v-else
						aria-hidden="true"
						class="grid size-10 shrink-0 place-items-center rounded-full bg-paper font-medium"
					>
						{{ initials.segment(name).containing(0)?.segment }}
					</span>
					<span class="min-w-0 wrap-anywhere">
						<span
							:lang="nameLang"
							class="block font-medium group-hover:underline group-focus-visible:underline"
						>
							{{ name }}
						</span>
						<span
							v-if="description"
							:lang="descriptionLang"
							class="mt-1 block text-sm text-ink/75"
						>
							{{ description }}
						</span>
					</span>
				</a>
			</li>
		</ul>
	</section>
</template>
