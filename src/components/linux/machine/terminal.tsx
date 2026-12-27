"use client";

import { SquareTerminal } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { TerminalHandle } from "./terminal-view";

const Inline = dynamic(() => import("./inline-terminal").then((m) => m.InlineTerminal), { ssr: false, loading: () => <div className="h-[24rem] rounded-xl bg-panel" /> });

/**
 * The machine inside the text, for articles: a button until it is wanted. Lessons use <Lesson machine>, which keeps
 * the terminal beside every step.
 */
export function Terminal() {
  const [open, setOpen] = useState(false);
  const handle = useRef<TerminalHandle | null>(null);
  if (open) return <Inline handle={handle} />;
  return (
    <div className="not-prose flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button variant="ink" onClick={() => setOpen(true)}>
        <SquareTerminal className="size-5" /> Open a terminal
      </Button>
      <p className="text-sm text-ink-3">Starts a real Debian machine in this page. About 25 MB the first time.</p>
    </div>
  );
}
