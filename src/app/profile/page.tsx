"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Lock,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import type { PermRow } from "@/lib/rbac";

export default function ProfilePage() {
  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("");
  const [department, setDepartment] = useState("");
  const [manager, setManager] = useState("");
  const [accessScope, setAccessScope] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata (IST +05:30)");
  const [currency, setCurrency] = useState("INR (₹)");
  const [mfaEnabled, setMfaEnabled] = useState(true);
  const [permissions, setPermissions] = useState<PermRow[]>([]);
  const [newPassword, setNewPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [notifs, setNotifs] = useState({
    inApp: true,
    email: true,
    whatsapp: true,
    weeklyDigest: false,
  });

  const [sessions, setSessions] = useState([
    { id: "SES-1", device: "Current Browser Session", ip: "Active Tenant", lastActive: "Active now" },
  ]);

  function notify(msg: string) {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(null), 2600);
  }

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated && d?.user) {
          const u = d.user;
          setUserId(u.id ?? "");
          setName(u.name ?? "");
          setEmail(u.email ?? "");
          setPhone(u.phone ?? "");
          setRole(u.role ?? "");
          setDepartment(u.department ?? "");
          setManager(u.manager ?? "None");
          setAccessScope(u.accessScope ?? "Assigned Clients Only");
          setEmergencyName(u.emergencyContactName ?? "");
          setEmergencyPhone(u.emergencyContactNumber ?? "");
          setMfaEnabled(Boolean(u.mfa));
        }
        if (Array.isArray(d?.permissions)) {
          setPermissions(d.permissions);
        }
      })
      .catch(() => {});
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          emergencyContactName: emergencyName.trim(),
          emergencyContactNumber: emergencyPhone.trim(),
          mfa: mfaEnabled,
        }),
      });
      if (res.ok) {
        notify("Profile updated & saved to database.");
      } else {
        const err = await res.json().catch(() => ({}));
        notify(err.error ?? "Failed to update profile.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdatePassword() {
    if (!userId || !newPassword.trim()) {
      notify("Enter a new password first.");
      return;
    }
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword.trim() }),
    });
    if (res.ok) {
      setNewPassword("");
      setShowPass(false);
      notify("Your password has been updated in database.");
    } else {
      const err = await res.json().catch(() => ({}));
      notify(err.error ?? "Password update failed.");
    }
  }

  const initials = (name || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {savedMsg && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-brand-green/30 bg-surface px-4 py-2.5 text-xs font-semibold text-brand-teal shadow-xl dark:text-brand-green">
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </div>
      )}

      {/* Profile Header */}
      <div className="relative overflow-hidden rounded-2xl border border-surface-border bg-surface p-6">
        <div className="nova-gradient absolute inset-x-0 top-0 h-1" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="nova-gradient flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-sm">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold">{name || "Loading..."}</h1>
                {role && (
                  <span className="rounded-full bg-brand-green/15 px-2.5 py-0.5 text-[11px] font-semibold text-brand-teal dark:text-brand-green">
                    {role}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted">
                {department || "Workspace Member"} · ID: {userId || "—"} · Scope: {accessScope || "—"}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand-green/30 bg-brand-green/10 px-3 py-1.5 text-xs font-semibold text-brand-teal dark:text-brand-green">
            <ShieldCheck className="h-4 w-4" />
            {mfaEnabled ? "MFA Protected" : "Standard Auth"}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Personal & Work Details */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-surface-border bg-surface p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <User className="h-4 w-4 text-brand-primary" />
            Personal &amp; Workspace Details
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Work Email</label>
              <input
                type="email"
                value={email}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-surface-border bg-background/60 px-3 py-2 text-sm text-muted"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Phone / WhatsApp</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Role &amp; Department</label>
              <input
                value={`${role}${department ? ` · ${department}` : ""}`}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-surface-border bg-background/60 px-3 py-2 text-sm text-muted"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Emergency Contact Name</label>
              <input
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="e.g. Family / Backup Contact"
                className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Emergency Contact Number</label>
              <input
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="+91 98000 00000"
                className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Reporting Manager</label>
              <input
                value={manager || "None"}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-surface-border bg-background/60 px-3 py-2 text-sm text-muted"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option>Asia/Kolkata (IST +05:30)</option>
                <option>Asia/Dubai (GST +04:00)</option>
                <option>America/New_York (EST -05:00)</option>
                <option>Europe/London (GMT +00:00)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Default Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option>INR (₹)</option>
                <option>USD ($)</option>
                <option>AED (د.إ)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving || !userId}
              className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>

        {/* Security & Notification Preferences */}
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-4 rounded-2xl border border-surface-border bg-surface p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Lock className="h-4 w-4 text-brand-primary" />
              Security &amp; Password Management
            </div>

            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-background/60 p-3.5">
              <div>
                <p className="text-xs font-semibold">Authenticator App (2FA)</p>
                <p className="text-[11px] text-muted">Required for Vault &amp; Finance</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMfaEnabled((v) => !v);
                  notify(`2FA ${!mfaEnabled ? "enabled" : "disabled"} (click Save Changes).`);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  mfaEnabled
                    ? "bg-brand-green/15 text-brand-teal dark:text-brand-green"
                    : "bg-surface-border text-muted"
                }`}
              >
                {mfaEnabled ? "Enabled" : "Disabled"}
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-muted">New Password</label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password..."
                  className="w-full rounded-xl border border-surface-border bg-background py-2 pr-10 pl-3 font-mono text-xs focus:border-brand-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-muted hover:text-foreground"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleUpdatePassword}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-surface-border py-2 text-xs font-semibold hover:border-brand-primary"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Update Password
              </button>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-surface-border bg-surface p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Bell className="h-4 w-4 text-brand-green" />
              Notification Channels
            </div>
            {(
              [
                { key: "inApp", label: "In-App Real-Time Alerts" },
                { key: "email", label: "Email Notifications" },
                { key: "whatsapp", label: "WhatsApp Urgent Alerts" },
                { key: "weeklyDigest", label: "Weekly Executive Digest" },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setNotifs((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                }
                className="flex w-full items-center justify-between rounded-xl border border-surface-border bg-background/60 px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium">{item.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    notifs[item.key]
                      ? "bg-brand-green/15 text-brand-teal dark:text-brand-green"
                      : "bg-surface-border text-muted"
                  }`}
                >
                  {notifs[item.key] ? "On" : "Off"}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Role Permissions Summary */}
      {permissions.length > 0 && (
        <div className="rounded-2xl border border-surface-border bg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-brand-primary" />
              My Role Permissions ({role})
            </div>
            <span className="text-[11px] text-muted">Data Scope: {accessScope}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {permissions.map((p) => (
              <div
                key={p.module}
                className="rounded-xl border border-surface-border bg-background/60 p-3 text-xs"
              >
                <p className="font-semibold text-foreground">{p.module}</p>
                <p className="mt-1 text-[11px] text-muted">
                  {[
                    p.view && "View",
                    p.create && "Create",
                    p.edit && "Edit",
                    p.approve && "Approve",
                    p.del && "Delete",
                    p.exp && "Export",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No Access"}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Sessions */}
      <div className="rounded-2xl border border-surface-border bg-surface p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Laptop className="h-4 w-4 text-brand-primary" />
          Active Login Sessions
        </div>
        <div className="divide-y divide-surface-border">
          {sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
              <div>
                <p className="font-semibold text-foreground">{s.device}</p>
                <p className="text-[11px] text-muted">
                  IP: {s.ip} · {s.lastActive}
                </p>
              </div>
              {s.lastActive === "Active now" ? (
                <span className="rounded-full bg-brand-green/15 px-2.5 py-0.5 text-[10px] font-semibold text-brand-teal dark:text-brand-green">
                  Current Session
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSessions((prev) => prev.filter((x) => x.id !== s.id));
                    notify(`Revoked session ${s.id}.`);
                  }}
                  className="rounded-lg border border-surface-border px-2.5 py-1 text-[11px] font-medium text-rose-500 hover:border-rose-400"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
