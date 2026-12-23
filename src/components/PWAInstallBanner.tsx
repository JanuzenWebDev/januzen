import React, { useState, useEffect } from "react";
import { Download, X, ArrowRight } from "lucide-react";
import { JanuzenLogo } from "./Logos";
import { safeLocalStorage as localStorage } from "../utils/storage";

interface PWAInstallBannerProps {
  isInstallable: boolean;
  isInstalled: boolean;
  onInstall: () => void;
}

export function PWAInstallBanner({
  isInstalled,
  onInstall,
}: PWAInstallBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isDismissed = localStorage.getItem("januzen_pwa_banner_dismissed") === "true";
    if (!isDismissed && !isInstalled) {
      const timer = setTimeout(() => {
        setDismissed(false);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [isInstalled]);

  if (dismissed || isInstalled) {
    return null;
  }

  const handleDismiss = () => {
    localStorage.setItem("januzen_pwa_banner_dismissed", "true");
    setDismissed(true);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 w-full max-w-sm px-4 sm:px-0 animate-fade-in-up">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-xl sm:p-5">
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute right-3 top-3 cursor-pointer rounded-full p-1.5 text-muted transition-colors hover:bg-surface-muted hover:text-ink"
          aria-label="Dismiss install banner"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <div className="mt-0.5 shrink-0 rounded-xl border border-line bg-canvas p-2">
            <JanuzenLogo size={30} />
          </div>
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Install App
            </span>
            <h4 className="font-display text-sm font-bold leading-snug text-ink">
              Add Januzen Enterprises LLP to Home Screen
            </h4>
            <p className="text-xs leading-snug text-muted">
              Fast access to JA Stationery and Levra Essentials right from your device.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onInstall();
              handleDismiss();
            }}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Download className="h-3.5 w-3.5" />
            Install
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="cursor-pointer rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-xs font-semibold text-muted transition-colors hover:text-ink"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
}
