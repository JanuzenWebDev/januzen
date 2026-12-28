import React, { Suspense } from "react";
import { gsap } from "gsap";
import { safeLocalStorage as localStorage, safeSessionStorage as sessionStorage } from "./utils/storage";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { Product, User, ProductOption } from "./types";
import type { CartItem } from "./components/CartView";
import GlobalLoader from "./components/GlobalLoader";
import { subscribeToPush, checkAndRefreshSubscription, verifyAndRefreshSubscription } from "./lib/push";
import { setupServiceWorkerVersionControl } from "./lib/versioning";
import { cachedFetchJson, isRateLimited, markRateLimited } from "./lib/apiCache";
import { ScrollTrigger } from "./lib/animations";
import { useAuth } from "./contexts/AuthContext";
import { getSupabaseAccessToken } from "./lib/supabase";

import HomeView from "./components/HomeView";
import ShopView from "./components/ShopView";
import ProductDetailView from "./components/ProductDetailView";
import CartView from "./components/CartView";
import CheckoutView from "./components/CheckoutView";
import AboutView from "./components/AboutView";
import ContactView from "./components/ContactView";
import LoginView from "./components/LoginView";
import AdminLoginView from "./components/AdminLoginView";
import AdminDashboardView from "./components/AdminDashboardView";
import OrdersHistoryView from "./components/OrdersHistoryView";
import ProfileView from "./components/ProfileView";
import DeliveryHubView from "./components/DeliveryHubView";
import SideCartDrawer from "./components/SideCartDrawer";
import Error404View from "./components/Error404View";
import InvoiceOnlineView from "./components/InvoiceOnlineView";
import LiveTrackingView from "./components/LiveTrackingView";
import { usePWAInstall } from "./hooks/usePWAInstall";
import { PWAInstallModal } from "./components/PWAInstallModal";
import { PWAInstallBanner } from "./components/PWAInstallBanner";
import { SeasonalProvider, useSeasonal } from "./config/seasonal";
import SnowfallCanvas from "./components/seasonal/SnowfallCanvas";
import FestiveCursorTrail from "./components/seasonal/FestiveCursorTrail";
import PeekingSanta from "./components/seasonal/PeekingSanta";
const LazyPersistentDeliveryWidget = React.lazy(() => import("./components/PersistentDeliveryWidget"));

interface DeliveryWidgetErrorBoundaryProps {
  children: React.ReactNode;
}

interface DeliveryWidgetErrorBoundaryState {
  hasError: boolean;
}

class DeliveryWidgetErrorBoundary extends React.Component<DeliveryWidgetErrorBoundaryProps, DeliveryWidgetErrorBoundaryState> {
  state: DeliveryWidgetErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error inside PersistentDeliveryWidget:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) return null;
    return (this as any).props.children;
  }
}

const syncServiceWorkerToken = (token: string | null) => {
  if (typeof window !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker.ready.then((reg) => {
      if (reg.active) {
        if (token) {
          reg.active.postMessage({ type: "SET_TOKEN", token });
        } else {
          reg.active.postMessage({ type: "CLEAR_TOKEN" });
        }
      }
    }).catch(err => console.error("Error sending token to Service Worker:", err));
  }
};

interface NavState {
  page: "home" | "stationery" | "levra" | "product-detail" | "cart" | "checkout" | "about" | "contact" | "login" | "admin-login" | "admin" | "orders" | "profile" | "delivery" | "error" | string;
  params: Record<string, any>;
}

export default function App() {
  return (
    <SeasonalProvider>
      <AppShell />
    </SeasonalProvider>
  );
}

function AppShell() {
  const { config: seasonal } = useSeasonal();
  const { user: currentUser, setUser: setCurrentUser, authReady, logout: supabaseLogout } = useAuth();
  const [nav, setNav] = React.useState<NavState>(() => {
    if (typeof window !== "undefined") {
      const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
      const params = new URLSearchParams(window.location.search);
      if (pathname === "/admin/login") {
        const invite = params.get("invite") || "";
        return { page: "admin-login", params: invite ? { invite } : {} };
      }
      if (pathname === "/admin") {
        return { page: "admin", params: {} };
      }
      if (pathname === "/login") {
        return { page: "login", params: {} };
      }
      const pageParam = params.get("page");
      const orderIdParam = params.get("orderId");
      if (pageParam === "invoice" && orderIdParam) {
        return { page: "invoice", params: { orderId: orderIdParam } };
      }
    }
    return { page: "home", params: {} };
  });
  const [cart, setCart] = React.useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem("januzen_cart");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [sideCartOpen, setSideCartOpen] = React.useState(false);
  const [featuredProducts, setFeaturedProducts] = React.useState<Product[]>([]);
  const [toasts, setToasts] = React.useState<Array<{ id: string; message: string; type: "success" | "error" | "info" }>>([]);
  const [wishlistProductIds, setWishlistProductIds] = React.useState<string[]>([]);
  const [marquee, setMarquee] = React.useState<string>("");
  const [marqueeSpeed, setMarqueeSpeed] = React.useState<number>(34);

  const {
    isInstallable,
    isInstalled,
    isIOS,
    showInstructionsModal,
    setShowInstructionsModal,
    promptInstall,
    hasNativePrompt
  } = usePWAInstall();

  React.useEffect(() => {
    try {
      localStorage.setItem("januzen_cart", JSON.stringify(cart));
    } catch (e) {
      console.error("Failed to save cart to localStorage:", e);
    }
  }, [cart]);

  const [sessionLoading, setSessionLoading] = React.useState(true);
  const [loaderFadeOut, setLoaderFadeOut] = React.useState(false);
  const [loadProgress, setLoadProgress] = React.useState(10);
  const [pageLoading, setPageLoading] = React.useState(false);

  // Light mode is default; persisted across sessions
  const [theme, setTheme] = React.useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem("januzen_theme");
      return saved === "dark" ? "dark" : "light";
    } catch (e) {
      return "light";
    }
  });

  // Apply .dark class to <html> so Tailwind v4 @custom-variant dark and CSS vars work globally
  React.useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#111C2B" : "#F7F9FC");
    }
  }, [theme]);

  // Deep Link product parsing on mount
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const prodId = params.get("product");
    const shop = params.get("shop");
    if (prodId) {
      setNav({ page: "product-detail", params: { productId: prodId } });
    } else if (shop === "stationery") {
      setNav({ page: "stationery", params: {} });
    } else if (shop === "levra") {
      setNav({ page: "levra", params: {} });
    }
  }, []);

  const currentUserId = currentUser?.id || null;
  // Sync Wishlist Product IDs on Auth State shift (keyed by user ID, not object reference)
  React.useEffect(() => {
    let active = true;
    if (currentUserId) {
      getSupabaseAccessToken().then(token => {
        if (!token || !active) return;
        fetch("/api/wishlist", {
          headers: { Authorization: `Bearer ${token}` }
        })
          .then(res => (res.ok ? res.json() : null))
          .then(data => {
            if (active && data && data.wishlist) {
              setWishlistProductIds(data.wishlist.map((w: any) => w.productId));
            }
          })
          .catch(err => console.error("Error loading user wishlist:", err));
      });
    } else {
      setWishlistProductIds([]);
    }
    return () => { active = false; };
  }, [currentUserId]);

  const handleToggleWishlist = async (productId: string, productType: "stationery" | "levra") => {
    if (!currentUser) {
      showToastMsg("Please sign in to save items to your wishlist.", "info");
      setNav({ page: "login", params: { redirectAfter: nav.page, redirectParams: nav.params } });
      return;
    }
    const savedToken = await getSupabaseAccessToken();
    if (!savedToken) return;

    try {
      const res = await fetch("/api/wishlist/toggle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${savedToken}`
        },
        body: JSON.stringify({ productId, productType })
      });
      const data = await res.json();
      if (res.ok) {
        if (data.added) {
          setWishlistProductIds(prev => [...prev, productId]);
          showToastMsg("Saved to wishlist.", "success");
        } else {
          setWishlistProductIds(prev => prev.filter(id => id !== productId));
          showToastMsg("Removed from wishlist.", "info");
        }
      } else {
        showToastMsg(data.error || "Failed to update wishlist.", "error");
      }
    } catch (err) {
      console.error(err);
      showToastMsg("Error updating wishlist.", "error");
    }
  };

  React.useEffect(() => {
    cachedFetchJson<{ marquee?: string; speed?: number }>("/api/public/marquee", { ttlMs: 120_000 })
      .then(data => {
        if (data) {
          if (data.marquee) setMarquee(data.marquee);
          if (data.speed !== undefined) setMarqueeSpeed(data.speed);
        }
      })
      .catch(err => console.error("Failed to load marquee announcement:", err));
  }, []);

  // Core session and featured items loader on initial mount
  React.useEffect(() => {
    let completedCount = 0;

    const incrementProgressTo = (target: number) => {
      setLoadProgress(prev => (prev >= target ? prev : target));
    };

    const itemResolved = () => {
      completedCount++;
      if (completedCount === 1) {
        incrementProgressTo(70);
      } else if (completedCount >= 2) {
        incrementProgressTo(100);
        // Transition out promptly once real startup work finishes
        setTimeout(() => {
          setLoaderFadeOut(true);
          setTimeout(() => {
            setSessionLoading(false);
          }, 380);
        }, 120);
      }
    };

    async function verifySession() {
      incrementProgressTo(25);
      const savedToken = await getSupabaseAccessToken();
      if (savedToken) {
        syncServiceWorkerToken(savedToken);
      }
      incrementProgressTo(45);
      itemResolved();
    }

    async function loadFeatured() {
      incrementProgressTo(55);
      try {
        const data = await cachedFetchJson<{ products?: Product[] }>("/api/products?featured=true", { ttlMs: 60_000 });
        if (data?.products) {
          setFeaturedProducts(data.products);
        }
      } catch (err) {
        console.error("Failed to load featured products index:", err);
      }
      incrementProgressTo(85);
      itemResolved();
    }

    if (authReady) {
      verifySession();
    }
    loadFeatured();
  }, [authReady]);

  // Direct invoice URL parameter parsing (QR Codes) + /admin/login & /admin path routing
  React.useEffect(() => {
    const applyLocation = () => {
      const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
      const params = new URLSearchParams(window.location.search);
      const pageParam = params.get("page");
      const orderIdParam = params.get("orderId");
      if (pathname === "/admin/login") {
        const invite = params.get("invite") || "";
        setNav({ page: "admin-login", params: invite ? { invite } : {} });
      } else if (pathname === "/admin") {
        setNav({ page: "admin", params: {} });
      } else if (pathname === "/login") {
        setNav({ page: "login", params: {} });
      } else if (pageParam === "invoice" && orderIdParam) {
        setNav({ page: "invoice", params: { orderId: orderIdParam } });
      }
    };
    applyLocation();
    window.addEventListener("popstate", applyLocation);
    return () => window.removeEventListener("popstate", applyLocation);
  }, []);

  // Service Worker messages
  React.useEffect(() => {
    const handleSwMessage = (event: MessageEvent) => {
      if (!event.data) return;
      if (event.data.type === "NAVIGATE_TO" && event.data.url) {
        let path = event.data.url;
        try {
          const u = new URL(event.data.url, window.location.origin);
          path = u.pathname + u.search;
        } catch (e) {}
        if (path.startsWith("/orders") || path.includes("orders")) {
          setNav({ page: "orders", params: {} });
        } else if (path.includes("tab=security") || path.includes("otp") || path.includes("security")) {
          setNav({ page: "profile", params: { tab: "security" } });
        } else if (path.includes("tab=support") || path.includes("chat") || path.includes("support")) {
          setNav({ page: "profile", params: { tab: "support" } });
        } else if (path.startsWith("/profile")) {
          setNav({ page: "profile", params: {} });
        } else if (path.startsWith("/admin/login")) {
          setNav({ page: "admin-login", params: {} });
        } else if (path.startsWith("/admin") || path.includes("admin")) {
          setNav({ page: "admin", params: {} });
        } else if (path.startsWith("/delivery")) {
          setNav({ page: "delivery", params: {} });
        } else if (path.includes("shop") || path.includes("stationery")) {
          setNav({ page: "stationery", params: {} });
        } else if (path.includes("levra")) {
          setNav({ page: "levra", params: {} });
        }
      } else if (event.data.type === "PUSH_RECEIVED" && event.data.data) {
        const d = event.data.data;
        const title = d.title ? (d.title.startsWith("JANUZEN") ? d.title : `JANUZEN | ${d.title}`) : "JANUZEN Alert";
        showToastMsg(`${title}: ${d.body || ""}`, "info");
      }
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }

    return () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
    };
  }, []);

  // Throttled background sync on navigation (avoid re-fetching on every rapid route click)
  const lastNavSyncRef = React.useRef<number>(Date.now());
  React.useEffect(() => {
    if (sessionLoading || isRateLimited()) return;
    const now = Date.now();
    if (now - lastNavSyncRef.current < 120_000) return;
    lastNavSyncRef.current = now;

    async function syncData() {
      const savedToken = await getSupabaseAccessToken();
      if (savedToken) {
        try {
          const res = await fetch("/api/auth/profile", {
            headers: { Authorization: `Bearer ${savedToken}` }
          });
          if (res.status === 429) {
            markRateLimited(60_000);
            return;
          }
          if (res.ok) {
            const data = await res.json();
            if (data.user) {
              setCurrentUser(prev =>
                prev && prev.id === data.user.id && prev.role === data.user.role && prev.name === data.user.name && prev.email === data.user.email
                  ? prev
                  : data.user
              );
            }
          }
        } catch (e) {}
      }
    }
    syncData();
  }, [nav.page, sessionLoading]);

  // Subtle view change transition + ScrollTrigger refresh so footer/sections never stay stale
  React.useEffect(() => {
    gsap.fromTo(
      ".gsap-page-container",
      { opacity: 0.9, y: 8 },
      {
        opacity: 1,
        y: 0,
        duration: 0.28,
        ease: "power2.out",
        clearProps: "transform,opacity",
        onComplete: () => {
          ScrollTrigger.refresh();
        },
      }
    );
  }, [nav.page]);

  // Dynamic SEO Title & Metadata
  React.useEffect(() => {
    let titleStr = "Januzen LLP | JA Stationery & Levra Essentials";
    let descContent = "Official store of Januzen LLP featuring JA Stationery (notebooks, diaries, office supplies) and Levra Essentials (home & everyday living).";

    switch (nav.page) {
      case "home":
        titleStr = "Januzen LLP | JA Stationery & Levra Essentials";
        descContent = "Shop curated office stationery from JA Stationery and reliable home essentials from Levra Essentials. Fast dispatch from Hyderabad with GST invoicing.";
        break;
      case "stationery":
        titleStr = "JA Stationery | Januzen LLP";
        descContent = "Explore JA Stationery by Januzen LLP: hardcover notebooks, executive planners, office paper, and everyday writing tools.";
        break;
      case "levra":
        titleStr = "Levra Essentials | Januzen LLP";
        descContent = "Explore Levra Essentials by Januzen LLP: household utilities, kitchen tools, and cleaning supplies for modern homes.";
        break;
      case "product-detail":
        titleStr = "Product Details | Januzen LLP";
        descContent = "View specifications, pricing, and availability for items from Januzen LLP.";
        break;
      case "cart":
        titleStr = "Shopping Cart | Januzen LLP";
        descContent = "Review your selected stationery and home essentials before checkout.";
        break;
      case "checkout":
        titleStr = "Checkout | Januzen LLP";
        descContent = "Complete your order securely with UPI, cards, netbanking, or cash on delivery.";
        break;
      case "about":
        titleStr = "About Us | Januzen LLP";
        descContent = "Learn about Januzen LLP and our two product divisions: JA Stationery and Levra Essentials.";
        break;
      case "contact":
        titleStr = "Contact Us | Januzen LLP";
        descContent = "Reach Januzen LLP at team@januzen.in or +91 96665 88553 for support and corporate bulk orders.";
        break;
      case "login":
        titleStr = "Sign In | Januzen LLP";
        descContent = "Sign in to manage your orders, saved wishlist, and delivery addresses.";
        break;
      case "admin-login":
        titleStr = "Admin Sign In | Januzen LLP";
        break;
      case "admin":
        titleStr = "Admin Dashboard | Januzen LLP";
        break;
      case "orders":
        titleStr = "Order History | Januzen LLP";
        break;
      case "profile":
        titleStr = "My Account | Januzen LLP";
        break;
      case "live-tracking":
        titleStr = "Track Order | Januzen LLP";
        break;
    }

    document.title = titleStr;
    const metaDescriptionEl = document.querySelector('meta[name="description"]');
    if (metaDescriptionEl) {
      metaDescriptionEl.setAttribute("content", descContent);
    }
  }, [nav.page]);

  const handleNavigate = (pageName: string, params: Record<string, any> = {}) => {
    setPageLoading(true);
    setNav({ page: pageName as any, params });
    if (typeof window !== "undefined") {
      if (pageName === "admin-login") {
        const inviteQs = params?.invite ? `?invite=${encodeURIComponent(params.invite)}` : "";
        window.history.pushState({}, "", `/admin/login${inviteQs}`);
      } else if (pageName === "admin") {
        window.history.pushState({}, "", "/admin");
      } else if (window.location.pathname === "/admin/login" || window.location.pathname === "/admin") {
        window.history.pushState({}, "", "/");
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => {
      setPageLoading(false);
    }, 180);
  };

  const handleThemeChange = (newTheme: "light" | "dark") => {
    const root = document.documentElement;
    root.classList.add("theme-transitioning");
    setTheme(newTheme);
    localStorage.setItem("januzen_theme", newTheme);
    window.setTimeout(() => {
      root.classList.remove("theme-transitioning");
    }, 320);
  };

  const addToast = React.useCallback((message: string, type: "success" | "error" | "info" = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3800);
  }, []);

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  React.useEffect(() => {
    (window as any).showToast = addToast;
    return () => {
      delete (window as any).showToast;
    };
  }, [addToast]);

  const showToastMsg = (msg: string, type: "success" | "error" | "info" = "info") => {
    let finalType = type;
    if (msg.toLowerCase().includes("fail") || msg.toLowerCase().includes("error") || msg.toLowerCase().includes("unable")) {
      finalType = "error";
    } else if (msg.toLowerCase().includes("success") || msg.toLowerCase().includes("welcome") || msg.toLowerCase().includes("added") || msg.toLowerCase().includes("saved")) {
      finalType = "success";
    }
    addToast(msg, finalType);
  };

  // Service Worker lifecycle & push listener (mounted once)
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const cleanupSWControl = setupServiceWorkerVersionControl(() => {
      checkAndRefreshSubscription(currentUserId || undefined);
    });

    const handlePushMessage = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_RECEIVED") {
        const { title, body } = event.data.data;
        showToastMsg(`${title}: ${body}`, "info");
      }
    };
    navigator.serviceWorker.addEventListener("message", handlePushMessage);

    return () => {
      cleanupSWControl();
      navigator.serviceWorker.removeEventListener("message", handlePushMessage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Verify push subscription at most once per signed-in user ID (with session cooldown inside push.ts)
  const syncedPushUserRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!currentUserId || sessionLoading) return;
    if (syncedPushUserRef.current === currentUserId) return;
    syncedPushUserRef.current = currentUserId;
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    checkAndRefreshSubscription(currentUserId);
    verifyAndRefreshSubscription();
  }, [currentUserId, sessionLoading]);

  // --- CART MANAGEMENT ---
  const handleAddToBag = (product: Product, qty: number = 1, selectedOption?: ProductOption) => {
    if (product.stock === 0) {
      showToastMsg("This item is currently out of stock.", "error");
      return;
    }

    if (typeof window !== "undefined" && !localStorage.getItem("januzen_push_asked")) {
      localStorage.setItem("januzen_push_asked", "true");
      subscribeToPush(currentUser?.id || undefined).catch(e => {
        console.error("[PUSH] Subscription trigger failed:", e);
      });
    }

    setCart(prev => {
      const index = prev.findIndex(item => item.product.id === product.id && item.selectedOption?.name === selectedOption?.name);
      if (index > -1) {
        const currentQty = prev[index].quantity;
        const newQty = Math.min(currentQty + qty, product.stock);
        const updated = [...prev];
        updated[index] = { ...prev[index], quantity: newQty };
        if (newQty === currentQty) {
          showToastMsg(`Maximum available stock (${product.stock}) is already in your cart.`, "info");
        } else {
          showToastMsg(`Updated ${product.name} quantity to ${newQty}.`, "success");
        }
        return updated;
      } else {
        showToastMsg(`Added ${product.name} to cart.`, "success");
        return [...prev, { product, quantity: qty, selectedOption }];
      }
    });
    setSideCartOpen(true);
  };

  const handleUpdateCartQty = (productId: string, quantity: number, optionName?: string) => {
    setCart(prev =>
      prev.map(item => {
        if (item.product.id === productId && (!optionName || item.selectedOption?.name === optionName)) {
          const clamped = Math.max(1, Math.min(quantity, item.product.stock));
          return { ...item, quantity: clamped };
        }
        return item;
      })
    );
  };

  const handleRemoveCartItem = (productId: string, optionName?: string) => {
    setCart(prev => {
      const filtered = prev.filter(item => !(item.product.id === productId && (!optionName || item.selectedOption?.name === optionName)));
      showToastMsg("Removed item from cart.", "info");
      return filtered;
    });
  };

  const handleClearCart = () => {
    setCart([]);
  };

  // --- AUTH MANAGEMENT ---
  const handleLoginSuccess = (user: User, token: string) => {
    setCurrentUser(user);
    syncServiceWorkerToken(token);
    showToastMsg(`Welcome, ${user.name}!`, "success");
    const redirectAfter = nav.params?.redirectAfter;
    const redirectParams = nav.params?.redirectParams || {};
    if (typeof redirectAfter === "string" && redirectAfter && redirectAfter !== "login" && redirectAfter !== "admin-login") {
      handleNavigate(redirectAfter, redirectParams);
    } else {
      handleNavigate("profile");
    }
  };

  const handleLogout = async () => {
    await supabaseLogout();
    syncServiceWorkerToken(null);
    showToastMsg("Signed out successfully.", "info");
    handleNavigate("home");
  };

  const cartTotalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const showFooter = !["admin", "live-tracking"].includes(nav.page);

  const announcementText =
    marquee ||
    (seasonal.christmasMode
      ? "Season's Greetings from JANUZEN • Free delivery above ₹1,000 across Hyderabad • Thoughtful stationery & home gifts with GST invoicing"
      : "Free delivery on orders above ₹1,000 across Hyderabad • GST invoicing on corporate orders");

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden flex flex-col bg-canvas text-ink transition-colors duration-200">
      {/* Lightweight Canvas Snowfall & Optional Desktop Snowflake Cursor Trail */}
      <SnowfallCanvas
        enabled={seasonal.christmasMode && seasonal.snowfallEnabled}
        theme={theme}
      />
      <FestiveCursorTrail
        enabled={seasonal.christmasMode && seasonal.festiveCursorEnabled}
        theme={theme}
      />
      <PeekingSanta
        enabled={
          seasonal.christmasMode &&
          seasonal.peekingSantaEnabled &&
          !["admin", "admin-login", "checkout", "live-tracking", "invoice"].includes(nav.page)
        }
        offers={seasonal.santaOffers}
        onNavigate={handleNavigate}
      />

      {sessionLoading && (
        <GlobalLoader
          fullScreen={true}
          progress={loadProgress}
          fadeOut={loaderFadeOut}
        />
      )}

      {/* Promotional Announcement Bar — compact, centered, soft edge mask, zero harsh clipping */}
      <div
        className={`relative z-50 flex h-8 w-full select-none items-center justify-center overflow-hidden ${
          seasonal.christmasMode
            ? "bg-gradient-to-r from-[#176B50] via-[#1B3F52] to-[#9E2F36] text-white"
            : "bg-primary text-primary-fg"
        }`}
      >
        <div className="announcement-mask flex h-full w-full items-center overflow-hidden">
          <div
            className="animate-marquee flex w-max items-center"
            style={{ animationDuration: `${Math.max(22, marqueeSpeed)}s` }}
          >
            <div className="flex items-center gap-6 whitespace-nowrap px-4 text-[11px] sm:text-xs font-medium tracking-[0.01em] leading-none">
              <span>{announcementText}</span>
              <span className="opacity-55">{seasonal.christmasMode ? "✦" : "•"}</span>
              <span>{announcementText}</span>
              <span className="opacity-55">{seasonal.christmasMode ? "✦" : "•"}</span>
              <span>{announcementText}</span>
              <span className="opacity-55">{seasonal.christmasMode ? "✦" : "•"}</span>
            </div>
            <div
              className="flex items-center gap-6 whitespace-nowrap px-4 text-[11px] sm:text-xs font-medium tracking-[0.01em] leading-none"
              aria-hidden="true"
            >
              <span>{announcementText}</span>
              <span className="opacity-55">{seasonal.christmasMode ? "✦" : "•"}</span>
              <span>{announcementText}</span>
              <span className="opacity-55">{seasonal.christmasMode ? "✦" : "•"}</span>
              <span>{announcementText}</span>
              <span className="opacity-55">{seasonal.christmasMode ? "✦" : "•"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <Navbar
        currentView={nav.page}
        onNavigate={handleNavigate}
        currentUser={currentUser}
        onLogout={handleLogout}
        cartCount={cartTotalCount}
        wishlistCount={wishlistProductIds.length}
        onWishlistClick={() =>
          currentUser
            ? handleNavigate("profile", { tab: "wishlist" })
            : handleNavigate("login", { redirectAfter: "profile", redirectParams: { tab: "wishlist" } })
        }
        theme={theme}
        onThemeChange={handleThemeChange}
        onCartClick={() => setSideCartOpen(true)}
        onInstallApp={promptInstall}
        isInstalled={isInstalled}
        isInstallable={isInstallable}
      />

      {/* Slide-out Cart Drawer */}
      <SideCartDrawer
        isOpen={sideCartOpen}
        onClose={() => setSideCartOpen(false)}
        cartItems={cart}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onNavigate={handleNavigate}
      />

      {/* Main Page Content */}
      <main className="relative z-10 flex-grow gsap-page-container">
        {pageLoading && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] overflow-hidden bg-transparent"
          >
            <div className="loader-indeterminate h-full w-1/3 bg-gradient-to-r from-[#167D85] to-[#E5A34B] dark:from-[#36A6A0] dark:to-[#F0B95E]" />
          </div>
        )}

        <Suspense
          fallback={<GlobalLoader fullScreen={false} message="Loading…" />}
        >
          {!["home", "stationery", "levra", "product-detail", "cart", "checkout", "about", "contact", "login", "admin-login", "admin", "profile", "orders", "delivery", "invoice", "live-tracking"].includes(nav.page) && (
            <Error404View
              onNavigate={handleNavigate}
              searchedTerm={(nav.params && nav.params.query) || ""}
            />
          )}

          {nav.page === "home" && (
            <HomeView
              onNavigate={handleNavigate}
              featuredProducts={featuredProducts}
              onAddToBag={handleAddToBag}
              wishlistProductIds={wishlistProductIds}
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {nav.page === "stationery" && (
            <ShopView
              division="stationery"
              initialSearch={nav.params?.search}
              onNavigate={handleNavigate}
              onAddToBag={handleAddToBag}
              wishlistProductIds={wishlistProductIds}
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {nav.page === "levra" && (
            <ShopView
              division="levra"
              initialSearch={nav.params?.search}
              onNavigate={handleNavigate}
              onAddToBag={handleAddToBag}
              wishlistProductIds={wishlistProductIds}
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {nav.page === "product-detail" && (
            <ProductDetailView
              productId={nav.params.productId}
              onNavigate={handleNavigate}
              onAddToBag={handleAddToBag}
              wishlistProductIds={wishlistProductIds}
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {nav.page === "cart" && (
            <CartView
              cartItems={cart}
              onUpdateQty={handleUpdateCartQty}
              onRemoveItem={handleRemoveCartItem}
              onNavigate={handleNavigate}
            />
          )}

          {nav.page === "checkout" && (
            <CheckoutView
              cartItems={cart}
              currentUser={currentUser}
              onNavigate={handleNavigate}
              onClearCart={handleClearCart}
            />
          )}

          {nav.page === "about" && <AboutView />}

          {nav.page === "contact" && <ContactView />}

          {nav.page === "login" && (
            <LoginView
              onLoginSuccess={handleLoginSuccess}
              onNavigate={handleNavigate}
              navigationParams={nav.params}
            />
          )}

          {nav.page === "admin-login" && (
            <AdminLoginView
              onAdminAuthenticated={(adminUser, adminToken) => {
                setCurrentUser(adminUser);
                syncServiceWorkerToken(adminToken);
                showToastMsg(`Admin access verified for ${adminUser.name}.`, "success");
                handleNavigate("admin");
              }}
              onNavigate={handleNavigate}
              navigationParams={nav.params}
            />
          )}

          {nav.page === "admin" && <AdminDashboardView onNavigate={handleNavigate} />}

          {nav.page === "profile" && (
            <ProfileView
              currentUser={currentUser}
              initialTab={nav.params?.tab}
              onNavigate={handleNavigate}
              onUpdateCurrentUser={updatedUser => setCurrentUser(updatedUser)}
              onAddToBag={handleAddToBag}
            />
          )}

          {nav.page === "orders" && (
            <OrdersHistoryView
              onNavigate={handleNavigate}
              currentUser={currentUser}
            />
          )}

          {nav.page === "delivery" && (
            <DeliveryHubView currentUser={currentUser} onNavigate={handleNavigate} />
          )}

          {nav.page === "invoice" && (
            <InvoiceOnlineView
              orderId={nav.params.orderId}
              onNavigate={handleNavigate}
              currentUser={currentUser}
            />
          )}

          {nav.page === "live-tracking" && (
            <LiveTrackingView
              orderId={nav.params.orderId}
              onNavigate={handleNavigate}
              currentUser={currentUser}
            />
          )}
        </Suspense>
      </main>

      {showFooter && <Footer onNavigate={handleNavigate} />}

      {/* Persistent delivery status tracking widget */}
      <DeliveryWidgetErrorBoundary>
        <Suspense fallback={null}>
          <LazyPersistentDeliveryWidget currentUser={currentUser} onNavigate={handleNavigate} />
        </Suspense>
      </DeliveryWidgetErrorBoundary>

      {/* Toast Notifications */}
      <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-full max-w-xs flex-col gap-2.5 px-4 sm:max-w-sm sm:px-0">
        {toasts.map(t => {
          const styleClass =
            t.type === "success"
              ? "border-success/35 bg-surface text-ink"
              : t.type === "error"
                ? "border-sale/40 bg-surface text-ink"
                : "border-line bg-surface text-ink";
          const dotClass =
            t.type === "success"
              ? "bg-success"
              : t.type === "error"
                ? "bg-sale"
                : "bg-primary";

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg animate-fade-in-up ${styleClass}`}
            >
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
              <div className="flex-1 whitespace-pre-line text-xs font-medium leading-relaxed text-ink">
                {t.message}
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="shrink-0 cursor-pointer rounded p-0.5 text-muted hover:bg-surface-muted hover:text-ink"
                aria-label="Dismiss notification"
              >
                <span className="text-xs">✕</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* PWA Install Modal & Banner */}
      <PWAInstallModal
        isOpen={showInstructionsModal}
        onClose={() => setShowInstructionsModal(false)}
        onTryAutoInstall={promptInstall}
        hasNativePrompt={hasNativePrompt}
        isIOS={isIOS}
      />

      <PWAInstallBanner
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        onInstall={promptInstall}
      />
    </div>
  );
}
