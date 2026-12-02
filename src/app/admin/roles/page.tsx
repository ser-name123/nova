"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Database,
  Download,
  History,
  Lock,
  Plus,
  Save,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  AVAILABLE_CLIENTS,
  type DataScope,
  type PermKey,
  type RbacAuditLog,
  type RoleRecord,
} from "@/lib/rbac";

const PERM_KEYS: PermKey[] = ["view", "create", "edit", "approve", "del", "exp"];
const PERM_LABEL: Record<PermKey, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  approve: "Approve",
  del: "Delete",
  exp: "Export",
};

export default function RolesPermissionsPage() {
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<RbacAuditLog[]>([]);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newScope, setNewScope] = useState<DataScope>("assigned");
  const [newClients, setNewClients] = useState<string[]>(["Apex Infra Pvt Ltd"]);
  const [newTemp, setNewTemp] = useState(false);
  const [newExpiry, setNewExpiry] = useState("");

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function notify(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }

  const loadRoles = useCallback(async (keepSelectedId?: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/roles", { cache: "no-store" });
      const data = (await res.json()) as {
        needsMigration?: boolean;
        roles?: RoleRecord[];
        auditLogs?: RbacAuditLog[];
        error?: string;
      };
      if (!res.ok || !data.roles) {
        notify(data.error || "Failed to load roles from database.");
        return;
      }
      setNeedsMigration(Boolean(data.needsMigration));
      setRoles(data.roles);
      setAuditLogs(data.auditLogs ?? []);
      setSelectedRoleId((prev) => {
        const target = keepSelectedId || prev;
        if (target && data.roles!.some((r) => r.id === target)) return target;
        const seoMgr = data.roles!.find((r) => r.name === "SEO Manager");
        return seoMgr?.id ?? data.roles![0]?.id ?? "";
      });
      setDirty(false);
    } catch {
      notify("Network error loading RBAC matrix.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null,
    [roles, selectedRoleId]
  );

  const grantCount = useMemo(() => {
    if (!selectedRole) return 0;
    return selectedRole.permissions.reduce(
      (sum, row) => sum + PERM_KEYS.filter((k) => row[k]).length,
      0
    );
  }, [selectedRole]);

  function updateSelectedRole(updater: (role: RoleRecord) => RoleRecord) {
    if (!selectedRole) return;
    setRoles((prev) =>
      prev.map((r) => (r.id === selectedRole.id ? updater(r) : r))
    );
    setDirty(true);
  }

  function togglePerm(modName: string, key: PermKey) {
    updateSelectedRole((role) => ({
      ...role,
      permissions: role.permissions.map((row) =>
        row.module === modName ? { ...row, [key]: !row[key] } : row
      ),
    }));
  }

  function setAllPerms(granted: boolean) {
    updateSelectedRole((role) => ({
      ...role,
      permissions: role.permissions.map((row) => ({
        ...row,
        view: granted,
        create: granted,
        edit: granted,
        approve: granted,
        del: granted,
        exp: granted,
      })),
    }));
  }

  async function saveChanges() {
    if (!selectedRole) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/roles/${selectedRole.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: selectedRole.description,
          data_scope: selectedRole.data_scope,
          assigned_clients: selectedRole.assigned_clients,
          can_reveal_secrets: selectedRole.can_reveal_secrets,
          is_temporary: selectedRole.is_temporary,
          expires_at: selectedRole.expires_at,
          permissions: selectedRole.permissions,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        notify(data.error || "Failed to save permissions.");
        return;
      }
      notify(`Saved permissions for ${selectedRole.name} to Supabase DB.`);
      await loadRoles(selectedRole.id);
    } catch {
      notify("Error saving changes.");
    } finally {
      setSaving(false);
    }
  }

  async function createRole(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim() || "Custom organization role",
          data_scope: newScope,
          assigned_clients: newScope === "assigned" ? newClients : [],
          is_temporary: newTemp,
          expires_at: newTemp && newExpiry ? new Date(newExpiry).toISOString() : null,
        }),
      });
      const data = (await res.json()) as { id?: string; name?: string; error?: string };
      if (!res.ok || !data.id) {
        notify(data.error || "Failed to create role.");
        return;
      }
      setAddOpen(false);
      setNewName("");
      setNewDesc("");
      setNewClients(["Apex Infra Pvt Ltd"]);
      setNewTemp(false);
      setNewExpiry("");
      notify(`Role "${data.name}" saved in Supabase DB.`);
      await loadRoles(data.id);
    } catch {
      notify("Error creating role.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRole(role: RoleRecord) {
    if (role.is_system) {
      notify(`System role "${role.name}" is protected.`);
      return;
    }
    try {
      const res = await fetch(`/api/admin/roles/${role.id}`, { method: "DELETE" });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        notify(data.error || "Failed to delete role.");
        return;
      }
      notify(`Role "${role.name}" deleted from Supabase DB.`);
      await loadRoles();
    } catch {
      notify("Error deleting role.");
    }
  }

  function exportCsv() {
    if (!selectedRole) return;
    const header = ["Role", "Module", ...PERM_KEYS.map((k) => PERM_LABEL[k])].join(",");
    const lines = selectedRole.permissions.map((r) =>
      [
        `"${selectedRole.name}"`,
        `"${r.module}"`,
        ...PERM_KEYS.map((k) => (r[k] ? "YES" : "NO")),
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nova-rbac-${selectedRole.name.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${selectedRole.name} permissions to CSV.`);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {toast && (
        <div className="fixed right-5 bottom-5 z-[60] flex items-center gap-2 rounded-xl border border-brand-green/30 bg-surface px-4 py-2.5 text-xs font-semibold text-brand-teal shadow-xl dark:text-brand-green">
          <Check className="h-4 w-4" />
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
              Module 12 · Administration &amp; RBAC
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-semibold text-brand-teal dark:text-brand-green">
              <Database className="h-3 w-3" />
              {needsMigration ? "Supabase Migration Pending" : "Supabase Connected"}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold">Granular Roles &amp; Permissions Matrix</h1>
          <p className="text-sm text-muted">
            Database-backed module permissions, client data scoping, credential reveal controls &amp; audit trail.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!selectedRole}
            className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-surface px-3.5 py-2.5 text-xs font-semibold text-muted hover:text-foreground disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
          <button
            type="button"
            onClick={saveChanges}
            disabled={!selectedRole || saving}
            className="nova-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : dirty ? "Save Changes*" : "Save Changes"}
          </button>
        </div>
      </div>

      {/* Migration Notice if tables not yet created in Supabase */}
      {needsMigration && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs">
          <div>
            <p className="font-semibold text-amber-500">
              One-Time Supabase SQL Setup Required
            </p>
            <p className="mt-0.5 text-muted">
              Run <code className="font-mono">supabase/migrations/001_rbac.sql</code> in Supabase Dashboard → SQL Editor, then click Re-check.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadRoles()}
            className="nova-gradient rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
          >
            Re-check Database
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {[
          { label: "Database Roles", value: loading ? "..." : `${roles.length}`, icon: Shield },
          { label: "Protected Modules", value: `${selectedRole?.permissions.length ?? 8}`, icon: Lock },
          { label: `Grants · ${selectedRole?.name ?? "—"}`, value: `${grantCount}`, icon: Users },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="flex items-center justify-between rounded-2xl border border-surface-border bg-surface p-4">
              <div>
                <p className="text-xs text-muted">{s.label}</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{s.value}</p>
              </div>
              <div className="rounded-xl bg-brand-primary/10 p-2.5 text-brand-primary">
                <Icon className="h-4 w-4" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Role List */}
        <div className="rounded-2xl border border-surface-border bg-surface p-3 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between px-2 py-1">
            <span className="flex items-center gap-2 text-xs font-semibold text-muted uppercase">
              <Shield className="h-3.5 w-3.5 text-brand-primary" /> System &amp; Custom Roles
            </span>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-primary/10 px-2 py-1 text-[11px] font-semibold text-brand-primary hover:bg-brand-primary/15"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          </div>

          {loading ? (
            <div className="space-y-2 p-2 text-xs text-muted">Loading roles from Supabase...</div>
          ) : (
            <div className="space-y-1">
              {roles.map((r) => (
                <div
                  key={r.id}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                    selectedRole?.id === r.id
                      ? "nova-gradient text-white"
                      : "text-foreground hover:bg-background"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedRoleId(r.id)}
                    className="flex flex-1 flex-col text-left"
                  >
                    <span className="font-semibold">{r.name}</span>
                    <span
                      className={`text-[10px] ${
                        selectedRole?.id === r.id ? "text-white/80" : "text-muted"
                      }`}
                    >
                      {r.data_scope === "all"
                        ? "All Clients"
                        : r.data_scope === "own_portal"
                          ? "Own Portal Only"
                          : "Assigned Clients"}
                      {r.is_temporary ? " · Temporary" : ""}
                    </span>
                  </button>
                  {!r.is_system ? (
                    <button
                      type="button"
                      onClick={() => void deleteRole(r)}
                      title="Delete custom role"
                      className="rounded p-1 opacity-75 hover:opacity-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  ) : (
                    <Lock className="h-3 w-3 opacity-60" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Permissions Matrix */}
        <div className="space-y-4 lg:col-span-8">
          {selectedRole && (
            <div className="rounded-2xl border border-surface-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">
                    Permissions &amp; Security for:{" "}
                    <span className="text-brand-primary">{selectedRole.name}</span>
                  </h2>
                  <p className="text-xs text-muted">{selectedRole.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAllPerms(true)}
                    className="rounded-lg border border-surface-border px-2.5 py-1 text-[11px] font-medium text-muted hover:text-foreground"
                  >
                    Grant All
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllPerms(false)}
                    className="rounded-lg border border-surface-border px-2.5 py-1 text-[11px] font-medium text-muted hover:text-rose-500"
                  >
                    Revoke All
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Matrix Table */}
          <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-surface-border text-xs text-muted">
                    <th className="px-5 py-3 font-medium">Module</th>
                    {PERM_KEYS.map((k) => (
                      <th key={k} className="px-3 py-3 text-center font-medium">
                        {PERM_LABEL[k]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {(selectedRole?.permissions ?? []).map((p) => (
                    <tr key={p.module} className="hover:bg-background/50">
                      <td className="px-5 py-3.5 text-xs font-semibold">{p.module}</td>
                      {PERM_KEYS.map((k) => {
                        const allowed = p[k];
                        return (
                          <td key={k} className="px-3 py-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => togglePerm(p.module, k)}
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-lg transition-colors ${
                                allowed
                                  ? "bg-brand-green/15 text-brand-teal dark:text-brand-green"
                                  : "bg-background text-muted/50 hover:text-foreground"
                              }`}
                            >
                              {allowed ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live DB Audit Log */}
          <div className="rounded-2xl border border-surface-border bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-muted uppercase">
              <History className="h-3.5 w-3.5 text-brand-primary" />
              RBAC Audit Trail (PostgreSQL)
            </div>
            <div className="space-y-1.5 text-xs">
              {auditLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-background/60 px-3 py-2"
                >
                  <span>
                    <strong className="text-brand-primary">{log.action}</strong> ·{" "}
                    <span className="font-medium text-foreground">{log.role_name}</span>
                  </span>
                  <span suppressHydrationWarning className="text-[11px] text-muted">
                    {log.actor} · {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
              {auditLogs.length === 0 && (
                <p className="text-muted">No audit entries yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Custom Role Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 backdrop-blur-xs"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={createRole}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-surface-border bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Create Custom Role</h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Role Name *</label>
                <input
                  autoFocus
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Content Lead / Junior Accountant"
                  className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Description</label>
                <input
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What this role can access..."
                  className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Data Scope</label>
                <select
                  value={newScope}
                  onChange={(e) => setNewScope(e.target.value as DataScope)}
                  className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                >
                  <option value="all">All Clients</option>
                  <option value="assigned">Assigned Clients</option>
                  <option value="own_portal">Own Portal</option>
                </select>
              </div>

              {newScope === "assigned" && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Select Assigned Clients ({newClients.length} selected)
                  </label>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-surface-border bg-background/60 p-2.5">
                    {AVAILABLE_CLIENTS.map((client) => {
                      const active = newClients.includes(client);
                      return (
                        <button
                          key={client}
                          type="button"
                          onClick={() =>
                            setNewClients((prev) =>
                              active
                                ? prev.filter((c) => c !== client)
                                : [...prev, client]
                            )
                          }
                          className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                              : "border border-surface-border bg-surface text-muted hover:text-foreground"
                          }`}
                        >
                          {client}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={newTemp}
                  onChange={(e) => setNewTemp(e.target.checked)}
                  className="accent-brand-green"
                />
                Temporary Access Role (with expiry date)
              </label>
              {newTemp && (
                <input
                  type="date"
                  value={newExpiry}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                />
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="nova-gradient rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                {saving ? "Creating..." : "Create Role"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
