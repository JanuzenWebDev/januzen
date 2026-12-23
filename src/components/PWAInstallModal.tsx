import React from "react";
import {
  X,
  Download,
  Share,
  PlusSquare,
  MoreVertical,
  Smartphone,
  Monitor,
  CheckCircle,
  ArrowRight,
} from "lucide-react";
import { JanuzenLogo } from "./Logos";

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTryAutoInstall?: () => void;
  hasNativePrompt?: boolean;
  isIOS?: boolean;
}

export function PWAInstallModal({
  isOpen,
  onClose,
  onTryAutoInstall,
  hasNativePrompt,
  isIOS,
}: PWAInstallModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div
        className="relative w-full max-w-lg space-y-5 overflow-hidden rounded-2xl border border-line bg-surface p-6 text-ink shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 cursor-pointer rounded-full bg-surface-muted p-2 text-muted transition-colors hover:text-ink"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3.5 pr-8">
          <div className="shrink-0 rounded-xl border border-line bg-canvas p-2.5">
            <JanuzenLogo size={40} />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Web App
            </span>
            <h3 className="font-display text-xl font-bold text-ink">Install Januzen App</h3>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-muted">
          Add Januzen Enterprises LLP to your home screen for quick one-tap access to JA Stationery and Levra
          Essentials with order alerts and smooth offline browsing.
        </p>

        {hasNativePrompt && onTryAutoInstall && (
          <div className="space-y-2.5 rounded-xl border border-primary/25 bg-primary-soft p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <Download className="h-4 w-4" />
              Ready for one-tap install
            </div>
            <button
              type="button"
              onClick={() => {
                onTryAutoInstall();
                onClose();
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Download className="h-4 w-4" />
              Add to Home Screen
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="space-y-3">
          <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            {isIOS ? (
              <>
                <Smartphone className="h-4 w-4 text-primary" />
                iOS Safari Instructions
              </>
            ) : (
              <>
                <Monitor className="h-4 w-4 text-primary" />
                Browser Installation Steps
              </>
            )}
          </h4>

          {isIOS ? (
            <ol className="space-y-2.5 text-xs text-ink sm:text-sm">
              <li className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                  1
                </span>
                <div>
                  <p className="flex items-center gap-1.5 font-semibold">
                    Tap the Share button <Share className="inline h-4 w-4 text-primary" />
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Located at the bottom bar in Safari.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                  2
                </span>
                <div>
                  <p className="flex items-center gap-1.5 font-semibold">
                    Select &ldquo;Add to Home Screen&rdquo;{" "}
                    <PlusSquare className="inline h-4 w-4 text-primary" />
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                  3
                </span>
                <div>
                  <p className="flex items-center gap-1.5 font-semibold">
                    Tap &ldquo;Add&rdquo; <CheckCircle className="inline h-4 w-4 text-success" />
                  </p>
                </div>
              </li>
            </ol>
          ) : (
            <ol className="space-y-2.5 text-xs text-ink sm:text-sm">
              <li className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                  1
                </span>
                <div>
                  <p className="flex items-center gap-1.5 font-semibold">
                    Open the browser menu <MoreVertical className="inline h-4 w-4 text-primary" />
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Look for the Install icon in the address bar or tap the three-dot menu.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                  2
                </span>
                <div>
                  <p className="font-semibold">
                    Select &ldquo;Install Januzen App&rdquo; or &ldquo;Add to Home Screen&rdquo;
                  </p>
                </div>
              </li>
            </ol>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line pt-4">
          <span className="text-xs text-muted">No app store download needed</span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-line bg-canvas px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
