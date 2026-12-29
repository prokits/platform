import { X } from "lucide-react";
import Link from "next/link";

/**
 * What a lesson route shows for the instant between the click and the lesson arriving:
 * the same top bar, empty. It is shared by every lesson link, so navigation never waits on the network.
 */
export function LessonSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true">
      <div className="sticky top-0 z-30 bg-bg">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-3 px-3 sm:gap-5 sm:px-5">
          <Link
            href="/#courses"
            aria-label="Close lesson and return to the courses"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-ink-2"
          >
            <X className="size-[1.375rem]" strokeWidth={2.25} />
          </Link>
          <div className="h-3 min-w-0 flex-1 rounded-full bg-line" />
          <div className="w-14 shrink-0" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[720px] flex-1 px-5 pt-10 sm:px-6 sm:pt-14">
        <div className="h-4 w-44 rounded-full bg-sunken" />
        <div className="mt-4 h-12 w-3/4 rounded-lg bg-sunken" />
        <div className="mt-6 h-5 w-full max-w-[52ch] rounded-full bg-sunken" />
        <div className="mt-2.5 h-5 w-2/3 rounded-full bg-sunken" />
      </div>
    </div>
  );
}
