/** 未标记的开头是默认正文；显式的默认语言分段优先。重复的分段按顺序拼接。 */
export function splitBodyByLocale(
	body: string,
	defaultLocale: string,
): Map<string, string> {
	const sections = new Map<string, string>();
	let locale: string | undefined;
	let preamble = "";
	let start = 0;
	function append(text: string) {
		if (locale === undefined) preamble = text;
		else sections.set(locale, (sections.get(locale) ?? "") + text);
	}
	for (const match of body.matchAll(/<!--\s*locale:([\w-]+)\s*-->/g)) {
		append(body.slice(start, match.index));
		locale = match[1];
		start = match.index + match[0].length;
	}
	append(body.slice(start));
	if (!sections.has(defaultLocale)) sections.set(defaultLocale, preamble);
	return sections;
}
