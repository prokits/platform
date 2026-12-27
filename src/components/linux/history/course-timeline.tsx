import { findLesson } from "@/lib/course";
import { lessonIsPublished } from "@/lib/course/server";
import { events } from "./events";
import { type TimelineCard, TimelineView } from "./timeline-view";

const MONTHS = "January February March April May June July August September October November December".split(" ");

/** "1991-08-25" as a number of years, so that dates can be placed on a line. A month with no day counts as its middle. */
const yearsOf = (date: string) => {
  const [year, month, day = 15] = date.split("-").map(Number);
  return year + (month - 1 + (day - 1) / 31) / 12;
};

const written = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return `${day ? `${day} ` : ""}${MONTHS[month - 1]} ${year}`;
};

/**
 * Dated events on a line drawn to scale, each with a card. `item` keeps the events one article tells, `from` and `to`
 * keep those between two dates ("1991-07", "1994-04"). With none of them it is the whole course's history.
 */
export function CourseTimeline({ title, item, from = "0000", to = "9999" }: { title: string; item?: string; from?: string; to?: string }) {
  const shown = events.filter((event) => (!item || event.item === item) && event.date >= from && event.date <= to);
  if (shown.length < 2) throw new Error(`<CourseTimeline title="${title}"> has fewer than two events to show. They are in src/components/linux/history/events.ts`);
  const first = yearsOf(shown[0].date);
  const span = yearsOf(shown.at(-1)!.date) - first;
  // The line starts and ends half a card in, so that the first and the last date stand beside their cards.
  const margin = 0.5 / shown.length;
  const place = (years: number) => margin + ((years - first) / span) * (1 - 2 * margin);

  const cards: TimelineCard[] = shown.map(({ date, kind, title, text, item, section }) => {
    const [chapter, lesson] = item.split("/");
    const href = lessonIsPublished(chapter, lesson) ? `${findLesson(chapter, lesson)!.href}#${section}` : undefined;
    return { date, written: written(date), kind, title, text, href, at: place(yearsOf(date)) };
  });
  const every = [1, 2, 5, 10, 20].find((step) => span / step <= 8) ?? 50;
  const years = [];
  for (let year = Math.ceil(first / every) * every; year <= first + span; year += every) years.push({ year, at: place(year) });
  return <TimelineView title={title} cards={cards} years={years} />;
}
