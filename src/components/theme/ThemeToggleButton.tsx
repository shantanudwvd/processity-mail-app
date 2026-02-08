"use client";

import { IconMoon, IconSun } from "@/components/ui/Icons";

const STORAGE_KEY = "processity-theme";

function toggleTheme() {
  const root = document.documentElement;
  const isDark = root.classList.contains("dark");
  root.classList.toggle("dark", !isDark);
  try {
    localStorage.setItem(STORAGE_KEY, !isDark ? "dark" : "light");
  } catch {
    // ignore write failures (private mode, etc.)
  }
}

export function ThemeToggleButton(props: { className?: string }) {
  return (
    <button
      type="button"
      className={[
        "inline-flex items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-2 text-zinc-700 shadow-sm hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-900",
        props.className ?? "",
      ].join(" ")}
      onClick={toggleTheme}
      aria-label="Toggle theme"
      title="Toggle theme"
    >
      <span className="dark:hidden">
        <IconMoon className="h-4 w-4" />
      </span>
      <span className="hidden dark:inline">
        <IconSun className="h-4 w-4" />
      </span>
    </button>
  );
}

