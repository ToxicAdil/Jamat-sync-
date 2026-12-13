"use client";

import React from "react";
import { AppIcon, type IconName } from "@/components/AppIcon";
import type { NavTab } from "@/lib/types";

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: IconName }> = [
  { id: "today", label: "Today", icon: "today" },
  { id: "masjids", label: "Masjids", icon: "mosque" },
  { id: "learn", label: "Learn", icon: "menu_book" },
  { id: "hadith", label: "Hadith", icon: "auto_stories" },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 inset-x-0 z-30 max-w-[390px] mx-auto bg-surface-container-low/95 backdrop-blur-sm border-t border-outline px-2 py-1.5"
    >
      <ul className="grid grid-cols-4 items-center">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  active
                    ? "text-primary"
                    : "text-on-surface-muted hover:text-on-surface"
                }`}
              >
                <AppIcon name={item.icon} className="w-5 h-5" />
                <span className="font-label text-label-sm">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
