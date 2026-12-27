import Link from "next/link";
import { findLesson } from "@/lib/course";
import { lessonIsPublished } from "@/lib/course/server";

/**
 * Points at another item of the course by its folder: <See item="filesystem/devices-proc-sys" /> reads "lesson 3.4". The
 * number comes from the outline, and it is a link once that item is out. `start` is for the start of a sentence.
 */
export function See({ item, start = false }: { item: string; start?: boolean }) {
  const [chapter, lesson] = item.split("/");
  const ref = findLesson(chapter, lesson);
  if (!ref) throw new Error(`<See> points at "${item}", which is in no course outline`);
  const kind = ref.lesson.kind === "article" ? "article" : "lesson";
  // The space does not break, so the number never starts a line by itself.
  const words = `${start ? kind[0].toUpperCase() + kind.slice(1) : kind}\u00a0${ref.chapterNumber}.${ref.lessonNumber}`;
  if (!lessonIsPublished(chapter, lesson)) return <span title={ref.lesson.title}>{words}</span>;
  return (
    <Link href={ref.href} title={ref.lesson.title}>
      {words}
    </Link>
  );
}
