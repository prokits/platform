import type { Metadata } from "next";
import { CourseMap } from "@/components/site/course-map";
import { SiteShell } from "@/components/site/shell";
import { course } from "@/lib/course";
import { publishedLessonIds } from "@/lib/course/server";

export const metadata: Metadata = { title: "Course", description: course.summary };

export default function LearnPage() {
  return (
    <SiteShell>
      <CourseMap published={publishedLessonIds()} />
    </SiteShell>
  );
}
