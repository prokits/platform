"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClass } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-start justify-center px-4 py-16 sm:px-6">
      <h1 className="display text-[2.5rem] sm:text-[3.25rem]">This page stopped working</h1>
      <p className="mt-4 max-w-[52ch] text-lg text-ink-2 text-pretty">
        Something went wrong while showing it. Your progress is saved. Try again, or go back to the course.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button variant="primary" size="lg" onClick={() => retry()}>
          Try again
        </Button>
        <Link href="/#courses" className={buttonClass("secondary", "lg")}>
          Go to the course
        </Link>
      </div>
    </main>
  );
}
