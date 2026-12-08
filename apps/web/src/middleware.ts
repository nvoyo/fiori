import { defineMiddleware } from "astro:middleware";
import { AsyncLocalStorage } from "node:async_hooks";
import {
	baseLocale,
	isLocale,
	type Locale,
	overwriteGetLocale,
} from "@fiori/i18n/runtime";

const store = new AsyncLocalStorage<Locale>();
overwriteGetLocale(() => store.getStore() ?? baseLocale);

export const onRequest = defineMiddleware((context, next) => {
	// currentLocale 是宽泛的 string | undefined，用 isLocale 收窄，不用断言
	const requested = context.currentLocale;
	const locale = isLocale(requested) ? requested : baseLocale;
	return store.run(locale, () => next());
});
