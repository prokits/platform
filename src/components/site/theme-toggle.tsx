"use client";

import { Moon, Sun } from "lucide-react";
import { IconButton } from "@/components/ui/button";

/** Switches between the light and dark themes and remembers the choice in this browser. */
export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("setpoint:theme", next);
    } catch {
      // Storage blocked: the choice lasts for this page only.
    }
  };
  return (
    <IconButton label="Switch between light and dark" onClick={toggle}>
      <Moon className="dark:hidden" strokeWidth={2.25} />
      <Sun className="hidden dark:block" strokeWidth={2.25} />
    </IconButton>
  );
}
