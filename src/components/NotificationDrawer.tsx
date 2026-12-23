import React, { useEffect, useState, useRef } from "react";
import { useClickOutside } from "../hooks/useClickOutside";
import {
  Bell,
  X,
  CheckCircle2,
  BellOff,
  CheckCheck,
  Clock,
  ExternalLink,
  Smartphone,
} from "lucide-react";
import { Notification } from "../types";

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: Notification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  notifPermission: string;
  onRequestPermission: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  notifPermission,
  onRequestPermission,
}) => {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const panelRef = useRef<HTMLDivElement>(null);
  useClickOutside(panelRef, onClose, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filteredNotifications = notifications.filter((n) =>
    filter === "unread" ? !n.isRead : true
  );

  const formatTimeAgo = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const diffInSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
      if (isNaN(diffInSeconds)) return dateString;
      if (diffInSeconds < 60) return "Just now";
      if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
      if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
      if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;
      return date.toLocaleDateString([], { month: "short", day: "numeric" });
    } catch {
      return dateString;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications Drawer"
    >
      <div
        className="absolute inset-0 cursor-pointer bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
        onTouchStart={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-display text-base font-bold text-ink">Notifications</h2>
              <p className="text-xs text-muted">
                {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllAsRead}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mark all</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications drawer"
              className="cursor-pointer rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex shrink-0 items-center gap-1.5 border-b border-line bg-canvas px-4 py-2.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              filter === "all"
                ? "border border-line bg-surface text-ink shadow-xs"
                : "text-muted hover:text-ink"
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              filter === "unread"
                ? "border border-line bg-surface text-ink shadow-xs"
                : "text-muted hover:text-ink"
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {/* Push Permission Prompt */}
        {notifPermission !== "granted" && (
          <div className="flex shrink-0 items-start gap-3 border-b border-line bg-primary-soft/60 p-4">
            <div className="mt-0.5 shrink-0 rounded-lg bg-primary p-2 text-primary-fg">
              <Smartphone className="h-4 w-4" />
            </div>
            <div className="flex-1 text-xs">
              <p className="font-semibold text-ink">Enable order &amp; delivery alerts</p>
              <p className="mt-0.5 leading-relaxed text-muted">
                Receive instant notifications for order confirmations and dispatch updates.
              </p>
              {typeof window !== "undefined" && "Notification" in window && (
                <button
                  type="button"
                  onClick={onRequestPermission}
                  className="mt-2 cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-fg hover:bg-primary-hover"
                >
                  Allow Notifications
                </button>
              )}
            </div>
          </div>
        )}

        {/* List */}
        <div className="flex-1 divide-y divide-line overflow-y-auto bg-canvas/40">
          {filteredNotifications.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center space-y-3 p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-muted">
                {filter === "unread" ? (
                  <CheckCircle2 className="h-7 w-7 text-success" />
                ) : (
                  <BellOff className="h-7 w-7" />
                )}
              </div>
              <p className="font-display text-sm font-semibold text-ink">
                {filter === "unread" ? "No unread notifications" : "No notifications yet"}
              </p>
              <p className="max-w-xs text-xs text-muted">
                Updates about your orders and offers will appear here.
              </p>
            </div>
          ) : (
            filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-4 transition-colors ${
                  !notif.isRead ? "bg-primary-soft/35" : "bg-surface"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      !notif.isRead ? "bg-primary" : "bg-line"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4
                        className={`font-display text-sm leading-snug ${
                          !notif.isRead ? "font-bold text-ink" : "font-medium text-ink/85"
                        }`}
                      >
                        {notif.title}
                      </h4>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted">
                        <Clock className="h-3 w-3" />
                        {formatTimeAgo(notif.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted">
                      {notif.content}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      {notif.linkUrl ? (
                        <a
                          href={notif.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          View Details
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span />
                      )}
                      {!notif.isRead && (
                        <button
                          type="button"
                          onClick={() => onMarkAsRead(notif.id)}
                          className="cursor-pointer rounded-md bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-fg"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-line bg-canvas px-4 py-3 text-xs text-muted">
          <span>Januzen Enterprises LLP</span>
          <span>Press Esc to close</span>
        </div>
      </div>
    </div>
  );
};
