"use client";

import { Check, Copy, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useDevice } from "@/lib/hardware/react";
import type { HardwareSupport } from "@/lib/hardware/support";

type Advice = { title: string; body: string; canCopy: boolean };

/** What to say, and what to do instead, for the browser the learner is actually in. */
export function adviceFor(support: HardwareSupport): Advice | null {
  if (support.serial) return null;
  if (!support.secure) {
    return {
      title: "This page is not on a secure address",
      body: "Browsers only let a page reach USB and Bluetooth devices over https, or on localhost. Open the course at its https address and connect from there.",
      canCopy: false,
    };
  }
  if (support.mobile) {
    if (support.bluetooth) {
      return {
        title: "A phone cannot use the USB cable",
        body: "Bluetooth works here: put the ESP32 firmware on your robot and choose Bluetooth when you connect. For a robot on a USB cable, open this page in Chrome or Edge on a computer.",
        canCopy: true,
      };
    }
    return {
      title: "This phone or tablet cannot connect to a robot",
      body:
        support.browser === "safari"
          ? "Every browser on an iPhone or iPad is Safari underneath, and Safari cannot reach USB or Bluetooth devices from a web page. Open this page in Chrome or Edge on a Mac, Windows, Linux or ChromeOS computer."
          : "This browser cannot reach USB or Bluetooth devices from a web page. Open this page in Chrome or Edge on a computer.",
      canCopy: true,
    };
  }
  const name = support.browser === "safari" ? "Safari" : support.browser === "firefox" ? "Firefox" : "This browser";
  return {
    title: `${name} cannot talk to a robot over USB`,
    body: `${name} does not have Web Serial, the browser feature that reaches a USB cable. Open this page in Chrome or Edge on this computer. Both are free, and there is nothing else to install: no drivers, no app.`,
    canCopy: true,
  };
}

export type UnsupportedNoticeProps = {
  /** Offer the virtual rover as something to do right now. Default true. */
  offerVirtual?: boolean;
  className?: string;
};

/**
 * Shown only in browsers that cannot reach a USB robot (Safari, Firefox, every browser on iOS, any
 * page on plain http). Says exactly what to use instead. Renders nothing where USB works, and nothing
 * until the browser has been looked at, so it never flashes at people it does not apply to.
 */
export function UnsupportedNotice({ offerVirtual = true, className }: UnsupportedNoticeProps) {
  const dev = useDevice();
  const [copied, setCopied] = useState(false);
  const advice = dev.support ? adviceFor(dev.support) : null;
  if (!advice) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard access was refused. The address bar still works.
    }
  };

  return (
    <aside className={cn("rounded-lg bg-orange-soft px-5 py-4", className)}>
      <p className="flex items-center gap-2 font-bold text-orange">
        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-orange text-bg" aria-hidden>
          <TriangleAlert className="size-3.5" strokeWidth={2.5} />
        </span>
        {advice.title}
      </p>
      <p className="mt-1.5 max-w-[68ch] text-[1.0625rem] leading-relaxed text-ink text-pretty">{advice.body}</p>
      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        {advice.canCopy && (
          <Button variant="secondary" size="sm" onClick={() => void copy()}>
            {copied ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : <Copy className="size-4" strokeWidth={2.25} aria-hidden />}
            <span aria-live="polite">{copied ? "Address copied" : "Copy this page’s address"}</span>
          </Button>
        )}
        {offerVirtual && !dev.isConnected && dev.state !== "connecting" && (
          <Button variant="secondary" size="sm" onClick={() => void dev.connect({ kind: "virtual" })}>
            Try the virtual rover here
          </Button>
        )}
      </div>
    </aside>
  );
}
