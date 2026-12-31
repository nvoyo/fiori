import { z } from "astro/zod";

// Frontmatter dates are calendar dates, not timestamps in the author's time zone.
export const calendarDate = z.iso
	.date()
	.transform((date) => new Date(`${date}T00:00:00Z`));
