import React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Shield,
  ShieldAlert,
  UserPlus,
  XCircle,
} from "lucide-react";
import type { AdminInvitation, User } from "../../types";
import { getSupabaseAccessToken } from "../../lib/supabase";

interface AdminAccessPanelProps {
  currentUser: User | null;
  onAdminsChanged?: () => void;
}

export default function AdminAccessPanel({ currentUser, onAdminsChanged }: AdminAccessPanelProps) {
  const [admins, setAdmins] = React.useState<User[]>([]);
  const [invitations, setInvitations] = React.useState<AdminInvitation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");

  // Create invitation form
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [invitePhone, setInvitePhone] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"admin" | "superadmin">("admin");
  const [createdLink, setCreatedLink] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Promote existing verified user
  const [promoteEmail, setPromoteEmail] = React.useState("");
  const [promoteRole, setPromoteRole] = React.useState<"admin" | "superadmin">("admin");

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = await getSupabaseAccessToken();
      if (!token) return;
      const res = await fetch("/api/superadmin/admins", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not load admin access records.");
        return;
      }
      setAdmins(data.admins || []);
      setInvitations(data.invitations || []);
    } catch {
      setError("Network error while loading admin access records.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setCreatedLink("");
    setSubmitting(true);
    try {
      const token = await getSupabaseAccessToken();
      const res = await fetch("/api/superadmin/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          phone: invitePhone.trim(),
          role: inviteRole,
          expiresInHours: 48,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to create invitation.");
        return;
      }
      setCreatedLink(data.inviteLink || "");
      setSuccess(data.message || "Invitation created.");
      setInviteEmail("");
      setInvitePhone("");
      await loadData();
    } catch {
      setError("Network error while creating invitation.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePromoteExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const token = await getSupabaseAccessToken();
      const res = await fetch("/api/superadmin/admins", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: promoteEmail.trim(), role: promoteRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to promote user.");
        return;
      }
      setSuccess(data.message || "User promoted.");
      setPromoteEmail("");
      await loadData();
      onAdminsChanged?.();
    } catch {
      setError("Network error while promoting account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeInvite = async (id: string) => {
    setError("");
    setSuccess("");
    try {
      const token = await getSupabaseAccessToken();
      const res = await fetch(`/api/superadmin/invitations/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to revoke invitation.");
        return;
      }
      setSuccess("Invitation revoked.");
      await loadData();
    } catch {
      setError("Network error revoking invitation.");
    }
  };

  const handleStatusToggle = async (target: User) => {
    setError("");
    setSuccess("");
    const nextStatus = target.accountStatus === "suspended" ? "active" : "suspended";
    try {
      const token = await getSupabaseAccessToken();
      const res = await fetch(`/api/superadmin/admins/${target.id}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not update status.");
        return;
      }
      setSuccess(data.message || "Status updated.");
      await loadData();
      onAdminsChanged?.();
    } catch {
      setError("Network error updating admin status.");
    }
  };

  const handleRoleChange = async (target: User, role: "customer" | "admin" | "superadmin") => {
    setError("");
    setSuccess("");
    try {
      const token = await getSupabaseAccessToken();
      const res = await fetch(`/api/superadmin/admins/${target.id}/role`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not update role.");
        return;
      }
      setSuccess(data.message || "Role updated.");
      await loadData();
      onAdminsChanged?.();
    } catch {
      setError("Network error updating admin role.");
    }
  };

  const handleCopy = async () => {
    if (!createdLink) return;
    try {
      await navigator.clipboard.writeText(createdLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="bg-surface border border-line rounded-2xl p-6 shadow-xs space-y-6">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div>
          <h3 className="font-display text-lg font-bold text-ink flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Administrator Access & Invitations
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Superadmin-only controls. Invitations are single-use, expire in 48 hours, and require verified email and mobile OTP.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-sale-soft border border-sale/25 text-sale text-xs flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 rounded-xl bg-success-soft border border-success/25 text-success text-xs flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {createdLink && (
        <div className="p-4 rounded-xl bg-primary-soft border border-primary/25 space-y-2">
          <p className="text-xs font-semibold text-ink">
            One-time invitation link (shown once — copy and send securely):
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={createdLink}
              className="flex-1 px-3 py-2 text-xs font-mono bg-surface border border-line rounded-lg text-ink"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg bg-primary text-primary-fg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Invite new admin */}
        <form onSubmit={handleCreateInvite} className="space-y-3 p-4 rounded-xl border border-line bg-canvas/40">
          <h4 className="text-sm font-bold text-ink flex items-center gap-1.5">
            <KeyRound className="h-4 w-4 text-primary" />
            Invite New Administrator
          </h4>
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="staff@januzen.com"
            className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-ink"
          />
          <input
            type="tel"
            required
            value={invitePhone}
            onChange={(e) => setInvitePhone(e.target.value)}
            placeholder="+91 9876543210"
            className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-ink tabular-nums"
          />
          <div className="flex gap-2">
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value === "superadmin" ? "superadmin" : "admin")}
              className="flex-1 px-3 py-2 rounded-lg border border-line bg-surface text-xs text-ink"
            >
              <option value="admin">Admin</option>
              <option value="superadmin">Superadmin</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-fg text-xs font-semibold cursor-pointer disabled:opacity-55"
            >
              Generate Link
            </button>
          </div>
        </form>

        {/* Promote existing verified account */}
        <form onSubmit={handlePromoteExisting} className="space-y-3 p-4 rounded-xl border border-line bg-canvas/40">
          <h4 className="text-sm font-bold text-ink flex items-center gap-1.5">
            <UserPlus className="h-4 w-4 text-primary" />
            Promote Existing Verified User
          </h4>
          <p className="text-[11px] text-muted">
            User must already be signed in via Supabase with a verified mobile number. Their account ID and history stay intact.
          </p>
          <input
            type="email"
            required
            value={promoteEmail}
            onChange={(e) => setPromoteEmail(e.target.value)}
            placeholder="existing.user@januzen.com"
            className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-ink"
          />
          <div className="flex gap-2">
            <select
              value={promoteRole}
              onChange={(e) => setPromoteRole(e.target.value === "superadmin" ? "superadmin" : "admin")}
              className="flex-1 px-3 py-2 rounded-lg border border-line bg-surface text-xs text-ink"
            >
              <option value="admin">Admin</option>
              <option value="superadmin">Superadmin</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-primary-fg text-xs font-semibold cursor-pointer disabled:opacity-55"
            >
              Grant Access
            </button>
          </div>
        </form>
      </div>

      {/* Active admins list */}
      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-muted uppercase tracking-wide">
          Active Administrators ({admins.length})
        </h4>
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-muted py-4">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading administrator accounts...
          </div>
        ) : (
          <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
            {admins.map((a) => {
              const isSelf = a.id === currentUser?.id;
              return (
                <div key={a.id} className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs bg-surface">
                  <div>
                    <div className="font-semibold text-ink">
                      {a.name} {isSelf && <span className="text-muted font-normal">(You)</span>}
                    </div>
                    <div className="text-muted tabular-nums">
                      {a.email} · {a.phone || "No phone"} ·{" "}
                      {a.phoneVerified ? "Phone verified" : "Phone unverified"} ·{" "}
                      {a.accountStatus || "unknown"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      disabled={isSelf}
                      value={a.role}
                      onChange={(e) => handleRoleChange(a, e.target.value as any)}
                      className="px-2 py-1 rounded-md border border-line bg-canvas text-xs text-ink disabled:opacity-60"
                    >
                      <option value="admin">Admin</option>
                      <option value="superadmin">Superadmin</option>
                      <option value="customer">Demote to Customer</option>
                    </select>
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() => handleStatusToggle(a)}
                      className="px-2.5 py-1 rounded-md border border-line text-xs font-medium hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
                    >
                      {a.accountStatus === "suspended" ? "Reactivate" : "Suspend"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending / past invitations */}
      {invitations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-muted uppercase tracking-wide">
            Invitations ({invitations.length})
          </h4>
          <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
            {invitations.map((inv) => (
              <div key={inv.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-surface">
                <div>
                  <span className="font-semibold text-ink">{inv.email}</span>{" "}
                  <span className="text-muted tabular-nums">
                    · {inv.phone} · {inv.role} · {inv.status}
                  </span>
                  <div className="text-[11px] text-muted tabular-nums">
                    Expires {new Date(inv.expiresAt).toLocaleString()}
                  </div>
                </div>
                {inv.status === "pending" && (
                  <button
                    type="button"
                    onClick={() => handleRevokeInvite(inv.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-sale/30 text-sale hover:bg-sale-soft text-xs font-medium cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
