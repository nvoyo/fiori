<script setup lang="ts">
interface LinkCard {
	name: string;
	url: string;
	description?: string;
	avatar?: string;
}

const { lang } = defineProps<{
	cards: readonly LinkCard[];
	title: string;
	lang: string;
}>();

const initials = new Intl.Segmenter(lang, { granularity: "grapheme" });
</script>

<template>
	<section class="mt-12" :lang="lang" aria-labelledby="page-links-title">
		<h2 id="page-links-title" class="mb-4 font-display text-3xl">
			{{ title }}
		</h2>
		<ul class="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
			<li
				v-for="({ name, url, description, avatar }, index) in cards"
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
							class="block font-medium group-hover:underline group-focus-visible:underline"
						>
							{{ name }}
						</span>
						<span v-if="description" class="mt-1 block text-sm text-ink/75">
							{{ description }}
						</span>
					</span>
				</a>
			</li>
		</ul>
	</section>
</template>
