"use client";

import { SunMoon } from "lucide-react";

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
    <button type="button" onClick={toggle} className="inline-flex items-center gap-1.5 rounded-sm font-medium text-ink underline underline-offset-4">
      <SunMoon />
      {label}
    </button>
  );
}
