import React from "react";
import { useClickOutside } from "../hooks/useClickOutside";
import { safeLocalStorage as localStorage, safeSessionStorage as sessionStorage } from "../utils/storage";
import {
  ShoppingBag,
  User,
  LogOut,
  Heart,
  Menu,
  X,
  Settings,
  Bell,
  Download,
  ChevronDown,
  Search,
  Sun,
  Moon,
  Truck,
  Package,
} from "lucide-react";
import { User as UserType, Product } from "../types";
import { JanuzenLogo, JaStationeryLogo, LevraLogo } from "./Logos";
import { subscribeToPush } from "../lib/push";
import { NotificationDrawer } from "./NotificationDrawer";
import { useSeasonal } from "../config/seasonal";
import { animateCartBump, gsap, prefersReducedMotion } from "../lib/animations";
import { isRateLimited, markRateLimited } from "../lib/apiCache";
import { Sparkles } from "lucide-react";

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string, params?: Record<string, any>) => void;
  currentUser: UserType | null;
  onLogout: () => void;
  cartCount: number;
  wishlistCount?: number;
  onWishlistClick?: () => void;
  theme?: "light" | "dark";
  onThemeChange?: (theme: "light" | "dark") => void;
  onCartClick?: () => void;
  onInstallApp?: () => void;
  isInstalled?: boolean;
  isInstallable?: boolean;
}

export default function Navbar({
  currentView,
  onNavigate,
  currentUser,
  onLogout,
  cartCount,
  wishlistCount = 0,
  onWishlistClick,
  theme = "light",
  onThemeChange,
  onCartClick,
  onInstallApp,
  isInstalled,
  isInstallable,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<any[]>([]);
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = React.useState(false);
  const [searchCategory, setSearchCategory] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<Product[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = React.useState(false);

  const desktopSearchRef = React.useRef<HTMLDivElement>(null);
  const mobileSearchRef = React.useRef<HTMLDivElement>(null);
  const mobileMenuRef = React.useRef<HTMLDivElement>(null);
  const cartBtnRef = React.useRef<HTMLButtonElement>(null);
  const searchDropRef = React.useRef<HTMLDivElement>(null);
  const prevCartCountRef = React.useRef<number>(cartCount);
  const { config: seasonal } = useSeasonal();

  useClickOutside([desktopSearchRef, mobileSearchRef], () => setIsSearchDropdownOpen(false));
  useClickOutside(mobileMenuRef, () => setMobileMenuOpen(false), mobileMenuOpen);

  // Tactile GSAP bump whenever cart count increases
  React.useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      animateCartBump(cartBtnRef.current);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

  // Smooth GSAP entrance for mobile menu drawer
  React.useEffect(() => {
    if (!mobileMenuOpen || !mobileMenuRef.current || prefersReducedMotion()) return;
    gsap.fromTo(
      mobileMenuRef.current,
      { opacity: 0, y: -8 },
      { opacity: 1, y: 0, duration: 0.24, ease: "power2.out", clearProps: "transform,opacity" }
    );
  }, [mobileMenuOpen]);

  // Smooth GSAP entrance for search dropdown
  React.useEffect(() => {
    if (!isSearchDropdownOpen || !searchDropRef.current || prefersReducedMotion()) return;
    gsap.fromTo(
      searchDropRef.current,
      { opacity: 0, y: -6 },
      { opacity: 1, y: 0, duration: 0.2, ease: "power2.out", clearProps: "transform,opacity" }
    );
  }, [isSearchDropdownOpen]);

  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen]);

  // Live Autocomplete Debounced Fetcher
  React.useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsSearchDropdownOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const params = new URLSearchParams();
        params.append("search", trimmed);
        if (searchCategory !== "all") {
          params.append("shop", searchCategory);
        }
        params.append("limit", "6");

        const res = await fetch(`/api/products?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          const items: Product[] = data.products || [];
          setSearchResults(items);
          setIsSearchDropdownOpen(true);
        }
      } catch (err) {
        console.error("Autocomplete search error:", err);
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery, searchCategory]);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setIsSearchDropdownOpen(false);
    setMobileMenuOpen(false);

    let targetView = searchCategory;
    if (searchCategory === "all") {
      if (searchResults.length > 0 && searchResults[0].shop) {
        targetView = searchResults[0].shop;
      } else if (["stationery", "levra"].includes(currentView)) {
        targetView = currentView;
      } else {
        targetView = "stationery";
      }
    }

    onNavigate(targetView, { search: trimmed });
  };

  const handleSelectSuggestedProduct = (product: Product) => {
    setIsSearchDropdownOpen(false);
    setMobileMenuOpen(false);
    onNavigate("product-detail", { productId: product.id });
  };

  // Notification permission state
  const [notifPermission, setNotifPermission] = React.useState(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "denied";
    return Notification.permission;
  });

  const [showPermissionBanner, setShowPermissionBanner] = React.useState(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    return Notification.permission === "default" && localStorage.getItem("januzen_notif_banner_dismissed") !== "true";
  });

  const handleRequestPermission = () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    Notification.requestPermission().then((permission) => {
      setNotifPermission(permission);
      setShowPermissionBanner(false);
      if (permission === "granted") {
        (window as any).showToast?.("Push notifications enabled.", "success");
        subscribeToPush(currentUser?.id || undefined).catch((e) => {
          console.error("[PUSH] Subscription failed in permission handler:", e);
        });
      } else {
        (window as any).showToast?.("Notifications permission was not granted.", "info");
      }
    });
  };

  const handleDismissBanner = () => {
    localStorage.setItem("januzen_notif_banner_dismissed", "true");
    setShowPermissionBanner(false);
  };

  const currentUserId = currentUser?.id || null;

  const lastNotifFetchRef = React.useRef<number>(0);

  const fetchNotifications = React.useCallback(async (force = false) => {
    if (!currentUserId || isRateLimited()) return;
    const now = Date.now();
    if (!force && now - lastNotifFetchRef.current < 30_000) return;
    const jwtToken = localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!jwtToken) return;
    lastNotifFetchRef.current = now;
    try {
      const res = await fetch("/api/notifications", {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      if (res.status === 429) {
        markRateLimited(60_000);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (e) {
      console.error("Failed to load user notifications:", e);
    }
  }, [currentUserId]);

  React.useEffect(() => {
    fetchNotifications();
    if (!currentUserId || isRateLimited()) return;

    const jwtToken = localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!jwtToken) return;

    let closed = false;
    let eventSource: EventSource | null = null;
    // Slight delay avoids opening/aborting SSE during StrictMode double-mount
    const connectTimer = window.setTimeout(() => {
      if (closed || isRateLimited()) return;
      const streamUrl = `/api/updates/stream?token=${encodeURIComponent(jwtToken)}`;
      eventSource = new EventSource(streamUrl);

      eventSource.addEventListener("error", () => {
        // Immediately close so the browser does not hammer a rate-limited/rejected SSE endpoint
        eventSource?.close();
        eventSource = null;
      });

      eventSource.addEventListener("notification", (event) => {
        try {
          const notif = JSON.parse(event.data);
          setNotifications((prev) => {
            if (prev.some((n) => n.id === notif.id)) return prev;
            return [notif, ...prev];
          });

          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            const title = notif.title.startsWith("JANUZEN") ? notif.title : `JANUZEN | ${notif.title}`;
            const options = {
              body: notif.content,
              icon: "/logo.png",
              badge: "/logo.png",
              tag: notif.id,
              requireInteraction: true,
            };

            if (navigator.serviceWorker && navigator.serviceWorker.ready) {
              navigator.serviceWorker.ready
                .then((reg) => reg.showNotification(title, options))
                .catch(() => new Notification(title, options));
            } else {
              new Notification(title, options);
            }
          }

          (window as any).showToast?.(`${notif.title}: ${notif.content}`, "info");
        } catch (err) {
          console.error("Error processing real-time notification payload:", err);
        }
      });
    }, 600);

    return () => {
      closed = true;
      window.clearTimeout(connectTimer);
      eventSource?.close();
    };
  }, [currentUserId, fetchNotifications]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllAsRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const jwtToken = localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!jwtToken) return;
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await Promise.all(
        unread.map((n) =>
          fetch(`/api/notifications/${n.id}/read`, {
            method: "PUT",
            headers: { Authorization: `Bearer ${jwtToken}` },
          })
        )
      );
      (window as any).showToast?.("All notifications marked as read.", "success");
    } catch (e) {
      console.error("Error marking all read:", e);
    }
  };

  const handleMarkAsRead = async (notifId: string) => {
    const jwtToken = localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!jwtToken) return;
    try {
      const res = await fetch(`/api/notifications/${notifId}/read`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  const toggleTheme = () => {
    onThemeChange?.(theme === "dark" ? "light" : "dark");
  };

  const renderSearchDropdown = () => {
    if (!isSearchDropdownOpen || !searchQuery.trim()) return null;

    return (
      <div
        ref={searchDropRef}
        className="absolute left-0 right-0 top-full z-[100] mt-2 overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-line bg-canvas px-4 py-2 text-xs font-medium text-muted">
          <span className="truncate">
            {searchCategory === "all"
              ? `Results for "${searchQuery.trim()}"`
              : `${searchCategory === "stationery" ? "JA Stationery" : "Levra Essentials"} results`}
          </span>
          {isSearching && <span className="shrink-0 text-primary">Searching…</span>}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-line">
          {searchResults.length > 0 ? (
            searchResults.map((product) => {
              const isStat = product.shop === "stationery";
              const shopName = isStat ? "JA Stationery" : "Levra Essentials";
              const displayPrice =
                typeof product.discountPrice === "number" &&
                product.discountPrice > 0 &&
                product.discountPrice < product.price
                  ? product.discountPrice
                  : product.price;

              return (
                <button
                  key={product.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectSuggestedProduct(product)}
                  className="flex w-full cursor-pointer items-center gap-3 p-3 text-left transition-colors hover:bg-canvas"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-muted">
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-5 w-5 text-muted" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-muted">{shopName}</p>
                    <h4 className="truncate text-sm font-semibold text-ink">{product.name}</h4>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="block font-display text-sm font-bold text-ink tabular-nums">
                      ₹{displayPrice.toLocaleString("en-IN")}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        product.stock > 0 ? "text-success" : "text-sale"
                      }`}
                    >
                      {product.stock > 0 ? "In stock" : "Sold out"}
                    </span>
                  </div>
                </button>
              );
            })
          ) : (
            !isSearching && (
              <div className="p-5 text-center text-sm text-muted">
                No matching products found for "{searchQuery.trim()}".
              </div>
            )
          )}
        </div>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => handleSearchSubmit()}
          className="flex w-full cursor-pointer items-center justify-center gap-2 border-t border-line bg-canvas px-4 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-soft"
        >
          <Search className="h-3.5 w-3.5" />
          <span>View all results for "{searchQuery.trim()}"</span>
        </button>
      </div>
    );
  };

  const navLinks = [
    { label: "Home", view: "home" },
    { label: "JA Stationery", view: "stationery" },
    { label: "Levra Essentials", view: "levra" },
    { label: "About", view: "about" },
    { label: "Contact", view: "contact" },
  ];

  return (
    <>
      {currentUser && showPermissionBanner && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-b border-line bg-primary-soft px-4 py-2 text-center text-xs text-ink">
          <span className="font-medium">
            Turn on order notifications for instant dispatch updates and delivery OTPs.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRequestPermission}
              className="cursor-pointer rounded-md bg-primary px-3 py-1 text-[11px] font-semibold text-primary-fg hover:bg-primary-hover"
            >
              Enable alerts
            </button>
            <button
              type="button"
              onClick={handleDismissBanner}
              className="cursor-pointer px-2 py-1 text-[11px] font-medium text-muted hover:text-ink"
            >
              Not now
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 w-full backdrop-blur-md header-surface">
        {/* Main Header Row */}
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 sm:gap-4 px-2.5 sm:px-6 lg:px-8">
          {/* Left: Mobile menu button + Brand Logo */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line/80 bg-surface/60 text-ink transition-colors hover:bg-surface-muted lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="flex shrink-0 cursor-pointer items-center gap-1.5 sm:gap-2.5 text-left"
            >
              <div className="flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 items-center justify-center overflow-hidden rounded-md">
                <JanuzenLogo size="100%" className="h-full w-full rounded-md" />
              </div>
              <span className="flex items-center gap-1 font-display text-[11px] min-[400px]:text-[12px] sm:text-[14.5px] lg:text-[15.5px] font-extrabold tracking-tight text-ink leading-[1.08] sm:leading-none whitespace-normal sm:whitespace-nowrap">
                <span>Januzen Enterprises LLP</span>
                {seasonal.christmasMode && seasonal.festiveDecorationsEnabled && (
                  <Sparkles className="hidden sm:inline h-3.5 w-3.5 shrink-0 text-xmas-gold-deep" aria-hidden="true" />
                )}
              </span>
            </button>
          </div>

          {/* Center: Search Bar with Category Selector (Desktop) */}
          <div ref={desktopSearchRef} className="relative hidden flex-1 max-w-xl md:block">
            <form
              onSubmit={handleSearchSubmit}
              className="flex h-10 w-full items-center overflow-hidden rounded-lg border border-line bg-canvas transition-colors focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/15"
            >
              <div className="relative shrink-0 border-r border-line">
                <select
                  aria-label="Search division"
                  value={searchCategory}
                  onChange={(e) => setSearchCategory(e.target.value)}
                  className="h-10 cursor-pointer appearance-none bg-transparent pl-3 pr-7 text-xs font-medium text-ink focus:outline-none"
                >
                  <option value="all">All</option>
                  <option value="stationery">JA Stationery</option>
                  <option value="levra">Levra Essentials</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchQuery.trim()) setIsSearchDropdownOpen(true);
                }}
                placeholder="Search notebooks, pens, home essentials…"
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-ink placeholder:text-muted focus:outline-none"
              />

              <button
                type="submit"
                aria-label="Search"
                className="flex h-full cursor-pointer items-center justify-center bg-primary px-4 text-primary-fg transition-colors hover:bg-primary-hover"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>

            {renderSearchDropdown()}
          </div>

          {/* Right: Balanced Action Icons (all 6 mobile elements fit cleanly from 320px+) */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-ink transition-colors hover:border-line hover:bg-surface-muted"
            >
              {theme === "dark" ? (
                <Sun className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px] text-accent" />
              ) : (
                <Moon className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px] text-ink" />
              )}
            </button>

            {/* Wishlist */}
            <button
              type="button"
              onClick={() =>
                onWishlistClick
                  ? onWishlistClick()
                  : onNavigate(currentUser ? "profile" : "login", currentUser ? { tab: "wishlist" } : { redirectAfter: "profile", redirectParams: { tab: "wishlist" } })
              }
              title="Wishlist"
              aria-label="Wishlist"
              className="relative flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-ink transition-colors hover:border-line hover:bg-surface-muted"
            >
              <Heart className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" />
              {wishlistCount > 0 && (
                <span className="absolute right-0 top-0 flex h-3.5 min-w-3.5 sm:h-4 sm:min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] sm:text-[10px] font-bold text-[#182A3A] tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>

            {/* Notifications (signed in, tablet/desktop) */}
            {currentUser && (
              <button
                type="button"
                onClick={() => setIsNotifDrawerOpen(true)}
                title="Notifications"
                aria-label="Notifications"
                className="relative hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-ink transition-colors hover:border-line hover:bg-surface-muted sm:flex"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-sale px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}

            {/* Account / Profile */}
            <button
              type="button"
              onClick={() => onNavigate(currentUser ? "profile" : "login")}
              title={currentUser ? currentUser.name : "Sign in"}
              aria-label={currentUser ? "Account profile" : "Sign in"}
              className="flex h-8 w-8 sm:h-9 sm:w-auto shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent sm:px-2 text-ink transition-colors hover:border-line hover:bg-surface-muted"
            >
              {currentUser?.image ? (
                <img
                  src={currentUser.image}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="h-5.5 w-5.5 sm:h-6 sm:w-6 rounded-full border border-line object-cover"
                />
              ) : (
                <User className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" />
              )}
              <span className="hidden max-w-[90px] truncate text-xs font-semibold lg:inline">
                {currentUser ? currentUser.name.split(" ")[0] : "Account"}
              </span>
            </button>

            {/* Cart — clean compact icon+badge on mobile, labeled pill on sm+ */}
            <button
              ref={cartBtnRef}
              type="button"
              onClick={() => (onCartClick ? onCartClick() : onNavigate("cart"))}
              aria-label={`Shopping cart with ${cartCount} items`}
              className="relative flex h-8 w-8 sm:h-9 sm:w-auto shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary text-primary-fg sm:px-3 text-xs font-semibold transition-colors hover:bg-primary-hover whitespace-nowrap"
            >
              <ShoppingBag className="h-[17px] w-[17px] sm:h-4 sm:w-4 shrink-0" />
              <span className="hidden sm:inline">Cart</span>
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-xmas-red px-1 text-[9px] font-bold text-white tabular-nums sm:static sm:h-5 sm:min-w-5 sm:bg-white/20 sm:px-1.5 sm:text-[11px] sm:text-primary-fg sm:dark:bg-black/20">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Division & Secondary Navigation Bar */}
        <nav className="hidden border-t border-line bg-surface/80 lg:block">
          <div className="mx-auto flex h-11 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-1">
              {navLinks.map((item) => {
                const isActive = currentView === item.view;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => onNavigate(item.view)}
                    className={`relative cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-primary-soft font-semibold text-primary"
                        : "text-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}

              {seasonal.christmasMode && (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate("home");
                    window.setTimeout(() => {
                      document.getElementById("christmas-special")?.scrollIntoView({ behavior: "smooth" });
                    }, 120);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold text-xmas-red transition-colors hover:bg-xmas-red-soft whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Holiday Picks</span>
                </button>
              )}

              {currentUser && (
                <button
                  type="button"
                  onClick={() => onNavigate("orders")}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    currentView === "orders"
                      ? "bg-primary-soft font-semibold text-primary"
                      : "text-muted hover:bg-surface-muted hover:text-ink"
                  }`}
                >
                  My Orders
                </button>
              )}

              {currentUser?.role === "admin" && (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate("delivery")}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      currentView === "delivery"
                        ? "bg-primary-soft font-semibold text-primary"
                        : "text-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>Delivery Hub</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate("admin")}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      currentView === "admin"
                        ? "bg-accent-soft font-semibold text-ink"
                        : "text-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>Admin</span>
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-4 text-xs text-muted">
              {!isInstalled && isInstallable && onInstallApp && (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-primary hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Install App</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate("live-tracking")}
                className="cursor-pointer font-medium transition-colors hover:text-primary"
              >
                Track Order
              </button>
              {currentUser && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex cursor-pointer items-center gap-1 font-medium text-muted transition-colors hover:text-sale"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </nav>

        {/* Mobile Search Bar — clean dedicated full-width row */}
        <div ref={mobileSearchRef} className="relative border-t border-line/80 px-3 sm:px-6 py-2 md:hidden">
          <form
            onSubmit={handleSearchSubmit}
            className="flex h-9 w-full items-center overflow-hidden rounded-lg border border-line bg-canvas transition-colors focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/15"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => {
                if (searchQuery.trim()) setIsSearchDropdownOpen(true);
              }}
              placeholder="Search stationery & home…"
              className="h-full min-w-0 flex-1 bg-transparent px-3 text-[13px] text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="flex h-full w-10 shrink-0 cursor-pointer items-center justify-center bg-primary text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>
          {renderSearchDropdown()}
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div
            ref={mobileMenuRef}
            className="border-t border-line bg-surface px-4 py-4 shadow-lg lg:hidden"
          >
            <div className="space-y-4">
              {/* Divisions */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Divisions
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate("stationery");
                      setMobileMenuOpen(false);
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                      currentView === "stationery"
                        ? "border-primary bg-primary-soft"
                        : "border-line bg-canvas hover:bg-surface-muted"
                    }`}
                  >
                    <JaStationeryLogo size={26} />
                    <div>
                      <p className="text-sm font-semibold text-ink">JA Stationery</p>
                      <p className="text-xs text-muted">Notebooks, pens &amp; office supplies</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigate("levra");
                      setMobileMenuOpen(false);
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                      currentView === "levra"
                        ? "border-primary bg-primary-soft"
                        : "border-line bg-canvas hover:bg-surface-muted"
                    }`}
                  >
                    <LevraLogo size={26} />
                    <div>
                      <p className="text-sm font-semibold text-ink">Levra Essentials</p>
                      <p className="text-xs text-muted">Everyday home &amp; kitchen goods</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Links */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Home", view: "home" },
                  { label: "About Us", view: "about" },
                  { label: "Contact", view: "contact" },
                  { label: "Track Order", view: "live-tracking" },
                ].map((link) => (
                  <button
                    key={link.view}
                    type="button"
                    onClick={() => {
                      onNavigate(link.view);
                      setMobileMenuOpen(false);
                    }}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-sm font-medium ${
                      currentView === link.view
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-line text-ink hover:bg-surface-muted"
                    }`}
                  >
                    {link.label}
                  </button>
                ))}
              </div>

              {currentUser && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate("orders");
                      setMobileMenuOpen(false);
                    }}
                    className="cursor-pointer rounded-lg border border-line px-3 py-2 text-left text-sm font-medium text-ink hover:bg-surface-muted"
                  >
                    My Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setIsNotifDrawerOpen(true);
                    }}
                    className="cursor-pointer rounded-lg border border-line px-3 py-2 text-left text-sm font-medium text-ink hover:bg-surface-muted"
                  >
                    Alerts {unreadCount > 0 ? `(${unreadCount})` : ""}
                  </button>
                </div>
              )}

              {currentUser?.role === "admin" && (
                <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate("delivery");
                      setMobileMenuOpen(false);
                    }}
                    className="cursor-pointer rounded-lg border border-line bg-canvas px-3 py-2 text-left text-sm font-semibold text-ink"
                  >
                    Delivery Hub
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate("admin");
                      setMobileMenuOpen(false);
                    }}
                    className="cursor-pointer rounded-lg bg-accent px-3 py-2 text-left text-sm font-semibold text-[#182A3A]"
                  >
                    Admin Suite
                  </button>
                </div>
              )}

              {/* Account actions */}
              <div className="flex items-center justify-between border-t border-line pt-3">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
                >
                  {theme === "dark" ? <Sun className="h-4 w-4 text-accent" /> : <Moon className="h-4 w-4" />}
                  <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                </button>

                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-sale hover:bg-sale-soft"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate("login");
                      setMobileMenuOpen(false);
                    }}
                    className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
                  >
                    Sign In
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <NotificationDrawer
        isOpen={isNotifDrawerOpen}
        onClose={() => setIsNotifDrawerOpen(false)}
        notifications={notifications}
        onMarkAsRead={handleMarkAsRead}
        onMarkAllAsRead={handleMarkAllAsRead}
        notifPermission={notifPermission}
        onRequestPermission={handleRequestPermission}
      />
    </>
  );
}
