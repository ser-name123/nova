"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Briefcase,
  Check,
  Database,
  Layers,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { ServiceRecord, SubServiceRecord } from "@/lib/services";

export default function ServicesCatalogPage() {
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Main service modal
  const [addMainOpen, setAddMainOpen] = useState(false);
  const [mainName, setMainName] = useState("");
  const [mainDesc, setMainDesc] = useState("");
  const [mainPrice, setMainPrice] = useState("25000");
  const [mainCycle, setMainCycle] = useState("Monthly");
  const [creatingMain, setCreatingMain] = useState(false);

  // Selected main service edit fields
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPrice, setEditPrice] = useState("0");
  const [editCycle, setEditCycle] = useState("Monthly");
  const [editActive, setEditActive] = useState(true);
  const [savingMain, setSavingMain] = useState(false);

  // Add sub-service form
  const [subName, setSubName] = useState("");
  const [subDesc, setSubDesc] = useState("");
  const [subPrice, setSubPrice] = useState("10000");
  const [addingSub, setAddingSub] = useState(false);

  function notify(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/services", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.services)) {
        setServices(data.services);
        setSelectedId((prev) =>
          prev && data.services.some((s: ServiceRecord) => s.id === prev)
            ? prev
            : data.services[0]?.id ?? ""
        );
      } else {
        notify(data.error ?? "Failed to load services.");
      }
    } catch {
      notify("Network error loading services.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedId) ?? services[0] ?? null,
    [services, selectedId]
  );

  useEffect(() => {
    if (!selectedService) return;
    setEditName(selectedService.name);
    setEditDesc(selectedService.description);
    setEditPrice(String(selectedService.base_price));
    setEditCycle(selectedService.billing_cycle);
    setEditActive(selectedService.is_active);
  }, [selectedService]);

  const totalSubServices = useMemo(
    () => services.reduce((sum, s) => sum + s.sub_services.length, 0),
    [services]
  );

  const activeMainCount = useMemo(
    () => services.filter((s) => s.is_active).length,
    [services]
  );

  async function handleCreateMain(e: React.FormEvent) {
    e.preventDefault();
    if (!mainName.trim()) return;
    setCreatingMain(true);
    try {
      const res = await fetch("/api/admin/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: mainName.trim(),
          description: mainDesc.trim(),
          base_price: Number(mainPrice) || 0,
          billing_cycle: mainCycle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? "Could not create service.");
        return;
      }
      setServices((prev) => [...prev, data.service]);
      setSelectedId(data.service.id);
      setAddMainOpen(false);
      setMainName("");
      setMainDesc("");
      setMainPrice("25000");
      setMainCycle("Monthly");
      notify(`Main service "${data.service.name}" added to Supabase.`);
    } finally {
      setCreatingMain(false);
    }
  }

  async function handleSaveMain() {
    if (!selectedService || !editName.trim()) return;
    setSavingMain(true);
    try {
      const res = await fetch(`/api/admin/services/${selectedService.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim(),
          base_price: Number(editPrice) || 0,
          billing_cycle: editCycle,
          is_active: editActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? "Update failed.");
        return;
      }
      setServices((prev) =>
        prev.map((s) =>
          s.id === selectedService.id
            ? {
                ...s,
                name: data.service.name,
                description: data.service.description,
                base_price: Number(data.service.base_price) || 0,
                billing_cycle: data.service.billing_cycle,
                is_active: data.service.is_active,
              }
            : s
        )
      );
      notify(`"${data.service.name}" saved to PostgreSQL.`);
    } finally {
      setSavingMain(false);
    }
  }

  async function handleDeleteMain(svc: ServiceRecord) {
    const res = await fetch(`/api/admin/services/${svc.id}`, { method: "DELETE" });
    if (!res.ok) {
      notify("Failed to delete service.");
      return;
    }
    const remaining = services.filter((s) => s.id !== svc.id);
    setServices(remaining);
    if (selectedId === svc.id) {
      setSelectedId(remaining[0]?.id ?? "");
    }
    notify(`Deleted "${svc.name}".`);
  }

  async function handleAddSub(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService || !subName.trim()) return;
    setAddingSub(true);
    try {
      const res = await fetch("/api/admin/sub-services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: selectedService.id,
          name: subName.trim(),
          description: subDesc.trim(),
          default_price: Number(subPrice) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? "Could not add sub-service.");
        return;
      }
      setServices((prev) =>
        prev.map((s) =>
          s.id === selectedService.id
            ? { ...s, sub_services: [...s.sub_services, data.sub_service] }
            : s
        )
      );
      setSubName("");
      setSubDesc("");
      setSubPrice("10000");
      notify(`Sub-service "${data.sub_service.name}" added under ${selectedService.name}.`);
    } finally {
      setAddingSub(false);
    }
  }

  async function handleToggleSub(sub: SubServiceRecord) {
    const next = !sub.is_active;
    const res = await fetch(`/api/admin/sub-services/${sub.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: next }),
    });
    if (!res.ok) {
      notify("Failed to update sub-service.");
      return;
    }
    setServices((prev) =>
      prev.map((s) =>
        s.id === sub.service_id
          ? {
              ...s,
              sub_services: s.sub_services.map((x) =>
                x.id === sub.id ? { ...x, is_active: next } : x
              ),
            }
          : s
      )
    );
  }

  async function handleDeleteSub(sub: SubServiceRecord) {
    const res = await fetch(`/api/admin/sub-services/${sub.id}`, { method: "DELETE" });
    if (!res.ok) {
      notify("Failed to delete sub-service.");
      return;
    }
    setServices((prev) =>
      prev.map((s) =>
        s.id === sub.service_id
          ? { ...s, sub_services: s.sub_services.filter((x) => x.id !== sub.id) }
          : s
      )
    );
    notify(`Removed sub-service "${sub.name}".`);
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
              Module 13 · Administration &amp; Services
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-semibold text-brand-teal dark:text-brand-green">
              <Database className="h-3 w-3" />
              Supabase Connected
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold">Services &amp; Sub-Services Catalog</h1>
          <p className="text-sm text-muted">
            Manage main service categories and nested sub-services in PostgreSQL — automatically synced with Client Onboarding.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddMainOpen(true)}
          className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs"
        >
          <Plus className="h-4 w-4" />
          Add Main Service
        </button>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-surface-border bg-surface p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted">Main Services</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{services.length}</p>
          </div>
          <div className="rounded-xl bg-brand-primary/10 p-2.5 text-brand-primary">
            <Briefcase className="h-5 w-5" />
          </div>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted">Sub-Services</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{totalSubServices}</p>
          </div>
          <div className="rounded-xl bg-brand-primary/10 p-2.5 text-brand-primary">
            <Layers className="h-5 w-5" />
          </div>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted">Active Categories</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{activeMainCount}</p>
          </div>
          <div className="rounded-xl bg-brand-green/15 p-2.5 text-brand-teal dark:text-brand-green">
            <Check className="h-5 w-5" />
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Main Services List */}
        <div className="rounded-2xl border border-surface-border bg-surface p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted uppercase">
              <Briefcase className="h-3.5 w-3.5 text-brand-primary" />
              Main Services
            </span>
            <button
              type="button"
              onClick={() => setAddMainOpen(true)}
              className="rounded-lg bg-brand-primary/10 px-2 py-1 text-[11px] font-semibold text-brand-primary hover:bg-brand-primary/20"
            >
              + Add
            </button>
          </div>

          {loading ? (
            <div className="space-y-2 py-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-background" />
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              {services.map((svc) => {
                const active = selectedService?.id === svc.id;
                return (
                  <div
                    key={svc.id}
                    className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs transition-all ${
                      active
                        ? "nova-gradient font-semibold text-white shadow-xs"
                        : "text-foreground hover:bg-background"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(svc.id)}
                      className="flex flex-1 flex-col text-left"
                    >
                      <span className="flex items-center gap-1.5">
                        {svc.name}
                        {!svc.is_active && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                              active ? "bg-white/20 text-white" : "bg-muted/20 text-muted"
                            }`}
                          >
                            Paused
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-[10px] ${
                          active ? "text-white/80" : "text-muted"
                        }`}
                      >
                        {svc.sub_services.length} sub-services · ₹
                        {svc.base_price.toLocaleString("en-IN")} / {svc.billing_cycle}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMain(svc)}
                      title="Delete Main Service"
                      className={`rounded p-1 ${
                        active
                          ? "text-white/80 hover:bg-white/15 hover:text-white"
                          : "text-muted hover:text-rose-500"
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Service Settings & Sub-Services */}
        <div className="space-y-4 lg:col-span-8">
          {selectedService ? (
            <>
              {/* Main Service Details Editor */}
              <div className="rounded-2xl border border-surface-border bg-surface p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold">
                      Main Service:{" "}
                      <span className="text-brand-primary">{selectedService.name}</span>
                    </h2>
                    <p className="text-xs text-muted">
                      Configure pricing, billing cycle, and visibility in Client Registration.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditActive((v) => !v)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                        editActive
                          ? "border-brand-green/40 bg-brand-green/15 text-brand-teal dark:text-brand-green"
                          : "border-surface-border bg-background text-muted"
                      }`}
                    >
                      {editActive ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveMain}
                      disabled={savingMain}
                      className="nova-gradient inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingMain ? "Saving..." : "Save Service"}
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-muted">
                      Service Name
                    </label>
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-muted">
                      Base Price (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-muted">
                      Billing Cycle
                    </label>
                    <select
                      value={editCycle}
                      onChange={(e) => setEditCycle(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option value="Monthly">Monthly</option>
                      <option value="Quarterly">Quarterly</option>
                      <option value="Annual">Annual</option>
                      <option value="One-Time">One-Time</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted">
                    Description
                  </label>
                  <input
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="What this service includes..."
                    className="w-full rounded-xl border border-surface-border bg-background px-3 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>

              {/* Sub-Services Manager */}
              <div className="rounded-2xl border border-surface-border bg-surface p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold">
                    Sub-Services under{" "}
                    <span className="text-brand-primary">{selectedService.name}</span>
                  </h3>
                  <p className="text-xs text-muted">
                    Add granular deliverables or packages inside {selectedService.name}.
                  </p>
                </div>

                {/* Inline Add Sub-Service Form */}
                <form
                  onSubmit={handleAddSub}
                  className="grid gap-2.5 rounded-xl border border-surface-border bg-background/60 p-3 sm:grid-cols-12"
                >
                  <input
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="Sub-service name (e.g. Local SEO & GMB)"
                    className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs focus:border-brand-primary focus:outline-none sm:col-span-4"
                  />
                  <input
                    value={subDesc}
                    onChange={(e) => setSubDesc(e.target.value)}
                    placeholder="Short description (optional)"
                    className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs focus:border-brand-primary focus:outline-none sm:col-span-4"
                  />
                  <input
                    type="number"
                    min={0}
                    value={subPrice}
                    onChange={(e) => setSubPrice(e.target.value)}
                    placeholder="Price (₹)"
                    className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs focus:border-brand-primary focus:outline-none sm:col-span-2"
                  />
                  <button
                    type="submit"
                    disabled={addingSub}
                    className="nova-gradient inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white sm:col-span-2 disabled:opacity-60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Sub
                  </button>
                </form>

                {/* Sub-Services List */}
                {selectedService.sub_services.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-surface-border py-8 text-center text-xs text-muted">
                    No sub-services added yet under {selectedService.name}. Use the form above to add one.
                  </div>
                ) : (
                  <div className="divide-y divide-surface-border rounded-xl border border-surface-border">
                    {selectedService.sub_services.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">{sub.name}</span>
                            <span className="rounded-md bg-brand-primary/10 px-2 py-0.5 text-[10px] font-semibold text-brand-primary">
                              ₹{sub.default_price.toLocaleString("en-IN")}
                            </span>
                          </div>
                          {sub.description && (
                            <p className="mt-0.5 text-[11px] text-muted">{sub.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleSub(sub)}
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${
                              sub.is_active
                                ? "bg-brand-green/15 text-brand-teal dark:text-brand-green"
                                : "bg-muted/20 text-muted"
                            }`}
                          >
                            {sub.is_active ? "Active" : "Paused"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSub(sub)}
                            title="Delete Sub-Service"
                            className="rounded-lg p-1.5 text-muted hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-surface-border bg-surface p-8 text-center text-xs text-muted">
              Select a main service or add a new one to manage sub-services.
            </div>
          )}
        </div>
      </div>

      {/* Add Main Service Modal */}
      {addMainOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
          onClick={() => setAddMainOpen(false)}
        >
          <form
            onSubmit={handleCreateMain}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-surface-border bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Add Main Service</h2>
              <button
                type="button"
                onClick={() => setAddMainOpen(false)}
                className="rounded-lg p-1 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Main Service Name *
                </label>
                <input
                  autoFocus
                  required
                  value={mainName}
                  onChange={(e) => setMainName(e.target.value)}
                  placeholder="e.g. Video Production / Automation"
                  className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Description
                </label>
                <input
                  value={mainDesc}
                  onChange={(e) => setMainDesc(e.target.value)}
                  placeholder="Scope & overview of this service..."
                  className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Base Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={mainPrice}
                    onChange={(e) => setMainPrice(e.target.value)}
                    className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Billing Cycle
                  </label>
                  <select
                    value={mainCycle}
                    onChange={(e) => setMainCycle(e.target.value)}
                    className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Annual">Annual</option>
                    <option value="One-Time">One-Time</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddMainOpen(false)}
                className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingMain}
                className="nova-gradient rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {creatingMain ? "Adding..." : "Create Service"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
