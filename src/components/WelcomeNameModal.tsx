"use client";

import React, { useState } from "react";
import { AppIcon } from "@/components/AppIcon";

interface WelcomeNameModalProps {
  deviceUserCode: string;
  initialName?: string;
  onContinue: (displayName: string) => Promise<void> | void;
}

export function WelcomeNameModal({
  deviceUserCode,
  initialName = "",
  onContinue,
}: WelcomeNameModalProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter a name so your squad recognizes you.");
      return;
    }
    setError(null);
    setIsSaving(true);
    await onContinue(trimmed);
    setIsSaving(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 max-w-[390px] mx-auto flex items-center justify-center px-page-margin"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-name-title"
    >
      <div
        className="absolute inset-0 bg-surface/85 backdrop-blur-xs"
        aria-hidden="true"
      />

      <section className="relative z-10 w-full rounded-xl bg-surface-container border border-secondary/50 p-5 flex flex-col gap-gutter-md shadow-xl">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <AppIcon name="mosque" className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1
              id="welcome-name-title"
              className="font-headline text-title-lg text-on-surface"
            >
              What should your squad call you?
            </h1>
            <p className="font-body text-body-sm text-on-surface-muted">
              Set your display name for polls, chat, and friend invites
            </p>
          </div>
        </div>

        {deviceUserCode && (
          <div className="rounded-md bg-surface-container-low border border-outline px-3 py-2 flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-on-surface-muted">
              Your Friend Code
            </span>
            <span className="font-mono text-label-md text-primary tracking-wider">
              {deviceUserCode}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-sm">
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your name"
            aria-label="What should your squad call you?"
            maxLength={32}
            className="w-full min-h-[46px] px-3.5 py-2.5 rounded-md bg-surface-container-low border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
          />

          {error && (
            <p className="font-body text-body-sm text-on-error-container">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSaving || !name.trim()}
            className="w-full min-h-[48px] px-4 py-3 rounded-md bg-secondary text-on-secondary font-label text-label-lg flex items-center justify-center gap-gutter-xs transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            <span>{isSaving ? "Saving..." : "Continue"}</span>
            <AppIcon name="chevron_right" className="w-4 h-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
