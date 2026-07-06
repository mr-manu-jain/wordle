"use client";

import { useState } from "react";
import { BarChart3, Globe, LayoutGrid, LogOut } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import StatsModal from "./StatsModal";

export type GameTab = "wordle" | "worldle";

interface HeaderProps {
  activeTab: GameTab;
  onTabChange: (tab: GameTab) => void;
  username: string;
  onLogout: () => void;
}

const TABS: { id: GameTab; label: string; icon: typeof Globe }[] = [
  { id: "wordle", label: "Wordle", icon: LayoutGrid },
  { id: "worldle", label: "Worldle", icon: Globe },
];

export default function Header({
  activeTab,
  onTabChange,
  username,
  onLogout,
}: HeaderProps) {
  const [statsOpen, setStatsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-background/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-2 px-4 py-3">
        {/* Tab switcher */}
        <nav
          className="flex rounded-full border border-line p-1"
          aria-label="Games"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = id === activeTab;
            return (
              <button
                key={id}
                onClick={() => onTabChange(id)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-foreground text-background"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <Icon size={15} strokeWidth={2.5} />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-0.5">
          <span
            className="mr-1 hidden max-w-24 truncate text-xs font-semibold text-muted sm:inline"
            title={username}
          >
            {username}
          </span>
          <button
            onClick={() => setStatsOpen(true)}
            aria-label="Statistics"
            title="Statistics"
            className="rounded-full p-2 text-muted transition-colors hover:bg-foreground/10 hover:text-foreground"
          >
            <BarChart3 size={19} />
          </button>
          <ThemeToggle />
          <button
            onClick={onLogout}
            aria-label="Sign out"
            title={`Sign out (${username})`}
            className="rounded-full p-2 text-muted transition-colors hover:bg-foreground/10 hover:text-foreground"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>

      {statsOpen && (
        <StatsModal game={activeTab} onClose={() => setStatsOpen(false)} />
      )}
    </header>
  );
}
