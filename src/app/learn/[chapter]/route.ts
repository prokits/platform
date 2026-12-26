import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { courseHref, courseOfChapter } from "@/lib/course";

/**
 * A chapter has no page of its own: its course's page lists every chapter. Someone who cuts a lesson's address back
 * to its chapter is sent to that chapter there, and a chapter that does not exist leads to the list of courses
 * (a route handler's own 404 would be a blank page).
 */
export async function GET(_request: NextRequest, context: RouteContext<"/learn/[chapter]">) {
  const { chapter } = await context.params;
  const course = courseOfChapter(chapter);
  redirect(course ? courseHref(course.slug, chapter) : "/#courses");
}
