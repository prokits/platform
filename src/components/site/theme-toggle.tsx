"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { IconButton } from "@/components/ui/button";
import { type Theme, chooseTheme, currentTheme, followSavedTheme, watchTheme } from "@/lib/theme";

/** Switches between the light and dark themes and remembers the choice in this browser. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore<Theme>(watchTheme, currentTheme, () => "light");
  // The icon is chosen by CSS, so it is right before this has loaded.
  return (
    <IconButton label={theme === "dark" ? "Switch to the light theme" : "Switch to the dark theme"} onClick={() => chooseTheme(currentTheme() === "dark" ? "light" : "dark")} className={className}>
      <Moon className="dark:hidden" strokeWidth={2.25} />
      <Sun className="hidden dark:block" strokeWidth={2.25} />
    </IconButton>
  );
}

/** Part of every page: keeps it in step with the saved theme. (React also clears the attribute once in development.) */
export function ThemeKeeper() {
  useLayoutEffect(followSavedTheme, []);
  return null;
}
