"use client";

import { SunMoon } from "lucide-react";
import { HEADER_LINK } from "./header-link";

export function ThemeToggle({ label }: { label: string }) {
  function toggle() {
    const root = document.documentElement;
    const isDark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = isDark ? "light" : "dark";
    try {
      localStorage.setItem("theme", root.dataset.theme);
    } catch {}
  }
  return (
    <button type="button" onClick={toggle} className={HEADER_LINK}>
      <SunMoon className="max-sm:size-5" />
      <span className="max-sm:sr-only">{label}</span>
    </button>
  );
}
