import React, { useState } from "react";
import { ArrowLeft, Home, Search, BookOpen, Sparkles, HelpCircle } from "lucide-react";

interface Error404ViewProps {
  onNavigate: (page: string, params?: Record<string, any>) => void;
  searchedTerm?: string;
}

export default function Error404View({ onNavigate, searchedTerm = "" }: Error404ViewProps) {
  const [searchQuery, setSearchQuery] = useState(searchedTerm);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      onNavigate("home");
      return;
    }
    if (
      ["levra", "clean", "kitchen", "cookware", "home", "household", "essential"].some((k) =>
        q.includes(k)
      )
    ) {
      onNavigate("levra", { search: searchQuery.trim() });
    } else if (["order", "track"].some((k) => q.includes(k))) {
      onNavigate("orders");
    } else if (["contact", "help", "support"].some((k) => q.includes(k))) {
      onNavigate("contact");
    } else if (["about", "company"].some((k) => q.includes(k))) {
      onNavigate("about");
    } else {
      onNavigate("stationery", { search: searchQuery.trim() });
    }
  };

  return (
    <div
      className="flex min-h-[75vh] flex-col items-center justify-center bg-canvas px-4 py-14 text-ink"
      id="error-404-view"
    >
      <div className="w-full max-w-2xl space-y-8 text-center">
        <div className="space-y-3">
          <span className="font-display text-7xl font-extrabold tracking-tight text-primary sm:text-9xl tabular-nums">
            404
          </span>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            Page not found
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-muted">
            The page you&apos;re looking for on Januzen LLP may have moved or is no longer
            available. Try searching below or jump to a section.
          </p>
        </div>

        {/* Search */}
        <form onSubmit={handleSearch} className="mx-auto max-w-md">
          <div className="flex items-center overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
            <Search className="ml-2.5 h-4 w-4 shrink-0 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notebooks, pens, home cleaners..."
              className="w-full bg-transparent px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              Search
            </button>
          </div>
        </form>

        {/* Quick Links */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Home", icon: Home, page: "home" },
            { label: "JA Stationery", icon: BookOpen, page: "stationery" },
            { label: "Levra Essentials", icon: Sparkles, page: "levra" },
            { label: "Contact Support", icon: HelpCircle, page: "contact" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => onNavigate(item.page)}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-surface p-4 text-center transition-all hover:-translate-y-0.5 hover:border-primary/40"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="font-display text-xs font-semibold text-ink">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
}
