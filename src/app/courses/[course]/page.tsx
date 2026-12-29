import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CourseMap } from "@/components/site/course-map";
import { SiteShell } from "@/components/site/shell";
import { courses, findCourse } from "@/lib/course";
import { publishedLessonIds } from "@/lib/course/server";

/** Every course is known when the site is built, so its page is made then. */
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return courses.map((course) => ({ course: course.slug }));
}

type Params = PageProps<"/courses/[course]">["params"];

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const course = findCourse((await params).course);
  return course ? { title: course.title, description: course.summary } : {};
}

/** The course is looked up inside the boundary, so that one prefetched shell serves the link to every course. */
export default function CoursePage({ params }: { params: Params }) {
  return (
    <SiteShell>
      <Suspense fallback={<CourseSkeleton />}>
        <CourseBody params={params} />
      </Suspense>
    </SiteShell>
  );
}

async function CourseBody({ params }: { params: Params }) {
  const course = findCourse((await params).course);
  if (!course) notFound();
  return <CourseMap course={course.slug} published={publishedLessonIds(course.slug)} />;
}

/** The top of a course page, empty, for the instant before the course arrives. */
function CourseSkeleton() {
  return (
    <div className="mx-auto min-h-dvh max-w-[1000px] px-4 pb-8 pt-10 sm:px-6 sm:pt-14" aria-busy="true">
      <div className="h-11 w-3/4 rounded-lg bg-sunken sm:h-[3.75rem]" />
      <div className="mt-5 h-5 w-full max-w-2xl rounded-full bg-sunken" />
      <div className="mt-2.5 h-5 w-2/3 max-w-md rounded-full bg-sunken" />
      <div className="mt-9 h-48 rounded-2xl bg-sunken" />
    </div>
  );
}
