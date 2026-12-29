"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { IconButton } from "@/components/ui/button";

/** Copies the commands of a terminal session, and says so for a moment. */
export function CopyCommands({ text, many }: { text: string; many: boolean }) {
  const [said, setSaid] = useState<"copied" | "failed" | null>(null);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 1800);
    return () => clearTimeout(timer);
  }, [said]);

  const copy = () => navigator.clipboard.writeText(text).then(() => setSaid("copied"), () => setSaid("failed"));
  return (
    <div className="flex shrink-0 items-center py-2 pr-2 font-sans">
      <span role="status" className="text-sm font-semibold text-ink-3">
        {said === "copied" ? "Copied" : said === "failed" ? "The browser refused" : ""}
      </span>
      <IconButton label={many ? "Copy the commands" : "Copy the command"} onClick={() => void copy()} className="hover:bg-raised">
        {said === "copied" ? <Check className="text-green" strokeWidth={2.75} /> : <Copy strokeWidth={2.25} />}
      </IconButton>
    </div>
  );
}
