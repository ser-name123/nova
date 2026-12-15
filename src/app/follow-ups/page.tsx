"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  Columns3,
  Download,
  Filter,
  IndianRupee,
  LayoutList,
  ListChecks,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  User,
  Video,
  X,
} from "lucide-react";
import { MiniSparkline } from "@/components/charts/MiniCharts";
import { usePermissions } from "@/lib/permissions";
import type {
  FollowUpChannel,
  FollowUpEntityType,
  FollowUpPriority,
  FollowUpRecord,
  FollowUpStatus,
} from "@/lib/follow-ups";
import type { QuoteRecord } from "@/lib/quotations";

type LeadOption = {
  id: string;
  name: string;
  company: string;
  stage: string;
  priority: string;
  value?: string;
  phone?: string;
  email?: string;
};

const STATUSES: FollowUpStatus[] = [
  "Pending",
  "In Progress",
  "Waiting Client",
  "Completed",
];

const CHANNELS: FollowUpChannel[] = [
  "WhatsApp",
  "Call",
  "Email",
  "Meeting",
  "Task",
];

const ENTITY_TYPES: FollowUpEntityType[] = [
  "Lead",
  "Client",
  "Quotation",
  "Project",
  "Internal",
];

const AUTO_RULES = [
  "Manual",
  "2-Day Auto Follow-up",
  "Quote Expiry Alert",
  "Payment Reminder",
  "Weekly Retainer Sync",
  "Renewal Reminder",
];

const DEFAULT_OWNERS = [
  "Aarav Sharma",
  "Neha Kapoor",
  "Vikram Patel",
  "Ishita Rao",
  "Sana Qureshi",
];

const priorityTone: Record<FollowUpPriority, string> = {
  High: "bg-rose-500/10 text-rose-500",
  Medium: "bg-amber-500/10 text-amber-500",
  Low: "bg-sky-500/10 text-sky-500",
};

const priorityBorder: Record<FollowUpPriority, string> = {
  High: "border-l-2 border-l-rose-500",
  Medium: "border-l-2 border-l-amber-500",
  Low: "border-l-2 border-l-sky-500",
};

const statusTone: Record<FollowUpStatus, string> = {
  Pending: "bg-amber-500/10 text-amber-500",
  "In Progress": "bg-brand-primary/10 text-brand-primary",
  "Waiting Client": "bg-violet-500/10 text-violet-500",
  Completed: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
  Snoozed: "bg-slate-500/10 text-slate-400",
};

const channelBadge: Record<FollowUpChannel, string> = {
  WhatsApp: "bg-emerald-500/10 text-emerald-500",
  Call: "bg-sky-500/10 text-sky-500",
  Email: "bg-indigo-500/10 text-indigo-400",
  Meeting: "bg-violet-500/10 text-violet-400",
  Task: "bg-brand-primary/10 text-brand-primary",
};

function ChannelIcon({
  channel,
  className = "h-3.5 w-3.5",
}: {
  channel: FollowUpChannel;
  className?: string;
}) {
  if (channel === "WhatsApp") return <MessageSquare className={className} />;
  if (channel === "Call") return <Phone className={className} />;
  if (channel === "Email") return <Mail className={className} />;
  if (channel === "Meeting") return <Video className={className} />;
  return <ListChecks className={className} />;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(baseIso: string, days: number): string {
  const d = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function cleanPhone(phone?: string): string {
  return (phone ?? "").replace(/[^\d+]/g, "");
}

function urgencyOf(item: FollowUpRecord): "overdue" | "today" | "upcoming" | "completed" {
  if (item.status === "Completed") return "completed";
  const t = todayIso();
  if (item.dueDate < t) return "overdue";
  if (item.dueDate === t) return "today";
  return "upcoming";
}

type ViewMode = "agenda" | "board" | "list" | "sync";
type UrgencyFilter = "all" | "overdue" | "today" | "upcoming" | "completed";
type ClientOption = {
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
};

export default function FollowUpsPage() {
  const { can } = usePermissions();
  const perm = {
    create: can("Projects & Tasks", "create"),
    edit: can("Projects & Tasks", "edit"),
    del: can("Projects & Tasks", "del"),
  };

  const [items, setItems] = useState<FollowUpRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [owners, setOwners] = useState<string[]>(DEFAULT_OWNERS);

  const [view, setView] = useState<ViewMode>("agenda");
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>("all");
  const [search, setSearch] = useState("");
  const [filterChannel, setFilterChannel] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");
  const [filterOwner, setFilterOwner] = useState("All");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<FollowUpStatus | null>(
    null
  );

  const [activeId, setActiveId] = useState<string | null>(null);
  const [touchNote, setTouchNote] = useState("");
  const [touchChannel, setTouchChannel] = useState<FollowUpChannel>("Call");
  const [deleteTarget, setDeleteTarget] = useState<FollowUpRecord | null>(null);

  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "err" } | null>(
    null
  );
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Slide-over Form Drawer state (no default pre-selected chips)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [entityType, setEntityType] = useState<FollowUpEntityType | "">("");
  const [entityName, setEntityName] = useState("");
  const [addingClient, setAddingClient] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [savingClient, setSavingClient] = useState(false);
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [channel, setChannel] = useState<FollowUpChannel | "">("");
  const [priority, setPriority] = useState<FollowUpPriority>("Medium");
  const [status, setStatus] = useState<FollowUpStatus>("Pending");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [owner, setOwner] = useState("");
  const [estValue, setEstValue] = useState("");
  const [autoRule, setAutoRule] = useState("Manual");
  const [notes, setNotes] = useState("");

  function notify(msg: string, tone: "ok" | "err" = "ok") {
    setToast({ msg, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/follow-ups", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => ({})),
      fetch("/api/crm/leads", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
      fetch("/api/quotations", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
      fetch("/api/clients", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
      fetch("/api/admin/users", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
    ]).then(([fuRes, leadRes, quoteRes, clRes, usrRes]) => {
      if (!active) return;
      if (Array.isArray(fuRes?.followUps)) setItems(fuRes.followUps);
      const leadsList = (leadRes as { leads?: LeadOption[] })?.leads;
      if (Array.isArray(leadsList)) setLeads(leadsList);
      const quotesList = (quoteRes as { quotes?: QuoteRecord[] })?.quotes;
      if (Array.isArray(quotesList)) setQuotes(quotesList);
      const clientsList = (clRes as { clients?: ClientOption[] })?.clients;
      if (Array.isArray(clientsList)) setClients(clientsList);
      const userRows = (usrRes as { users?: { name?: string; role?: string }[] })
        ?.users;
      if (Array.isArray(userRows) && userRows.length > 0) {
        const dbStaff = userRows
          .filter((u) => u.name && u.role !== "Client Portal")
          .map((u) => String(u.name).trim())
          .filter(Boolean);
        if (dbStaff.length > 0) {
          setOwners(Array.from(new Set(dbStaff)));
        }
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const hasFilters =
    search.trim() !== "" ||
    urgencyFilter !== "all" ||
    filterChannel !== "All" ||
    filterPriority !== "All" ||
    filterOwner !== "All";

  function clearFilters() {
    setSearch("");
    setUrgencyFilter("all");
    setFilterChannel("All");
    setFilterPriority("All");
    setFilterOwner("All");
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((it) => {
        if (
          q &&
          !it.title.toLowerCase().includes(q) &&
          !it.entityName.toLowerCase().includes(q) &&
          !(it.contactName ?? "").toLowerCase().includes(q) &&
          !it.id.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (urgencyFilter !== "all" && urgencyOf(it) !== urgencyFilter)
          return false;
        if (filterChannel !== "All" && it.channel !== filterChannel)
          return false;
        if (filterPriority !== "All" && it.priority !== filterPriority)
          return false;
        if (filterOwner !== "All" && it.owner !== filterOwner) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.status === "Completed" && b.status !== "Completed") return 1;
        if (a.status !== "Completed" && b.status === "Completed") return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [
    items,
    search,
    urgencyFilter,
    filterChannel,
    filterPriority,
    filterOwner,
  ]);

  const stats = useMemo(() => {
    const overdue = items.filter((i) => urgencyOf(i) === "overdue").length;
    const dueToday = items.filter((i) => urgencyOf(i) === "today").length;
    const upcoming = items.filter((i) => urgencyOf(i) === "upcoming").length;
    const completed = items.filter((i) => i.status === "Completed").length;
    const open = items.length - completed;
    const valueAtStake = items
      .filter((i) => i.status !== "Completed")
      .reduce((s, i) => s + (i.estValue || 0), 0);
    const completionPct = items.length
      ? Math.round((completed / items.length) * 100)
      : 0;
    const touchCount = items.reduce(
      (s, i) => s + (i.touchpoints?.length ?? 0),
      0
    );
    return {
      overdue,
      dueToday,
      upcoming,
      completed,
      open,
      valueAtStake,
      completionPct,
      touchCount,
    };
  }, [items]);

  const KPIS = [
    {
      label: "Overdue & Due Today",
      value: `${stats.overdue + stats.dueToday}`,
      delta: `${stats.overdue} overdue · ${stats.dueToday} today`,
      color: stats.overdue > 0 ? "#f43f5e" : "#d97706",
      spark: [4, 5, 3, 4, 3, Math.max(1, stats.overdue + stats.dueToday)],
    },
    {
      label: "Open Follow-ups",
      value: `${stats.open}`,
      delta: `${stats.upcoming} upcoming · ${items.length} total`,
      color: "#0f67a6",
      spark: [8, 10, 9, 11, 10, Math.max(1, stats.open)],
    },
    {
      label: "Pipeline at Stake",
      value: `₹${stats.valueAtStake.toFixed(1)}L`,
      delta: "Across active follow-ups",
      color: "#0eb57d",
      spark: [5, 7, 8, 9, 10, Math.max(1, stats.valueAtStake)],
    },
    {
      label: "Completion & Touches",
      value: `${stats.completionPct}%`,
      delta: `${stats.completed} done · ${stats.touchCount} logged touches`,
      color: "#1677e8",
      spark: [30, 45, 50, 60, 65, Math.max(5, stats.completionPct)],
    },
  ];

  const activeItem = useMemo(
    () => items.find((i) => i.id === activeId) ?? null,
    [items, activeId]
  );

  const openLeadsSync = useMemo(
    () => leads.filter((l) => l.stage !== "Won" && l.stage !== "Lost"),
    [leads]
  );

  const pendingQuotesSync = useMemo(
    () =>
      quotes.filter((q) => q.status === "Sent" || q.status === "Pending"),
    [quotes]
  );

  async function patchItem(
    id: string,
    patch: Partial<FollowUpRecord>,
    successMsg?: string
  ) {
    const prev = items;
    setItems((list) =>
      list.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
    try {
      const res = await fetch(`/api/follow-ups/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Failed to update follow-up");
      if (successMsg) notify(successMsg, "ok");
    } catch (err) {
      setItems(prev);
      notify(
        err instanceof Error ? err.message : "Failed to save update.",
        "err"
      );
    }
  }

  function openCreate(prefill?: Partial<FollowUpRecord>) {
    setEditingId(null);
    setTitle(prefill?.title ?? "");
    setEntityType(prefill?.entityType ?? "");
    setEntityName(prefill?.entityName ?? "");
    setAddingClient(false);
    setNewClientName("");
    setContactName(prefill?.contactName ?? "");
    setPhone(prefill?.phone ?? "");
    setEmail(prefill?.email ?? "");
    setChannel(prefill?.channel ?? "");
    setPriority(prefill?.priority ?? "Medium");
    setStatus(prefill?.status ?? "Pending");
    setDueDate(prefill?.dueDate ?? "");
    setDueTime(prefill?.dueTime ?? "");
    setOwner(prefill?.owner ?? "");
    setEstValue(
      prefill?.estValue !== undefined ? String(prefill.estValue) : ""
    );
    setAutoRule(prefill?.autoRule ?? "Manual");
    setNotes(prefill?.notes ?? "");
    setFormOpen(true);
  }

  function openEdit(item: FollowUpRecord) {
    setEditingId(item.id);
    setTitle(item.title);
    setEntityType(item.entityType);
    setEntityName(item.entityName);
    setAddingClient(false);
    setNewClientName("");
    setContactName(item.contactName ?? "");
    setPhone(item.phone ?? "");
    setEmail(item.email ?? "");
    setChannel(item.channel);
    setPriority(item.priority);
    setStatus(item.status);
    setDueDate(item.dueDate);
    setDueTime(item.dueTime ?? "");
    setOwner(item.owner);
    setEstValue(item.estValue ? String(item.estValue) : "");
    setAutoRule(item.autoRule ?? "Manual");
    setNotes(item.notes ?? "");
    setFormOpen(true);
  }

  async function handleQuickAddClient() {
    const name = newClientName.trim();
    if (!name || savingClient) return;
    setSavingClient(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          contactName: contactName.trim() || undefined,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.client) {
        throw new Error(data?.error || "Failed to add client");
      }
      const created: ClientOption = data.client;
      setClients((prev) => [created, ...prev]);
      setEntityName(created.name);
      setNewClientName("");
      setAddingClient(false);
      notify(`Client "${created.name}" added.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to add client.",
        "err"
      );
    } finally {
      setSavingClient(false);
    }
  }

  function handleSelectClientName(name: string) {
    setEntityName(name);
    const matchedClient = clients.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (matchedClient) {
      if (matchedClient.contactName) setContactName(matchedClient.contactName);
      if (matchedClient.phone) setPhone(matchedClient.phone);
      if (matchedClient.email) setEmail(matchedClient.email);
      return;
    }
    const matchedLead = leads.find(
      (l) => l.company.toLowerCase() === name.toLowerCase()
    );
    if (matchedLead) {
      setContactName(matchedLead.name);
      if (matchedLead.phone) setPhone(matchedLead.phone);
      if (matchedLead.email) setEmail(matchedLead.email);
    }
  }

  async function saveForm(keepOpen = false) {
    if (!title.trim() || !entityName.trim()) return;
    const maxNum = items.reduce((mx, i) => {
      const m = /^FU-(\d+)$/.exec(i.id);
      return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
    }, 300);

    const record: FollowUpRecord = {
      id: editingId ?? `FU-${maxNum + 1}`,
      title: title.trim(),
      entityType: (entityType || "Client") as FollowUpEntityType,
      entityName: entityName.trim(),
      contactName: contactName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      channel: (channel || "Call") as FollowUpChannel,
      priority,
      status,
      dueDate: dueDate || todayIso(),
      dueTime,
      owner: owner.trim() || "Unassigned",
      estValue: parseFloat(estValue) || 0,
      notes: notes.trim(),
      autoRule,
      touchpoints: editingId
        ? items.find((x) => x.id === editingId)?.touchpoints ?? []
        : [],
      createdAt: editingId
        ? items.find((x) => x.id === editingId)?.createdAt ?? todayIso()
        : todayIso(),
    };

    const prev = items;
    if (!keepOpen) setFormOpen(false);

    if (editingId) {
      setItems((list) => list.map((x) => (x.id === editingId ? record : x)));
      try {
        const res = await fetch(
          `/api/follow-ups/${encodeURIComponent(editingId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(record),
          }
        );
        if (!res.ok) throw new Error("Failed to update");
        notify(`Follow-up ${editingId} updated.`);
      } catch (err) {
        setItems(prev);
        notify(
          err instanceof Error ? err.message : "Failed to save changes.",
          "err"
        );
      }
    } else {
      setItems((list) => [record, ...list]);
      try {
        const res = await fetch("/api/follow-ups", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record),
        });
        if (!res.ok) throw new Error("Failed to create");
        notify(`Follow-up ${record.id} scheduled.`);
        if (keepOpen) openCreate();
      } catch (err) {
        setItems(prev);
        notify(
          err instanceof Error ? err.message : "Failed to create follow-up.",
          "err"
        );
      }
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const prev = items;
    setDeleteTarget(null);
    if (activeId === id) setActiveId(null);
    setItems((list) => list.filter((x) => x.id !== id));
    try {
      const res = await fetch(`/api/follow-ups/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      notify(`Follow-up ${id} deleted.`);
    } catch {
      setItems(prev);
      notify("Failed to delete follow-up.", "err");
    }
  }

  function addTouchpoint(item: FollowUpRecord) {
    if (!perm.edit || !touchNote.trim()) return;
    const nowLabel = new Date().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    const nextTouches = [
      { at: nowLabel, channel: touchChannel, note: touchNote.trim() },
      ...(item.touchpoints ?? []),
    ];
    patchItem(item.id, { touchpoints: nextTouches }, "Touchpoint logged.");
    setTouchNote("");
  }

  function handleDrop(targetStatus: FollowUpStatus) {
    setDragOverStatus(null);
    if (!perm.edit || !draggedId) return;
    const cur = items.find((i) => i.id === draggedId);
    setDraggedId(null);
    if (!cur || cur.status === targetStatus) return;
    patchItem(cur.id, { status: targetStatus }, `Moved to ${targetStatus}.`);
  }

  async function bulkAction(action: "complete" | "snooze2" | "delete") {
    if (selectedIds.length === 0) return;
    const ids = [...selectedIds];
    setSelectedIds([]);
    if (action === "delete") {
      if (!perm.del) return;
      const prev = items;
      setItems((list) => list.filter((x) => !ids.includes(x.id)));
      try {
        await Promise.all(
          ids.map((id) =>
            fetch(`/api/follow-ups/${encodeURIComponent(id)}`, {
              method: "DELETE",
            }).then((r) => {
              if (!r.ok) throw new Error("Delete failed");
            })
          )
        );
        notify(`Deleted ${ids.length} items.`);
      } catch {
        setItems(prev);
        notify("Bulk delete failed.", "err");
      }
      return;
    }

    if (!perm.edit) return;
    await Promise.all(
      ids.map((id) => {
        const cur = items.find((x) => x.id === id);
        if (!cur) return Promise.resolve();
        if (action === "complete") {
          return patchItem(id, { status: "Completed" });
        }
        return patchItem(id, {
          dueDate: addDaysIso(cur.dueDate, 2),
          status: "Pending",
        });
      })
    );
    notify(
      action === "complete"
        ? `Marked ${ids.length} follow-ups completed.`
        : `Snoozed ${ids.length} follow-ups by +2 days.`
    );
  }

  function exportCsv() {
    const headers = [
      "ID",
      "Title",
      "Type",
      "Client / Entity",
      "Contact",
      "Phone",
      "Channel",
      "Priority",
      "Status",
      "Due Date",
      "Assigned Staff",
      "Est Value (L)",
    ];
    const rows = visible.map((i) => [
      i.id,
      i.title,
      i.entityType,
      i.entityName,
      i.contactName ?? "",
      i.phone ?? "",
      i.channel,
      i.priority,
      i.status,
      i.dueDate,
      i.owner,
      i.estValue,
    ]);
    const csv = [headers, ...rows]
      .map((r) =>
        r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nova-follow-ups-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${visible.length} follow-ups.`);
  }

  const agendaGroups = useMemo(() => {
    const groups: {
      key: UrgencyFilter;
      label: string;
      tone: string;
      items: FollowUpRecord[];
    }[] = [
      {
        key: "overdue",
        label: "Overdue — Needs Immediate Action",
        tone: "text-rose-500 border-rose-500/30 bg-rose-500/5",
        items: visible.filter((i) => urgencyOf(i) === "overdue"),
      },
      {
        key: "today",
        label: "Due Today",
        tone: "text-amber-500 border-amber-500/30 bg-amber-500/5",
        items: visible.filter((i) => urgencyOf(i) === "today"),
      },
      {
        key: "upcoming",
        label: "Upcoming Schedule",
        tone: "text-brand-primary border-brand-primary/25 bg-brand-primary/5",
        items: visible.filter((i) => urgencyOf(i) === "upcoming"),
      },
      {
        key: "completed",
        label: "Completed",
        tone: "text-brand-teal dark:text-brand-green border-brand-green/25 bg-brand-green/5",
        items: visible.filter((i) => urgencyOf(i) === "completed"),
      },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [visible]);

  const clientDropdownNames = useMemo(() => {
    const names = new Set<string>();
    for (const c of clients) if (c.name) names.add(c.name);
    return Array.from(names).sort();
  }, [clients]);

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
              Module 04 · Follow-up &amp; Action Engine
            </span>
            <h1 className="mt-1 text-2xl font-bold">
              Tasks &amp; Follow-ups Command Center
            </h1>
            <p className="text-sm text-muted">
              Unified queue synced with CRM Leads, Quotations &amp; Clients — with 1-click WhatsApp, Call, Snooze &amp; Touchpoint logs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-surface px-3.5 py-2.5 text-xs font-semibold text-muted transition-colors hover:border-brand-primary/40 hover:text-foreground"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            {perm.create && (
              <button
                type="button"
                onClick={() => openCreate()}
                className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
              >
                <Plus className="h-4 w-4" /> New Follow-up
              </button>
            )}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {KPIS.map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-surface-border bg-surface p-4 shadow-xs transition-colors hover:border-brand-primary/40"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted">{k.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                    {loading ? "—" : k.value}
                  </p>
                </div>
                <MiniSparkline points={k.spark} color={k.color} />
              </div>
              <p className="mt-2 text-xs font-semibold" style={{ color: k.color }}>
                {k.delta}
              </p>
            </div>
          ))}
        </div>

        {/* Urgency Distribution Bar */}
        {!loading && items.length > 0 && (
          <div className="rounded-2xl border border-surface-border bg-surface/70 px-4 py-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-muted">
                Urgency Breakdown ({items.length} total)
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {(
                  [
                    { key: "overdue", label: "Overdue", count: stats.overdue, dot: "bg-rose-500" },
                    { key: "today", label: "Due Today", count: stats.dueToday, dot: "bg-amber-500" },
                    { key: "upcoming", label: "Upcoming", count: stats.upcoming, dot: "bg-brand-primary" },
                    { key: "completed", label: "Completed", count: stats.completed, dot: "bg-brand-green" },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() =>
                      setUrgencyFilter((prev) =>
                        prev === b.key ? "all" : b.key
                      )
                    }
                    className={`inline-flex items-center gap-1.5 font-medium transition-opacity hover:opacity-80 ${
                      urgencyFilter === b.key ? "underline" : ""
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${b.dot}`} />
                    <span className="text-foreground">{b.label}:</span>
                    <span className="tabular-nums text-muted">{b.count}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-background">
              {[
                { count: stats.overdue, cls: "bg-rose-500" },
                { count: stats.dueToday, cls: "bg-amber-500" },
                { count: stats.upcoming, cls: "bg-brand-primary" },
                { count: stats.completed, cls: "bg-brand-green" },
              ].map((seg, i) =>
                seg.count > 0 ? (
                  <div
                    key={i}
                    className={`${seg.cls} h-full transition-all`}
                    style={{ width: `${(seg.count / items.length) * 100}%` }}
                  />
                ) : null
              )}
            </div>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-surface-border bg-background p-1">
              <button
                type="button"
                onClick={() => setView("agenda")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "agenda"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <BellRing className="h-3.5 w-3.5" /> Agenda
              </button>
              <button
                type="button"
                onClick={() => setView("board")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "board"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" /> Board
              </button>
              <button
                type="button"
                onClick={() => setView("list")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "list"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setView("sync")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "sync"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5" /> CRM &amp; Quote Sync (
                {openLeadsSync.length + pendingQuotesSync.length})
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, client, contact, ID..."
                className="w-full rounded-lg border border-surface-border bg-background py-1.5 pr-3 pl-8 text-xs focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-surface-border/70 pt-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
              <Filter className="h-3 w-3" /> Filters:
            </span>
            <select
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value as UrgencyFilter)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] focus:border-brand-primary focus:outline-none"
            >
              <option value="all">All Urgencies</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due Today</option>
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
            </select>
            <select
              value={filterChannel}
              onChange={(e) => setFilterChannel(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] focus:border-brand-primary focus:outline-none"
            >
              <option value="All">All Channels</option>
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] focus:border-brand-primary focus:outline-none"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              value={filterOwner}
              onChange={(e) => setFilterOwner(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] focus:border-brand-primary focus:outline-none"
            >
              <option value="All">All Staff</option>
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline"
              >
                <X className="h-3 w-3" /> Clear ({visible.length}/{items.length})
              </button>
            )}
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 animate-pulse rounded-2xl border border-surface-border bg-surface/60"
              />
            ))}
          </div>
        )}

        {/* 1. Agenda View */}
        {!loading && view === "agenda" && (
          <div className="space-y-5">
            {agendaGroups.map((grp) => (
              <div key={grp.key} className="space-y-2.5">
                <div
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-bold ${grp.tone}`}
                >
                  <span>{grp.label}</span>
                  <span>{grp.items.length}</span>
                </div>
                <div className="space-y-2">
                  {grp.items.map((item) => {
                    const phoneNum = cleanPhone(item.phone);
                    const isDone = item.status === "Completed";
                    return (
                      <div
                        key={item.id}
                        onClick={() => setActiveId(item.id)}
                        className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface p-4 transition-all hover:border-brand-primary/50 ${priorityBorder[item.priority]}`}
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <button
                            type="button"
                            disabled={!perm.edit}
                            onClick={(e) => {
                              e.stopPropagation();
                              patchItem(
                                item.id,
                                {
                                  status: isDone ? "Pending" : "Completed",
                                },
                                isDone ? "Reopened." : "Marked completed!"
                              );
                            }}
                            className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors ${
                              isDone
                                ? "border-brand-green bg-brand-green/20 text-brand-teal dark:text-brand-green"
                                : "border-surface-border hover:border-brand-primary"
                            }`}
                          >
                            {isDone && <CheckCircle2 className="h-3.5 w-3.5" />}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[10px] font-semibold text-muted">
                                {item.id}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${channelBadge[item.channel]}`}
                              >
                                <ChannelIcon
                                  channel={item.channel}
                                  className="h-3 w-3"
                                />
                                {item.channel}
                              </span>
                              <span className="rounded bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted">
                                {item.entityType}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityTone[item.priority]}`}
                              >
                                {item.priority}
                              </span>
                            </div>
                            <p
                              className={`mt-1 text-sm font-semibold ${
                                isDone
                                  ? "text-muted line-through"
                                  : "text-foreground"
                              }`}
                            >
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {item.entityName}
                              {item.contactName ? ` · ${item.contactName}` : ""}
                              {item.estValue > 0
                                ? ` · ₹${item.estValue.toFixed(2)}L`
                                : ""}
                              {` · Staff: ${item.owner}`}
                            </p>
                          </div>
                        </div>

                        <div
                          className="flex flex-wrap items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="mr-1 inline-flex items-center gap-1 rounded-lg bg-background px-2.5 py-1 text-[11px] font-medium text-muted">
                            <Calendar className="h-3 w-3" />
                            {item.dueDate}
                            {item.dueTime ? ` · ${item.dueTime}` : ""}
                          </span>

                          {phoneNum && (
                            <>
                              <a
                                href={`https://wa.me/${phoneNum.replace(/\+/g, "")}?text=${encodeURIComponent(`Hi ${item.contactName || item.entityName}, following up regarding: ${item.title}`)}`}
                                target="_blank"
                                rel="noreferrer"
                                title="WhatsApp"
                                className="rounded-lg border border-surface-border bg-background p-1.5 text-emerald-500 hover:border-emerald-500/40"
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                              </a>
                              <a
                                href={`tel:${phoneNum}`}
                                title="Call"
                                className="rounded-lg border border-surface-border bg-background p-1.5 text-sky-500 hover:border-sky-500/40"
                              >
                                <Phone className="h-3.5 w-3.5" />
                              </a>
                            </>
                          )}
                          {item.email && (
                            <a
                              href={`mailto:${item.email}?subject=${encodeURIComponent(item.title)}`}
                              title="Email"
                              className="rounded-lg border border-surface-border bg-background p-1.5 text-indigo-400 hover:border-indigo-400/40"
                            >
                              <Mail className="h-3.5 w-3.5" />
                            </a>
                          )}

                          {perm.edit && !isDone && (
                            <button
                              type="button"
                              onClick={() =>
                                patchItem(
                                  item.id,
                                  { dueDate: addDaysIso(item.dueDate, 1) },
                                  "Snoozed +1 day."
                                )
                              }
                              title="Snooze +1 day"
                              className="rounded-lg border border-surface-border bg-background px-2 py-1 text-[11px] font-semibold text-muted hover:border-brand-primary/40 hover:text-brand-primary"
                            >
                              +1d
                            </button>
                          )}
                          {perm.edit && (
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              title="Edit"
                              className="rounded-lg border border-surface-border bg-background p-1.5 text-muted hover:text-brand-primary"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {perm.del && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              title="Delete"
                              className="rounded-lg border border-surface-border bg-background p-1.5 text-muted hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {agendaGroups.length === 0 && (
              <div className="rounded-2xl border border-dashed border-surface-border bg-surface/40 py-12 text-center text-xs text-muted">
                No follow-ups match your filters.
              </div>
            )}
          </div>
        )}

        {/* 2. Drag-and-Drop Board View */}
        {!loading && view === "board" && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STATUSES.map((colStatus) => {
              const colItems = visible.filter((i) => i.status === colStatus);
              const isDrop = dragOverStatus === colStatus;
              return (
                <div
                  key={colStatus}
                  onDragOver={(e) => {
                    if (!perm.edit) return;
                    e.preventDefault();
                    if (dragOverStatus !== colStatus)
                      setDragOverStatus(colStatus);
                  }}
                  onDragLeave={() => {
                    if (dragOverStatus === colStatus) setDragOverStatus(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(colStatus);
                  }}
                  className={`flex flex-col rounded-2xl border p-4 transition-colors ${
                    isDrop
                      ? "border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/20"
                      : "border-surface-border bg-surface/60"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusTone[colStatus]}`}
                    >
                      {colStatus}
                    </span>
                    <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-muted">
                      {colItems.length}
                    </span>
                  </div>
                  <div className="flex-1 space-y-2.5">
                    {colItems.map((item) => (
                      <div
                        key={item.id}
                        draggable={perm.edit}
                        onDragStart={() => setDraggedId(item.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverStatus(null);
                        }}
                        onClick={() => setActiveId(item.id)}
                        className={`cursor-pointer rounded-xl border border-surface-border bg-surface p-3.5 transition-all hover:border-brand-primary/50 ${priorityBorder[item.priority]} ${
                          draggedId === item.id ? "opacity-50" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${channelBadge[item.channel]}`}
                          >
                            <ChannelIcon
                              channel={item.channel}
                              className="h-2.5 w-2.5"
                            />
                            {item.channel}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${priorityTone[item.priority]}`}
                          >
                            {item.priority}
                          </span>
                        </div>
                        <p className="mt-2 text-xs font-bold text-foreground">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {item.entityName}
                          {item.estValue > 0 ? ` · ₹${item.estValue}L` : ""}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between border-t border-surface-border/60 pt-2 text-[10px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" /> {item.dueDate}
                          </span>
                          <span>{item.owner.split(" ")[0]}</span>
                        </div>
                      </div>
                    ))}
                    {colItems.length === 0 && (
                      <p className="py-6 text-center text-[11px] text-muted/60">
                        Drop follow-up here
                      </p>
                    )}
                  </div>
                  {perm.create && (
                    <button
                      type="button"
                      onClick={() => openCreate({ status: colStatus })}
                      className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-surface-border py-2 text-[11px] font-semibold text-muted hover:border-brand-primary/50 hover:text-brand-primary"
                    >
                      <Plus className="h-3 w-3" /> Add to {colStatus}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 3. List View with Bulk Actions */}
        {!loading && view === "list" && (
          <div className="space-y-3">
            {selectedIds.length > 0 && (perm.edit || perm.del) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-primary/30 bg-brand-primary/5 px-4 py-2.5 text-xs">
                <span className="font-semibold text-brand-primary">
                  {selectedIds.length} selected
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {perm.edit && (
                    <>
                      <button
                        type="button"
                        onClick={() => bulkAction("complete")}
                        className="rounded-lg bg-brand-green/15 px-2.5 py-1 text-[11px] font-semibold text-brand-teal dark:text-brand-green"
                      >
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => bulkAction("snooze2")}
                        className="rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted hover:text-foreground"
                      >
                        Snooze +2 Days
                      </button>
                    </>
                  )}
                  {perm.del && (
                    <button
                      type="button"
                      onClick={() => bulkAction("delete")}
                      className="rounded-lg bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-500"
                    >
                      Delete Selected
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-[11px] font-semibold text-muted hover:text-foreground"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-surface-border text-xs text-muted">
                      {(perm.edit || perm.del) && (
                        <th className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            checked={
                              visible.length > 0 &&
                              visible.every((i) => selectedIds.includes(i.id))
                            }
                            onChange={(e) =>
                              setSelectedIds(
                                e.target.checked
                                  ? visible.map((i) => i.id)
                                  : []
                              )
                            }
                            className="h-3.5 w-3.5 accent-brand-primary"
                          />
                        </th>
                      )}
                      <th className="px-4 py-3 font-medium">Follow-up</th>
                      <th className="px-4 py-3 font-medium">Channel</th>
                      <th className="px-4 py-3 font-medium">Assigned Staff</th>
                      <th className="px-4 py-3 font-medium">Priority</th>
                      <th className="px-4 py-3 font-medium">Due</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 text-right font-medium">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {visible.map((item) => {
                      const checked = selectedIds.includes(item.id);
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setActiveId(item.id)}
                          className={`cursor-pointer hover:bg-background/50 ${
                            checked ? "bg-brand-primary/5" : ""
                          }`}
                        >
                          {(perm.edit || perm.del) && (
                            <td
                              className="px-4 py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedIds((prev) =>
                                    e.target.checked
                                      ? [...prev, item.id]
                                      : prev.filter((x) => x !== item.id)
                                  )
                                }
                                className="h-3.5 w-3.5 accent-brand-primary"
                              />
                            </td>
                          )}
                          <td className="px-4 py-3">
                            <p className="text-xs font-semibold text-foreground">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-muted">
                              {item.entityName} · {item.entityType} · {item.id}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${channelBadge[item.channel]}`}
                            >
                              <ChannelIcon
                                channel={item.channel}
                                className="h-3 w-3"
                              />
                              {item.channel}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted">
                            {item.owner}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityTone[item.priority]}`}
                            >
                              {item.priority}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs tabular-nums text-muted">
                            {item.dueDate}
                          </td>
                          <td
                            className="px-4 py-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              disabled={!perm.edit}
                              value={item.status}
                              onChange={(e) =>
                                patchItem(
                                  item.id,
                                  { status: e.target.value as FollowUpStatus },
                                  `Status set to ${e.target.value}.`
                                )
                              }
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold focus:outline-none ${statusTone[item.status]}`}
                            >
                              {STATUSES.map((s) => (
                                <option
                                  key={s}
                                  value={s}
                                  className="bg-surface text-foreground"
                                >
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td
                            className="px-5 py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              {perm.edit && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(item)}
                                  className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {perm.del && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 4. Live CRM & Quotation Sync View */}
        {!loading && view === "sync" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-surface-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold">Open CRM Leads</h2>
                  <p className="text-xs text-muted">
                    Schedule a follow-up directly from any active lead
                  </p>
                </div>
                <span className="rounded-full bg-brand-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                  {openLeadsSync.length} open
                </span>
              </div>
              <div className="space-y-2">
                {openLeadsSync.map((lead) => (
                  <div
                    key={lead.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-surface-border bg-background/50 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-foreground">
                        {lead.company} · {lead.name}
                      </p>
                      <p className="text-[11px] text-muted">
                        Stage: {lead.stage} · {lead.priority} ·{" "}
                        {lead.value || "—"}
                      </p>
                    </div>
                    {perm.create && (
                      <button
                        type="button"
                        onClick={() =>
                          openCreate({
                            title: `Follow up with ${lead.name} (${lead.stage})`,
                            entityType: "Lead",
                            entityName: lead.company,
                            contactName: lead.name,
                            phone: lead.phone,
                            email: lead.email,
                            channel: "WhatsApp",
                            priority:
                              lead.priority === "Hot" ? "High" : "Medium",
                            dueDate: todayIso(),
                          })
                        }
                        className="nova-gradient shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white"
                      >
                        + Follow-up
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-surface-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold">Pending Quotations</h2>
                  <p className="text-xs text-muted">
                    Sent or pending quotes awaiting client sign-off
                  </p>
                </div>
                <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-500">
                  {pendingQuotesSync.length} awaiting
                </span>
              </div>
              <div className="space-y-2">
                {pendingQuotesSync.map((q) => {
                  const totalInr = q.items.reduce(
                    (s, it) => s + it.qty * it.rate,
                    0
                  );
                  return (
                    <div
                      key={q.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-surface-border bg-background/50 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-foreground">
                          {q.id} · {q.client}
                        </p>
                        <p className="text-[11px] text-muted">
                          {q.status} · Valid until {q.validUntil || "—"} · ₹
                          {(totalInr / 100000).toFixed(2)}L
                        </p>
                      </div>
                      {perm.create && (
                        <button
                          type="button"
                          onClick={() =>
                            openCreate({
                              title: `Follow up on Quotation ${q.id}`,
                              entityType: "Quotation",
                              entityName: q.client,
                              contactName: q.corporateMeta?.attentionTo ?? "",
                              phone: q.corporateMeta?.clientPhone ?? "",
                              email: q.corporateMeta?.clientEmail ?? "",
                              channel: "Call",
                              priority: "High",
                              estValue: +(totalInr / 100000).toFixed(2),
                              dueDate: todayIso(),
                              autoRule: "Quote Expiry Alert",
                            })
                          }
                          className="nova-gradient shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          + Follow-up
                        </button>
                      )}
                    </div>
                  );
                })}
                {pendingQuotesSync.length === 0 && (
                  <p className="py-8 text-center text-xs text-muted">
                    No pending quotations right now.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed right-5 bottom-5 z-[70] flex items-center gap-2 rounded-xl border bg-surface px-4 py-2.5 text-xs font-semibold shadow-xl ${
            toast.tone === "err"
              ? "border-rose-500/40 text-rose-500"
              : "border-brand-green/30 text-brand-teal dark:text-brand-green"
          }`}
        >
          {toast.tone === "err" ? (
            <AlertTriangle className="h-4 w-4" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {toast.msg}
        </div>
      )}

      {/* Slide-Over Detail & Touchpoint Drawer */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
          onClick={() => setActiveId(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col border-l border-surface-border bg-surface shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-surface-border px-6 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-background px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                    {activeItem.id}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${channelBadge[activeItem.channel]}`}
                  >
                    <ChannelIcon
                      channel={activeItem.channel}
                      className="h-3 w-3"
                    />
                    {activeItem.channel}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityTone[activeItem.priority]}`}
                  >
                    {activeItem.priority}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold">{activeItem.title}</h2>
                <p className="text-xs text-muted">
                  {activeItem.entityName}
                  {activeItem.contactName ? ` · ${activeItem.contactName}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {perm.edit && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(null);
                      openEdit(activeItem);
                    }}
                    className="rounded-lg border border-surface-border p-2 text-muted hover:text-brand-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                {perm.del && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(activeItem)}
                    className="rounded-lg border border-surface-border p-2 text-muted hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  className="rounded-lg p-2 text-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Quick Reach Out Buttons */}
              {(activeItem.phone || activeItem.email) && (
                <div className="flex flex-wrap gap-2">
                  {activeItem.phone && (
                    <>
                      <a
                        href={`https://wa.me/${cleanPhone(activeItem.phone).replace(/\+/g, "")}?text=${encodeURIComponent(`Hi ${activeItem.contactName || activeItem.entityName}, following up on: ${activeItem.title}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-500 hover:bg-emerald-500/25"
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                      <a
                        href={`tel:${cleanPhone(activeItem.phone)}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-500 hover:bg-sky-500/25"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call{" "}
                        {activeItem.phone}
                      </a>
                    </>
                  )}
                  {activeItem.email && (
                    <a
                      href={`mailto:${activeItem.email}?subject=${encodeURIComponent(activeItem.title)}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-400 hover:bg-indigo-500/25"
                    >
                      <Mail className="h-3.5 w-3.5" /> Email
                    </a>
                  )}
                </div>
              )}

              {/* Quick Controls */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-muted">
                    Status
                  </label>
                  <select
                    disabled={!perm.edit}
                    value={activeItem.status}
                    onChange={(e) =>
                      patchItem(
                        activeItem.id,
                        { status: e.target.value as FollowUpStatus },
                        "Status updated."
                      )
                    }
                    className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs font-semibold"
                  >
                    {STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-muted">
                    Due Date
                  </label>
                  <input
                    disabled={!perm.edit}
                    type="date"
                    value={activeItem.dueDate}
                    onChange={(e) =>
                      patchItem(
                        activeItem.id,
                        { dueDate: e.target.value },
                        "Rescheduled."
                      )
                    }
                    className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-muted">
                    Assigned Staff
                  </label>
                  <select
                    disabled={!perm.edit}
                    value={activeItem.owner}
                    onChange={(e) =>
                      patchItem(
                        activeItem.id,
                        { owner: e.target.value },
                        "Assigned staff updated."
                      )
                    }
                    className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                  >
                    {owners.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </div>
              </div>

              {activeItem.notes && (
                <div className="rounded-xl border border-surface-border bg-background/50 p-3.5">
                  <p className="mb-1 text-[10px] font-semibold tracking-wider text-muted uppercase">
                    Brief / Context
                  </p>
                  <p className="text-xs leading-relaxed text-foreground">
                    {activeItem.notes}
                  </p>
                </div>
              )}

              {/* Touchpoint Logger */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Clock className="h-3.5 w-3.5" /> Touchpoint &amp; Call Log (
                  {activeItem.touchpoints?.length ?? 0})
                </p>
                {perm.edit && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addTouchpoint(activeItem);
                    }}
                    className="flex flex-wrap gap-2 rounded-xl border border-surface-border bg-background/40 p-2.5"
                  >
                    <select
                      value={touchChannel}
                      onChange={(e) =>
                        setTouchChannel(e.target.value as FollowUpChannel)
                      }
                      className="rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-xs"
                    >
                      {CHANNELS.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                    <input
                      value={touchNote}
                      onChange={(e) => setTouchNote(e.target.value)}
                      placeholder="Log call outcome, WhatsApp reply, or next step..."
                      className="min-w-[160px] flex-1 bg-transparent px-2 py-1.5 text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!touchNote.trim()}
                      className="nova-gradient inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                    >
                      <Send className="h-3 w-3" /> Log
                    </button>
                  </form>
                )}

                <div className="space-y-2">
                  {(activeItem.touchpoints ?? []).map((tp, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-surface-border bg-background/50 px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between text-[10px] text-muted">
                        <span className="font-semibold text-brand-primary">
                          {tp.channel}
                        </span>
                        <span>{tp.at}</span>
                      </div>
                      <p className="mt-1 text-xs text-foreground">{tp.note}</p>
                    </div>
                  ))}
                  {(activeItem.touchpoints ?? []).length === 0 && (
                    <p className="rounded-xl border border-dashed border-surface-border py-5 text-center text-xs text-muted">
                      No touchpoints logged yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 px-4 backdrop-blur-xs"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-surface-border bg-surface p-5 shadow-2xl"
          >
            <div className="flex items-center gap-2 text-rose-500">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="text-sm font-bold text-foreground">
                Delete Follow-up?
              </h3>
            </div>
            <p className="mt-2 text-xs text-muted">
              Delete{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget.title}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-surface-border px-3.5 py-2 text-xs font-semibold text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Create / Edit Follow-up Drawer */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveForm(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col border-l border-surface-border bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-surface-border px-6 py-4">
              <div>
                <span className="text-[10px] font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
                  Action Engine · Follow-up Record
                </span>
                <h2 className="text-base font-bold">
                  {editingId
                    ? `Edit Follow-up · ${editingId}`
                    : "Schedule New Follow-up"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* 1. Identity & Linked Record */}
              <div className="space-y-3">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  1. Follow-up Identity &amp; Linked Record
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Task / Follow-up Title *
                  </label>
                  <input
                    autoFocus
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Follow up on Website Redesign Quotation"
                    className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Linked Record Type
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ENTITY_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setEntityType(t)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          entityType === t
                            ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                            : "border border-surface-border bg-background text-muted hover:text-foreground"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        Client / Company Name *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingClient((v) => !v);
                          setNewClientName("");
                        }}
                        className="text-[11px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingClient ? "Cancel" : "+ Add Client"}
                      </button>
                    </div>
                    {addingClient ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={newClientName}
                          onChange={(e) => setNewClientName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleQuickAddClient();
                            }
                          }}
                          placeholder="New client name..."
                          className="min-w-0 flex-1 rounded-xl border border-brand-primary/60 bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingClient || !newClientName.trim()}
                          onClick={handleQuickAddClient}
                          className="nova-gradient shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <select
                        required
                        value={entityName}
                        onChange={(e) => handleSelectClientName(e.target.value)}
                        className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                      >
                        <option value="">Select a client...</option>
                        {entityName &&
                          !clientDropdownNames.some(
                            (n) => n.toLowerCase() === entityName.toLowerCase()
                          ) && (
                            <option value={entityName}>{entityName}</option>
                          )}
                        {clientDropdownNames.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Contact Person
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-muted" />
                      <input
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="e.g. Rohan Mehta"
                        className="w-full rounded-xl border border-surface-border bg-background py-2 pr-3 pl-7 text-xs focus:border-brand-primary focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Phone / WhatsApp
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98100 11223"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="client@company.com"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Channel, Owner & Schedule */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  2. Channel, Staff &amp; Schedule
                </p>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Follow-up Channel
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CHANNELS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setChannel(c)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                          channel === c
                            ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                            : "border border-surface-border bg-background text-muted hover:text-foreground"
                        }`}
                      >
                        <ChannelIcon channel={c} className="h-3 w-3" />
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-medium text-muted">
                    Quick Schedule:
                  </span>
                  {[
                    { label: "Today", days: 0 },
                    { label: "Tomorrow", days: 1 },
                    { label: "+3 Days", days: 3 },
                    { label: "Next Week", days: 7 },
                  ].map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => setDueDate(addDaysIso(todayIso(), s.days))}
                      className="rounded-md border border-surface-border bg-background px-2 py-0.5 text-[10px] font-semibold text-muted hover:border-brand-primary/50 hover:text-brand-primary"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Time
                    </label>
                    <input
                      type="time"
                      value={dueTime}
                      onChange={(e) => setDueTime(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Est. Value (₹ L)
                    </label>
                    <div className="relative">
                      <IndianRupee className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-muted" />
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        value={estValue}
                        onChange={(e) => setEstValue(e.target.value)}
                        placeholder="0.00"
                        className="w-full rounded-xl border border-surface-border bg-background py-2 pr-2 pl-7 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Assigned Staff
                    </label>
                    <select
                      value={owner}
                      onChange={(e) => setOwner(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                    >
                      <option value="">Select staff...</option>
                      {owners.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as FollowUpPriority)
                      }
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                    >
                      <option>High</option>
                      <option>Medium</option>
                      <option>Low</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as FollowUpStatus)
                      }
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                    >
                      {STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 3. Notes & Automation Rule */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  3. Notes &amp; Automation Rule
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Automation Trigger
                  </label>
                  <div className="relative">
                    <Sparkles className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-brand-primary" />
                    <select
                      value={autoRule}
                      onChange={(e) => setAutoRule(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background py-2 pr-3 pl-7 text-xs"
                    >
                      {AUTO_RULES.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Context / Script Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Key talking points, pricing context, or next action..."
                    className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-surface-border px-6 py-4">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted hover:text-foreground"
              >
                Cancel
              </button>
              {!editingId && (
                <button
                  type="button"
                  disabled={!title.trim() || !entityName.trim()}
                  onClick={() => saveForm(true)}
                  className="rounded-xl border border-brand-primary/40 bg-brand-primary/10 px-4 py-2 text-xs font-semibold text-brand-primary hover:bg-brand-primary/15 disabled:opacity-50"
                >
                  Save &amp; Add Another
                </button>
              )}
              <button
                type="submit"
                disabled={!title.trim() || !entityName.trim()}
                className="nova-gradient rounded-xl px-5 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-50"
              >
                {editingId ? "Save Changes" : "Create Follow-up"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
