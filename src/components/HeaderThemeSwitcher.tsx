"use client";

import React from "react";
import type { ThemeId } from "@/lib/types";

interface ThemeOption {
  id: ThemeId;
  label: string;
  bgSwatch: string;
  accentSwatch: string;
}

const THEMES: ThemeOption[] = [
  { id: "emerald", label: "Midnight Emerald", bgSwatch: "#091512", accentSwatch: "#10B981" },
  { id: "parchment", label: "Warm Parchment", bgSwatch: "#FAF7F2", accentSwatch: "#D97706" },
  { id: "madinah", label: "Madinah Night", bgSwatch: "#07111E", accentSwatch: "#14B8A6" },
  { id: "kiswah", label: "Kiswah Noir", bgSwatch: "#09090B", accentSwatch: "#EAB308" },
];

interface HeaderThemeSwitcherProps {
  theme: ThemeId;
  onSelectTheme: (next: ThemeId) => void;
}

export function HeaderThemeSwitcher({
  theme,
  onSelectTheme,
}: HeaderThemeSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Theme palette"
      className="shrink-0 inline-flex items-center gap-1.5 min-h-[32px] px-2 py-1 rounded-full bg-surface-container border border-outline"
    >
      {THEMES.map((item) => {
        const isActive = theme === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={`Switch theme to ${item.label}`}
            aria-pressed={isActive}
            onClick={() => onSelectTheme(item.id)}
            style={{
              background: `linear-gradient(135deg, ${item.bgSwatch} 55%, ${item.accentSwatch} 55%)`,
            }}
            className={`w-4 h-4 rounded-full transition-transform duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              isActive
                ? "ring-2 ring-primary ring-offset-1 ring-offset-surface-container scale-110"
                : "opacity-80 hover:opacity-100 border border-outline-variant"
            }`}
          />
        );
      })}
    </div>
  );
}
