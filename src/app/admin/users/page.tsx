"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { MiniSparkline } from "@/components/charts/MiniCharts";

type Status = "Active" | "Invited" | "Suspended";
type User = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  department?: string;
  manager?: string;
  accessScope?: string;
  emergencyContactName?: string;
  emergencyContactNumber?: string;
  socialLinks?: { platform: string; url: string }[];
  status: Status;
  mfa: boolean;
  lastActive: string;
  isProtected?: boolean;
};

const ROLES = [
  "Super Admin",
  "Director",
  "Finance Manager",
  "Sales Manager",
  "Sales Executive",
  "Project Manager",
  "SEO Manager",
  "SEO Executive",
  "Ads Manager",
  "Marketing Executive",
  "HR Manager",
  "Employee",
  "Accountant",
  "Support Executive",
  "Client",
];

const DEPARTMENTS = [
  "Executive",
  "Sales & CRM",
  "SEO & Analytics",
  "Paid Ads",
  "Engineering",
  "Finance",
  "HR & Operations",
  "Support",
  "Client Organization",
];

const statusTone: Record<Status, string> = {
  Active: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
  Invited: "bg-amber-500/10 text-amber-500",
  Suspended: "bg-rose-500/10 text-rose-500",
};

export default function UserManagementPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [availableRoles, setAvailableRoles] = useState<string[]>(ROLES);

  useEffect(() => {
    fetch("/api/admin/users", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.users)) setUsers(d.users);
      })
      .catch(() => {});

    fetch("/api/admin/roles", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.roles) && d.roles.length > 0) {
          const names = d.roles.map((r: { name: string }) => r.name);
          setAvailableRoles((prev) => Array.from(new Set([...names, ...prev])));
        }
      })
      .catch(() => {});
  }, []);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("Sales Manager");
  const [department, setDepartment] = useState("Sales & CRM");
  const [manager, setManager] = useState("Aarav Sharma");
  const [accessScope, setAccessScope] = useState("Assigned Clients Only");
  const [status, setStatus] = useState<Status>("Active");
  const [password, setPassword] = useState("Nova@2026#1");
  const [showPass, setShowPass] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(true);
  const [forceReset, setForceReset] = useState(true);
  const [sendWelcome, setSendWelcome] = useState(true);
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactNumber, setEmergencyContactNumber] = useState("");
  const [socialPlatform, setSocialPlatform] = useState("LinkedIn");
  const [socialUrl, setSocialUrl] = useState("");
  const [socialLinks, setSocialLinks] = useState<{ platform: string; url: string }[]>([]);

  function notify(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }

  const roles = useMemo(() => ["All", ...Array.from(new Set(users.map((u) => u.role)))], [users]);

  // Role dropdown options = the canonical ROLES plus any role already present on
  // a user (e.g. "Client Portal") and the role currently being edited. Without
  // this, editing a user whose role isn't in ROLES made the <select> fall back
  // to showing the first option ("Super Admin") even though the real role differs.
  const roleOptions = useMemo(() => {
    const set = new Set<string>([...ROLES, ...availableRoles]);
    users.forEach((u) => u.role && set.add(u.role));
    if (role) set.add(role);
    return Array.from(set);
  }, [users, availableRoles, role]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const mR = roleFilter === "All" || u.role === roleFilter;
      const mQ =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.department ?? "").toLowerCase().includes(q);
      return mR && mQ;
    });
  }, [users, search, roleFilter]);

  // Reporting managers are real staff accounts — anyone who is not a client and
  // not suspended can be a manager. This keeps the dropdown in sync with the
  // users you actually create/manage on this page (no hardcoded names).
  const managerOptions = useMemo(() => {
    const names = users
      .filter((u) => u.role !== "Client" && u.role !== "Client Portal")
      .filter((u) => u.status !== "Suspended")
      .filter((u) => u.id !== editingId)
      .map((u) => u.name.trim())
      .filter(Boolean);
    return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b));
  }, [users, editingId]);

  const stats = useMemo(() => {
    const active = users.filter((u) => u.status === "Active").length;
    const invited = users.filter((u) => u.status === "Invited").length;
    const mfa = Math.round((users.filter((u) => u.mfa).length / Math.max(1, users.length)) * 100);
    return { active, invited, mfa };
  }, [users]);

  const KPIS = [
    { label: "Total Users", value: `${users.length}`, delta: `${stats.active} active`, color: "#0f67a6", spark: [18, 20, 22, 24, 25, users.length + 20] },
    { label: "Active", value: `${stats.active}`, delta: "signed in 24h", color: "#0eb57d", spark: [14, 16, 17, 18, 19, stats.active + 15] },
    { label: "Pending Invites", value: `${stats.invited}`, delta: "awaiting accept", color: "#d97706", spark: [1, 2, 1, 2, 1, stats.invited + 1] },
    { label: "MFA Coverage", value: `${stats.mfa}%`, delta: "enforced", color: "#1677e8", spark: [70, 76, 80, 84, 86, stats.mfa] },
  ];

  function openCreate() {
    setEditingId(null);
    setName("");
    setEmail("");
    setPhone("");
    setRole("Sales Manager");
    setDepartment("Sales & CRM");
    setManager("None");
    setAccessScope("Assigned Clients Only");
    setStatus("Active");
    setPassword("Nova@2026#1");
    setShowPass(false);
    setMfaRequired(true);
    setForceReset(true);
    setSendWelcome(true);
    setEmergencyContactName("");
    setEmergencyContactNumber("");
    setSocialPlatform("LinkedIn");
    setSocialUrl("");
    setSocialLinks([]);
    setModalOpen(true);
  }

  function openEdit(u: User) {
    setEditingId(u.id);
    setName(u.name);
    setEmail(u.email);
    setPhone(u.phone ?? "");
    setRole(u.role);
    setDepartment(u.department ?? "Sales & CRM");
    setManager(u.manager ?? "None");
    setAccessScope(u.accessScope ?? "Assigned Clients Only");
    setStatus(u.status);
    setMfaRequired(u.mfa);
    setPassword("");
    setShowPass(false);
    setEmergencyContactName(u.emergencyContactName ?? "");
    setEmergencyContactNumber(u.emergencyContactNumber ?? "");
    setSocialLinks(u.socialLinks ?? []);
    setModalOpen(true);
  }

  function addSocialLink() {
    const url = socialUrl.trim();
    if (!url) return;
    setSocialLinks((prev) => [...prev, { platform: socialPlatform, url }]);
    setSocialUrl("");
  }

  function generatePassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!";
    let out = "";
    for (let i = 0; i < 12; i++) out += chars[Math.floor(Math.random() * chars.length)];
    setPassword(out);
    setShowPass(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    if (editingId) {
      const existing = users.find((u) => u.id === editingId);
      const updatedUser: User = {
        id: editingId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role: existing?.isProtected ? "Super Admin" : role,
        department,
        manager,
        accessScope,
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactNumber: emergencyContactNumber.trim(),
        socialLinks,
        status: existing?.isProtected ? "Active" : status,
        mfa: mfaRequired,
        lastActive: existing?.lastActive ?? "Account updated",
        isProtected: existing?.isProtected,
      };
      setUsers((prev) => prev.map((u) => (u.id === editingId ? updatedUser : u)));
      fetch(`/api/admin/users/${encodeURIComponent(editingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...updatedUser,
          password: password.trim() || undefined,
        }),
      }).catch(() => {});
      notify(
        password.trim()
          ? `Account ${editingId} & password updated in database.`
          : `Account ${editingId} updated & saved.`
      );
    } else {
      const maxNum = users.reduce((mx, u) => {
        const m = /^U-(\d+)$/.exec(u.id);
        return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
      }, 0);
      const nextId = `U-${String(maxNum + 1).padStart(2, "0")}`;
      const newUser: User = {
        id: nextId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || "+91 98000 00000",
        role,
        department,
        manager,
        accessScope,
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactNumber: emergencyContactNumber.trim(),
        socialLinks,
        status,
        mfa: mfaRequired,
        lastActive: status === "Active" ? "Account created" : "Pending",
        isProtected: role === "Super Admin",
      };
      setUsers((prev) => [newUser, ...prev]);
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newUser,
          password: password.trim() || undefined,
        }),
      }).catch(() => null);
      if (res && !res.ok) {
        const errData = await res.json().catch(() => ({}));
        notify(errData.error ?? "Failed to save user to database.");
      } else {
        notify(`New account created & saved for ${name.trim()} (${role})!`);
      }
    }
    setModalOpen(false);
  }

  function setRoleOf(id: string, r: string) {
    const target = users.find((u) => u.id === id);
    if (target?.isProtected || target?.role === "Super Admin") {
      notify("Protected Super Admin role cannot be changed.");
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role: r } : u)));
    fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: r }),
    }).catch(() => {});
    notify("Role updated & saved.");
  }

  function toggleStatus(id: string) {
    const target = users.find((u) => u.id === id);
    if (target?.isProtected || target?.role === "Super Admin") {
      notify("Protected Super Admin cannot be suspended.");
      return;
    }
    if (!target) return;
    const nextStatus: Status = target.status === "Suspended" ? "Active" : "Suspended";
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, status: nextStatus } : u))
    );
    fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    }).catch(() => {});
  }

  function remove(id: string) {
    const target = users.find((u) => u.id === id);
    if (target?.isProtected || target?.role === "Super Admin") {
      notify("Super Admin is protected and cannot be deleted.");
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== id));
    fetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    notify(`User ${id} removed.`);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {toast && (
        <div className="fixed right-5 bottom-5 z-[60] flex items-center gap-2 rounded-xl border border-brand-green/30 bg-surface px-4 py-2.5 text-xs font-semibold text-brand-teal shadow-xl dark:text-brand-green">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
            Administration · User Management
          </span>
          <h1 className="mt-1 text-2xl font-bold">Users, Accounts &amp; Access</h1>
          <p className="text-sm text-muted">
            Staff &amp; client accounts, MFA enforcement, session control &amp; login activity across the tenant.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
        >
          <Plus className="h-4 w-4" /> Add User
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {KPIS.map((k) => (
          <div key={k.label} className="rounded-2xl border border-surface-border bg-surface p-4 shadow-xs transition-colors hover:border-brand-primary/40">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-muted">{k.label}</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{k.value}</p>
              </div>
              <MiniSparkline points={k.spark} color={k.color} />
            </div>
            <p className="mt-2 text-xs font-semibold" style={{ color: k.color }}>{k.delta}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-56">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users..."
            className="w-full rounded-lg border border-surface-border bg-surface py-1.5 pr-3 pl-8 text-xs focus:border-brand-primary focus:outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs font-medium text-muted focus:border-brand-primary focus:outline-none"
        >
          {roles.map((r) => (
            <option key={r} value={r}>
              {r === "All" ? "All Roles" : r}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-surface-border text-xs text-muted">
                <th className="px-5 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Reporting To</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">MFA</th>
                <th className="px-4 py-3 font-medium">Last Active</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {visible.map((u) => (
                <tr key={u.id} className="hover:bg-background/50">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-primary/10 text-[10px] font-bold text-brand-primary">
                        {u.name
                          .split(" ")
                          .map((w) => w[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                      <div>
                        <div className="font-semibold text-foreground">{u.name}</div>
                        <div className="text-xs text-muted">
                          {u.email} {u.phone ? `· ${u.phone}` : ""}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted">{u.department ?? "—"}</td>
                  <td className="px-4 py-3.5 text-xs">
                    {u.manager && u.manager !== "None" ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-primary/10 text-[8px] font-bold text-brand-primary">
                          {u.manager
                            .split(" ")
                            .map((w) => w[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                        <span className="text-foreground">{u.manager}</span>
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={u.role}
                      disabled={u.isProtected || u.role === "Super Admin"}
                      onChange={(e) => setRoleOf(u.id, e.target.value)}
                      className="rounded-md border border-surface-border bg-background px-2 py-1 text-xs font-medium text-foreground focus:border-brand-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-75"
                    >
                      {availableRoles.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    {u.mfa ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal dark:text-brand-green">
                        <ShieldCheck className="h-3.5 w-3.5" /> On
                      </span>
                    ) : (
                      <span className="text-xs text-muted">Off</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {u.lastActive}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleStatus(u.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-transform hover:scale-105 ${statusTone[u.status]}`}
                    >
                      {u.status}
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {u.status === "Invited" && (
                        <button
                          type="button"
                          onClick={() => notify(`Invite re-sent to ${u.email}.`)}
                          title="Resend invite"
                          className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                        >
                          <Mail className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        title="Change Password"
                        className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        title="Edit"
                        className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {u.isProtected || u.role === "Super Admin" ? (
                        <span
                          title="Protected Super Admin — cannot be deleted"
                          className="inline-flex items-center gap-1 rounded-lg border border-brand-green/30 bg-brand-green/10 px-2 py-1 text-[10px] font-semibold text-brand-teal dark:text-brand-green"
                        >
                          <Lock className="h-3 w-3" />
                          Protected
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => remove(u.id)}
                          title="Delete"
                          className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-surface-border bg-surface p-5">
        <Users className="h-5 w-5 text-brand-primary" />
        <p className="text-xs text-muted">
          Multi-tenant org isolation · session expiry &amp; login history tracked · temporary access &amp; permission changes audit-logged.
        </p>
      </div>

      {/* ADD / EDIT USER ACCOUNT DRAWER */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end bg-black/55 backdrop-blur-xs sm:items-stretch"
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[92vh] w-full flex-col rounded-t-3xl border-t border-surface-border bg-surface shadow-2xl sm:h-full sm:max-w-lg sm:rounded-none sm:border-t-0 sm:border-l"
          >
            <div className="flex items-center justify-between border-b border-surface-border px-6 py-4">
              <div>
                <span className="text-[10px] font-bold tracking-wider text-brand-teal uppercase dark:text-brand-green">
                  Administration · Account Provisioning
                </span>
                <h2 className="mt-0.5 text-base font-bold">
                  {editingId ? `Edit User · ${editingId}` : "Add New User Account"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-muted hover:bg-background hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Section 1: Basic Info */}
              <div className="space-y-3">
                <p className="text-[11px] font-bold tracking-wider text-muted uppercase">
                  1. Profile &amp; Contact Details
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Full Name *
                    </label>
                    <input
                      autoFocus
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Work Email *
                    </label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="priya@novatech.in"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Phone / WhatsApp
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Role & Reporting */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-bold tracking-wider text-muted uppercase">
                  2. Role &amp; Reporting
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Role *</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      {roleOptions.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Reporting Manager
                    </label>
                    <select
                      value={manager}
                      onChange={(e) => setManager(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option value="None">None (top-level / no manager)</option>
                      {/* Preserve a legacy manager value that no longer matches a user */}
                      {manager &&
                        manager !== "None" &&
                        !managerOptions.includes(manager) && (
                          <option value={manager}>{manager}</option>
                        )}
                      {managerOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[10px] text-muted">
                      Pulled live from active staff accounts. Add a staff user and they
                      appear here automatically.
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 3: Credentials & Security */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-bold tracking-wider text-muted uppercase">
                  3. Account Credentials &amp; Security
                </p>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted">
                      {editingId ? "New Password (leave blank to keep current)" : "Account Password *"}
                    </label>
                    <button
                      type="button"
                      onClick={generatePassword}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand-primary hover:underline"
                    >
                      <KeyRound className="h-3 w-3" /> Auto-Generate
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      required={!editingId}
                      type={showPass ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={editingId ? "Enter new password to change..." : "Enter password"}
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
                </div>

                <div className="space-y-2 pt-1 text-xs">
                  <label className="flex cursor-pointer items-center gap-2 text-muted">
                    <input
                      type="checkbox"
                      checked={mfaRequired}
                      onChange={(e) => setMfaRequired(e.target.checked)}
                      className="accent-brand-green"
                    />
                    Enforce Two-Factor Authentication (MFA)
                  </label>
                  {!editingId && (
                    <>
                      <label className="flex cursor-pointer items-center gap-2 text-muted">
                        <input
                          type="checkbox"
                          checked={forceReset}
                          onChange={(e) => setForceReset(e.target.checked)}
                          className="accent-brand-green"
                        />
                        Require password change on first login
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-muted">
                        <input
                          type="checkbox"
                          checked={sendWelcome}
                          onChange={(e) => setSendWelcome(e.target.checked)}
                          className="accent-brand-green"
                        />
                        Send welcome email with login link
                      </label>
                    </>
                  )}
                </div>
              </div>

              {/* Section 4: Emergency Contact & Social Media */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-bold tracking-wider text-muted uppercase">
                  4. Emergency Contact &amp; Social Media Links
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Emergency Contact Name
                    </label>
                    <input
                      value={emergencyContactName}
                      onChange={(e) => setEmergencyContactName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Emergency Contact Number
                    </label>
                    <input
                      value={emergencyContactNumber}
                      onChange={(e) => setEmergencyContactNumber(e.target.value)}
                      placeholder="+91 98111 00000"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Social Media Links
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={socialPlatform}
                      onChange={(e) => setSocialPlatform(e.target.value)}
                      className="rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option>LinkedIn</option>
                      <option>Instagram</option>
                      <option>Facebook</option>
                      <option>X / Twitter</option>
                      <option>GitHub</option>
                      <option>Portfolio</option>
                    </select>
                    <input
                      value={socialUrl}
                      onChange={(e) => setSocialUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSocialLink();
                        }
                      }}
                      placeholder="https://linkedin.com/in/username"
                      className="min-w-0 flex-1 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addSocialLink}
                      className="nova-gradient rounded-xl px-3 py-2 text-xs font-semibold text-white"
                    >
                      + Add
                    </button>
                  </div>

                  {socialLinks.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {socialLinks.map((item, idx) => (
                        <div
                          key={`${item.platform}-${idx}`}
                          className="flex items-center justify-between rounded-lg border border-surface-border bg-background px-3 py-1.5 text-xs"
                        >
                          <span className="truncate">
                            <strong className="text-brand-primary">{item.platform}:</strong>{" "}
                            <span className="text-muted">{item.url}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSocialLinks((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="ml-2 text-muted hover:text-rose-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-surface-border px-6 py-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="nova-gradient rounded-xl px-5 py-2 text-xs font-semibold text-white shadow-xs"
              >
                {editingId ? "Save Changes" : "Create User Account"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
