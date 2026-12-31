import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { calendarDate } from "../src/lib/content/date.ts";

test("frontmatter accepts real ISO calendar dates only", () => {
	assert.equal(
		calendarDate.parse("2024-02-29").toISOString(),
		"2024-02-29T00:00:00.000Z",
	);
	for (const input of ["2026-02-29", "2026-02-30", "2026-13-01", "2026-2-01"]) {
		assert.equal(calendarDate.safeParse(input).success, false, input);
	}
});

test("formatted dates are identical across build host time zones", () => {
	const formatter = new URL(
		"../../../packages/ui/src/lib/date.ts",
		import.meta.url,
	);
	const printDate = `import { formatCalendarDate } from ${JSON.stringify(formatter.href)};
		process.stdout.write(formatCalendarDate(new Date("2026-12-12T00:00:00Z"), "en"));`;
	for (const TZ of ["UTC", "America/Los_Angeles", "Asia/Tokyo"]) {
		const result = execFileSync(
			process.execPath,
			["--input-type=module", "-e", printDate],
			{
				env: { ...process.env, TZ },
				encoding: "utf8",
			},
		);
		assert.equal(result, "Dec 12, 2026", TZ);
	}
});
