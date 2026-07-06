"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const THEME_KEY = "daily-games:theme";

/**
 * Light/dark switch. The initial `.dark` class is applied pre-paint by an
 * inline script in layout.tsx; this component just reflects and toggles it.
 */
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    setMounted(true);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem(THEME_KEY, next ? "dark" : "light");
  };

  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      title="Toggle theme"
      className="rounded-full p-2 text-muted transition-colors hover:bg-foreground/10 hover:text-foreground"
    >
      {/* Render a fixed icon until mounted so SSR and client HTML match. */}
      {mounted && dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
