declare module "*.astro" {
	const Component: (props: Record<string>) => unknown;
	export default Component;
}
declare module "*.vue" {
	const Component: (props: Record<string>) => unknown;
	export default Component;
}
