/**
 * 模块声明的收窄版。
 *
 * 原来这里是 `(props: Record<string>) => unknown`：
 *   - `Record` 只给了一个类型参数，本身就是错的（被 skipLibCheck 掩盖了）；
 *   - 就算写对，`unknown` 返回值也让所有组件调用点失去类型信息。
 *
 * 现在用 astro / vue 自己的真实类型：
 *   - `.astro` → `AstroComponentFactory`（和 astro 运行时一致）
 *   - `.vue`   → `DefineComponent`（和 @astrojs/vue 一致）
 */
declare module "*.astro" {
	import type { AstroComponentFactory } from "astro/runtime/server";

	const Component: AstroComponentFactory;
	export default Component;
}

declare module "*.vue" {
	import type { DefineComponent } from "vue";

	const Component: DefineComponent<
		Record<string, unknown>,
		Record<string, unknown>,
		unknown
	>;
	export default Component;
}
