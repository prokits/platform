import type { Metadata } from "next";
import { SiteShell } from "@/components/site/shell";
import { HardwareContent } from "./hardware-content";

export const metadata: Metadata = {
  title: "Connect a robot",
  description:
    "Run your course code on a real two-wheeled robot. What you need, firmware for Arduino, ESP32 and Raspberry Pi Pico, connecting from the browser, a test drive and troubleshooting.",
};

export default function HardwarePage() {
  return (
    <SiteShell>
      <HardwareContent />
    </SiteShell>
  );
}
