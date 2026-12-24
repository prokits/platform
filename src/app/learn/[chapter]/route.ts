import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { course } from "@/lib/course";

/**
 * A chapter has no page of its own: the course page lists every chapter. Someone who cuts a lesson's address back
 * to its chapter is sent to that chapter there, and a chapter that does not exist leads to the top of the course
 * (a route handler's own 404 would be a blank page).
 */
export async function GET(_request: NextRequest, context: RouteContext<"/learn/[chapter]">) {
  const { chapter } = await context.params;
  redirect(course.chapters.some((c) => c.slug === chapter) ? `/learn#${chapter}` : "/learn");
}
