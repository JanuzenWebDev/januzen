import React from "react";
import {
  safeLocalStorage as localStorage,
  safeSessionStorage as sessionStorage,
} from "../utils/storage";
import {
  User as UserIcon,
  Mail,
  Phone,
  MapPin,
  Lock,
  Camera,
  Save,
  ArrowLeft,
  Sparkles,
  Heart,
  Trash2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  ShoppingBag,
  ArrowRight,
  HeartOff,
  Award,
} from "lucide-react";
import { User, Product, WishlistItem, RewardTransaction } from "../types";
import { BASIS_LABELS } from "../utils/rewards";

const AVATAR_PRESETS = [
  { name: "Classic Blue", url: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150" },
  { name: "Executive Teal", url: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150" },
  { name: "Minimal Warm", url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150" },
  { name: "Modern Studio", url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150" },
  { name: "Clean Neutral", url: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150" },
  { name: "Creative Bold", url: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150" },
];

interface ProfileViewProps {
  currentUser: User | null;
  onNavigate: (view: string, params?: Record<string, any>) => void;
  onUpdateCurrentUser: (user: User) => void;
  onAddToBag?: (product: Product, qty?: number) => void;
  initialTab?: string;
}

export default function ProfileView({
  currentUser,
  onNavigate,
  onUpdateCurrentUser,
  onAddToBag,
  initialTab,
}: ProfileViewProps) {
  const [loading, setLoading] = React.useState(false);
  const [successMsg, setSuccessMsg] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState("");

  const [activeTab, setActiveTab] = React.useState<"settings" | "wishlist" | "rewards">(
    initialTab === "wishlist" ? "wishlist" : initialTab === "rewards" ? "rewards" : "settings"
  );
  const [rewardState, setRewardState] = React.useState<{
    balance: number;
    balanceValueInr: number;
    lifetimeEarned: number;
    lifetimeRedeemed: number;
    transactions: RewardTransaction[];
  } | null>(null);
  const [rewardLoading, setRewardLoading] = React.useState(false);

  React.useEffect(() => {
    if (initialTab === "wishlist") {
      setActiveTab("wishlist");
    } else if (initialTab === "rewards") {
      setActiveTab("rewards");
    } else if (initialTab === "settings") {
      setActiveTab("settings");
    }
  }, [initialTab]);

  React.useEffect(() => {
    if (!currentUser || activeTab !== "rewards") return;
    const token = localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!token) return;
    setRewardLoading(true);
    fetch("/api/rewards/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setRewardState(data);
      })
      .finally(() => setRewardLoading(false));
  }, [currentUser, activeTab]);

  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [avatarUrl, setAvatarUrl] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [notifPerm, setNotifPerm] = React.useState(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });

  const [wishlistItems, setWishlistItems] = React.useState<WishlistItem[]>([]);
  const [catalogProducts, setCatalogProducts] = React.useState<Product[]>([]);
  const [wishlistLoading, setWishlistLoading] = React.useState(false);

  React.useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || "");
      setPhone(currentUser.phone || "");
      setAddress(currentUser.address || "");
      setAvatarUrl(currentUser.image || "");
    }
  }, [currentUser]);

  const fetchWishlistData = async () => {
    const token =
      localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!token) return;
    setWishlistLoading(true);
    try {
      const [wishRes, prodRes] = await Promise.all([
        fetch("/api/wishlist", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/products?limit=200"),
      ]);
      const wishData = await wishRes.json();
      const prodData = await prodRes.json();
      if (wishRes.ok) {
        setWishlistItems(wishData.wishlist || []);
      }
      if (prodRes.ok) {
        setCatalogProducts(prodData.products || []);
      }
    } catch (err) {
      console.error("Failed to load wishlist content:", err);
    } finally {
      setWishlistLoading(false);
    }
  };

  React.useEffect(() => {
    if (currentUser && activeTab === "wishlist") {
      fetchWishlistData();
    }
  }, [currentUser, activeTab]);

  if (!currentUser) {
    return (
      <div className="mx-auto my-16 max-w-md px-4 text-center">
        <div className="space-y-5 rounded-2xl border border-line bg-surface p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sale-soft text-sale">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="font-display text-xl font-bold text-ink">Sign In Required</h2>
          <p className="text-sm leading-relaxed text-muted">
            Please sign in to manage your profile, saved addresses, and wishlist.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("login", { redirectAfter: "profile" })}
            className="w-full cursor-pointer rounded-lg bg-primary py-3 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleLocalImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg("Image size exceeds 2MB. Please select a smaller file.");
      setTimeout(() => setErrorMsg(""), 4000);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
        setSuccessMsg("Photo ready. Save your profile to apply changes.");
        setTimeout(() => setSuccessMsg(""), 3000);
      }
    };
    reader.onerror = () => {
      setErrorMsg("Unable to read image file.");
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    if (password && password !== confirmPassword) {
      setErrorMsg("New password and confirmation do not match.");
      setLoading(false);
      return;
    }

    const token =
      localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!token) {
      setErrorMsg("Session expired. Please sign in again.");
      setLoading(false);
      return;
    }

    try {
      const payload: Record<string, any> = {
        name,
        phone,
        address,
        image: avatarUrl,
      };
      if (password) payload.password = password;

      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        setSuccessMsg("Profile updated successfully.");
        onUpdateCurrentUser(data.user);
        const storedUser = localStorage.getItem("januzen_user");
        if (storedUser) {
          localStorage.setItem("januzen_user", JSON.stringify(data.user));
        } else {
          sessionStorage.setItem("januzen_user", JSON.stringify(data.user));
        }
        setPassword("");
        setConfirmPassword("");
      } else {
        setErrorMsg(data.error || "Unable to save profile changes.");
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleRemoveWishlist = async (
    productId: string,
    productType: "stationery" | "levra"
  ) => {
    const token =
      localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!token) return;
    try {
      const res = await fetch("/api/wishlist/toggle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId, productType }),
      });
      if (res.ok) {
        setWishlistItems((prev) => prev.filter((item) => item.productId !== productId));
        setSuccessMsg("Removed from your wishlist.");
        setTimeout(() => setSuccessMsg(""), 3000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDirectToCheckout = (product: Product) => {
    if (onAddToBag) {
      onAddToBag(product, 1);
      onNavigate("checkout");
    }
  };

  const handlePurchaseWholeBag = () => {
    const wishProducts = catalogProducts.filter((p) =>
      wishlistItems.some((w) => w.productId === p.id)
    );
    const purchasable = wishProducts.filter((p) => (p.stockQuantity ?? p.stock) > 0);
    if (purchasable.length === 0) {
      setErrorMsg("No in-stock wishlist items available.");
      setTimeout(() => setErrorMsg(""), 3000);
      return;
    }
    if (onAddToBag) {
      purchasable.forEach((p) => onAddToBag(p, 1));
      setSuccessMsg(`Added ${purchasable.length} items to your cart.`);
      setTimeout(() => setSuccessMsg(""), 3000);
      onNavigate("cart");
    }
  };

  const wishlistedProductsInView = catalogProducts.filter((p) =>
    wishlistItems.some((w) => w.productId === p.id)
  );

  const inputClass =
    "w-full rounded-lg border border-line bg-canvas py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-line pb-4">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Store
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-primary">
          My Account
        </span>
      </div>

      {/* Tabs */}
      <div className="flex gap-6 border-b border-line">
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`cursor-pointer border-b-2 pb-3 text-sm font-semibold transition-colors ${
            activeTab === "settings"
              ? "border-primary text-primary"
              : "border-transparent text-muted hover:text-ink"
          }`}
        >
          Profile Settings
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("wishlist")}
          className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold transition-colors ${
            activeTab === "wishlist"
              ? "border-primary text-primary"
              : "border-transparent text-muted hover:text-ink"
          }`}
        >
          <Heart className={`h-4 w-4 ${activeTab === "wishlist" ? "fill-sale text-sale" : ""}`} />
          <span>Wishlist ({wishlistItems.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("rewards")}
          className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold transition-colors ${
            activeTab === "rewards"
              ? "border-primary text-primary"
              : "border-transparent text-muted hover:text-ink"
          }`}
        >
          <Award className="h-4 w-4" />
          <span>Rewards{rewardState ? ` (${rewardState.balance})` : ""}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Left Column: Summary & Avatar */}
        <div className="space-y-5">
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 text-center">
            <div className="group relative mx-auto h-24 w-24 overflow-hidden rounded-full border-4 border-canvas shadow-sm">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-primary font-display text-2xl font-bold uppercase text-primary-fg">
                  {(name || "JZ").substring(0, 2)}
                </div>
              )}
              <label
                htmlFor="avatar-file-upload"
                className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-1 bg-black/55 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100"
              >
                <Camera className="h-4 w-4" />
                <span>Upload</span>
              </label>
              <input
                id="avatar-file-upload"
                type="file"
                accept="image/*"
                onChange={handleLocalImageUpload}
                className="hidden"
              />
            </div>

            <div>
              <h2 className="font-display text-base font-bold text-ink">
                {name || "Januzen Customer"}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-muted">
                {currentUser.role === "admin" ? "Administrator" : "Customer Account"}
              </p>
            </div>

            <div className="space-y-2 border-t border-line pt-3 text-left text-xs text-muted">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{currentUser.email}</span>
              </div>
              {phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate tabular-nums">{phone}</span>
                </div>
              )}
            </div>
          </div>

          {/* Avatar Presets */}
          <div className="space-y-3 rounded-2xl border border-line bg-surface p-5">
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                Avatar Presets
              </span>
              <p className="mt-0.5 text-[11px] text-muted">
                Choose a preset or paste an image URL below.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {AVATAR_PRESETS.map((preset, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setAvatarUrl(preset.url)}
                  title={preset.name}
                  className={`h-12 cursor-pointer overflow-hidden rounded-lg border-2 transition-all ${
                    avatarUrl === preset.url
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-line hover:border-primary/40"
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>

            <div className="space-y-1 border-t border-line pt-3">
              <label className="block text-[11px] font-medium text-muted">Image URL</label>
              <div className="relative">
                <ImageIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="url"
                  placeholder="https://..."
                  value={avatarUrl.startsWith("data:") ? "" : avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="w-full rounded-lg border border-line bg-canvas py-1.5 pl-8 pr-2 text-xs text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="md:col-span-2">
          {activeTab === "settings" ? (
            <form
              onSubmit={handleProfileSubmit}
              className="space-y-6 rounded-2xl border border-line bg-surface p-6 sm:p-8"
            >
              <div className="border-b border-line pb-4">
                <h2 className="font-display text-lg font-bold text-ink">Account Details</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Keep your contact and delivery information up to date.
                </p>
              </div>

              {successMsg && (
                <div className="rounded-xl border border-success/25 bg-success-soft p-3.5 text-xs font-medium text-success">
                  {successMsg}
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-sale/30 bg-sale-soft p-3.5 text-xs font-medium text-sale">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">Full Name</label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">Phone Number</label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink">
                    Default Delivery Address
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                    <textarea
                      rows={3}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full rounded-lg border border-line bg-canvas py-2.5 pl-9 pr-3 text-sm leading-relaxed text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                    />
                  </div>
                </div>
              </div>

              {/* Password Update */}
              <div className="space-y-4 border-t border-line pt-5">
                <div>
                  <h3 className="font-display text-sm font-bold text-ink">
                    Change Password (Optional)
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Leave blank to keep your current password.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">New Password</label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Min. 6 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg border border-line bg-canvas py-2.5 pl-9 pr-9 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-muted hover:text-ink"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Push Alerts */}
              <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-line bg-canvas p-4 sm:flex-row sm:items-center">
                <div className="text-xs">
                  <div className="font-semibold text-ink">Order &amp; Offer Alerts</div>
                  {notifPerm === "denied" && (
                    <span className="text-sale">Blocked in browser settings.</span>
                  )}
                  {notifPerm === "granted" && (
                    <span className="text-success">Notifications enabled on this device.</span>
                  )}
                  {notifPerm === "default" && (
                    <span className="text-muted">Not enabled on this device yet.</span>
                  )}
                  {notifPerm === "unsupported" && (
                    <span className="text-muted">Not supported in this browser.</span>
                  )}
                </div>
                {notifPerm === "default" && (
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== "undefined" && "Notification" in window) {
                        Notification.requestPermission().then((p) => {
                          setNotifPerm(p);
                          if (p === "granted") {
                            import("../lib/push").then(({ subscribeToPush }) => {
                              subscribeToPush(currentUser?.id || undefined);
                            });
                          }
                        });
                      }
                    }}
                    className="shrink-0 cursor-pointer rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
                  >
                    Enable Alerts
                  </button>
                )}
              </div>

              <div className="flex items-center justify-end border-t border-line pt-5">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {loading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          ) : activeTab === "rewards" ? (
            <div className="space-y-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
              <div className="border-b border-line pb-4">
                <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  JANUZEN Rewards
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Track your loyalty points balance and immutable calculation snapshots per order.
                </p>
              </div>
              {rewardLoading && !rewardState ? (
                <p className="text-xs text-muted">Loading rewards summary...</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-line bg-canvas p-3.5">
                      <span className="text-[10px] font-semibold uppercase text-muted">Available</span>
                      <span className="block font-display text-2xl font-bold text-primary tabular-nums mt-0.5">
                        {rewardState?.balance || 0}
                      </span>
                    </div>
                    <div className="rounded-xl border border-line bg-canvas p-3.5">
                      <span className="text-[10px] font-semibold uppercase text-muted">Value (₹)</span>
                      <span className="block font-display text-2xl font-bold text-ink tabular-nums mt-0.5">
                        ₹{(rewardState?.balanceValueInr || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-line bg-canvas p-3.5">
                      <span className="text-[10px] font-semibold uppercase text-muted">Earned</span>
                      <span className="block font-display text-xl font-bold text-success tabular-nums mt-1">
                        +{rewardState?.lifetimeEarned || 0}
                      </span>
                    </div>
                    <div className="rounded-xl border border-line bg-canvas p-3.5">
                      <span className="text-[10px] font-semibold uppercase text-muted">Redeemed</span>
                      <span className="block font-display text-xl font-bold text-ink tabular-nums mt-1">
                        {rewardState?.lifetimeRedeemed || 0}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                      Points History
                    </h3>
                    {!rewardState?.transactions?.length ? (
                      <p className="rounded-xl border border-dashed border-line p-5 text-center text-xs text-muted">
                        No reward transactions yet. Eligible orders earn points automatically at checkout.
                      </p>
                    ) : (
                      <div className="divide-y divide-line rounded-xl border border-line">
                        {rewardState.transactions.map((tx) => (
                          <div key={tx.id} className="flex items-center justify-between gap-3 p-3.5 text-xs">
                            <div className="min-w-0">
                              <span className="block font-semibold text-ink">{tx.description}</span>
                              <span className="text-[11px] text-muted">
                                {new Date(tx.createdAt).toLocaleString("en-IN")}
                                {tx.metadata?.ruleSnapshot?.defaultBasis
                                  ? ` · ${BASIS_LABELS[tx.metadata.ruleSnapshot.defaultBasis]}`
                                  : ""}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 font-mono font-bold tabular-nums ${
                                tx.points >= 0 ? "text-success" : "text-sale"
                              }`}
                            >
                              {tx.points > 0 ? `+${tx.points}` : tx.points} pts
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">Saved Wishlist</h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Save items for later or move them straight into your cart.
                  </p>
                </div>
                {wishlistedProductsInView.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePurchaseWholeBag}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary-soft px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-fg"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Add All to Cart
                  </button>
                )}
              </div>

              {successMsg && (
                <div className="rounded-xl border border-success/25 bg-success-soft p-3.5 text-xs font-medium text-success">
                  {successMsg}
                </div>
              )}

              {wishlistLoading ? (
                <div className="py-16 text-center text-xs text-muted">
                  <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-line border-t-primary" />
                  Loading wishlist...
                </div>
              ) : wishlistedProductsInView.length === 0 ? (
                <div className="space-y-3 py-14 text-center">
                  <HeartOff className="mx-auto h-10 w-10 text-muted/50" />
                  <h3 className="font-display text-base font-semibold text-ink">
                    Your wishlist is empty
                  </h3>
                  <p className="mx-auto max-w-xs text-xs text-muted">
                    Explore JA Stationery and Levra Essentials to save products you love.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate("home")}
                    className="mt-1 cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
                  >
                    Browse Products
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {wishlistedProductsInView.map((product) => {
                    const stockVal = product.stockQuantity ?? product.stock;
                    const isOutOfStock = stockVal <= 0;
                    const isLowStock = !isOutOfStock && stockVal <= (product.lowStockThreshold ?? 5);

                    return (
                      <div
                        key={product.id}
                        className="flex flex-col justify-between rounded-xl border border-line bg-canvas p-4 transition-colors hover:border-primary/35"
                      >
                        <div className="flex gap-3">
                          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-surface-muted">
                            <img
                              src={product.image}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                            {isOutOfStock && (
                              <div className="absolute inset-0 flex items-center justify-center bg-surface/85 text-[9px] font-bold text-sale">
                                Sold out
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <span className="block text-[11px] font-medium text-primary">
                              {product.shop === "stationery" ? "JA Stationery" : "Levra Essentials"}
                            </span>
                            <h4
                              onClick={() =>
                                onNavigate("product-detail", { productId: product.id })
                              }
                              className="line-clamp-2 cursor-pointer font-display text-xs font-semibold text-ink hover:text-primary"
                            >
                              {product.name}
                            </h4>
                            <div className="flex items-center gap-2">
                              <span className="font-display text-sm font-bold text-ink tabular-nums">
                                ₹{product.price.toFixed(2)}
                              </span>
                              {isLowStock && (
                                <span className="text-[11px] font-medium text-accent">
                                  Only {stockVal} left
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3">
                          <button
                            type="button"
                            onClick={() => handleRemoveWishlist(product.id, product.shop)}
                            className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-line bg-surface py-1.5 text-xs font-semibold text-muted transition-colors hover:border-sale/40 hover:text-sale"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDirectToCheckout(product)}
                            disabled={isOutOfStock}
                            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                              isOutOfStock
                                ? "cursor-not-allowed bg-surface-muted text-muted"
                                : "cursor-pointer bg-primary text-primary-fg hover:bg-primary-hover"
                            }`}
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                            Buy Now
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
