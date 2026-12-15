"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Columns3,
  Download,
  Filter,
  Globe,
  LayoutList,
  Lock,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
  User,
  X,
} from "lucide-react";
import { MiniSparkline } from "@/components/charts/MiniCharts";
import { usePermissions } from "@/lib/permissions";
import type {
  TicketCategory,
  TicketChannel,
  TicketPriority,
  TicketRecord,
  TicketStatus,
} from "@/lib/support";

const STATUS_ORDER: TicketStatus[] = [
  "Open",
  "In Progress",
  "Waiting",
  "Resolved",
];
const PRIORITIES: TicketPriority[] = ["Urgent", "High", "Normal", "Low"];
const CHANNELS: TicketChannel[] = ["Portal", "Email", "WhatsApp", "Call"];
const CATEGORIES: TicketCategory[] = [
  "Technical / Bug",
  "Billing & GST",
  "Access & Onboarding",
  "SEO & Marketing",
  "Hosting & DNS",
  "General",
];

const CANNED_REPLIES = [
  "We are investigating this now and will update you shortly.",
  "Access has been granted — please check your email and confirm.",
  "Could you share a screenshot or screen recording so we can reproduce?",
  "This has been resolved on our end. Please verify and let us know!",
];

const DEFAULT_STAFF = [
  "Vikram Patel",
  "Neha Kapoor",
  "Aarav Sharma",
  "Ishita Rao",
  "Sana Qureshi",
];

const statusTone: Record<TicketStatus, string> = {
  Open: "bg-brand-primary/10 text-brand-primary",
  "In Progress": "bg-amber-500/10 text-amber-500",
  Waiting: "bg-violet-500/10 text-violet-500",
  Resolved: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
};

const statusBarColor: Record<TicketStatus, string> = {
  Open: "bg-brand-primary",
  "In Progress": "bg-amber-500",
  Waiting: "bg-violet-500",
  Resolved: "bg-brand-green",
};

const prioTone: Record<TicketPriority, string> = {
  Urgent: "bg-rose-500/10 text-rose-500",
  High: "bg-amber-500/10 text-amber-500",
  Normal: "bg-sky-500/10 text-sky-500",
  Low: "bg-muted/15 text-muted",
};

const prioBorder: Record<TicketPriority, string> = {
  Urgent: "border-l-2 border-l-rose-500",
  High: "border-l-2 border-l-amber-500",
  Normal: "border-l-2 border-l-sky-500",
  Low: "border-l-2 border-l-slate-500/40",
};

function ChannelIcon({
  channel,
  className = "h-3 w-3",
}: {
  channel: TicketChannel;
  className?: string;
}) {
  if (channel === "Email") return <Mail className={className} />;
  if (channel === "WhatsApp") return <MessageSquare className={className} />;
  if (channel === "Call") return <Phone className={className} />;
  return <Globe className={className} />;
}

function defaultSlaFor(p: TicketPriority): string {
  if (p === "Urgent") return "2h left";
  if (p === "High") return "4h left";
  if (p === "Normal") return "8h left";
  return "24h left";
}

type ViewMode = "queue" | "board" | "analytics";

export default function SupportPage() {
  const { can } = usePermissions();
  const perm = {
    create: can("Client Portal & Profiles", "create"),
    edit: can("Client Portal & Profiles", "edit"),
    del: can("Client Portal & Profiles", "del"),
  };

  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [clientNames, setClientNames] = useState<string[]>([]);
  const [staffPool, setStaffPool] = useState<string[]>(DEFAULT_STAFF);

  const [view, setView] = useState<ViewMode>("queue");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | TicketStatus>("All");
  const [prioFilter, setPrioFilter] = useState<"All" | TicketPriority>("All");
  const [channelFilter, setChannelFilter] = useState<"All" | TicketChannel>("All");
  const [staffFilter, setStaffFilter] = useState("All");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TicketStatus | null>(null);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [replyMode, setReplyMode] = useState<"agent" | "note">("agent");
  const [deleteTarget, setDeleteTarget] = useState<TicketRecord | null>(null);

  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "err" } | null>(
    null
  );
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Slide-over Create Ticket Drawer state (no defaults pre-selected)
  const [modalOpen, setModalOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [client, setClient] = useState("");
  const [addingClient, setAddingClient] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [savingClient, setSavingClient] = useState(false);
  const [category, setCategory] = useState<TicketCategory | "">("");
  const [channel, setChannel] = useState<TicketChannel | "">("");
  const [priority, setPriority] = useState<TicketPriority>("Normal");
  const [status, setStatus] = useState<TicketStatus>("Open");
  const [assignee, setAssignee] = useState("");
  const [description, setDescription] = useState("");

  function notify(msg: string, tone: "ok" | "err" = "ok") {
    setToast({ msg, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/support", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => ({})),
      fetch("/api/clients", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
      fetch("/api/admin/users", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
    ]).then(([tktRes, clRes, usrRes]) => {
      if (!active) return;
      if (Array.isArray(tktRes?.tickets)) setTickets(tktRes.tickets);
      const clRows = (clRes as { clients?: { name?: string }[] })?.clients;
      if (Array.isArray(clRows)) {
        const names = Array.from(
          new Set(clRows.map((c) => String(c.name ?? "").trim()).filter(Boolean))
        ).sort();
        setClientNames(names);
      }
      const userRows = (usrRes as { users?: { name?: string; role?: string }[] })
        ?.users;
      if (Array.isArray(userRows) && userRows.length > 0) {
        const dbStaff = userRows
          .filter((u) => u.name && u.role !== "Client Portal")
          .map((u) => String(u.name).trim())
          .filter(Boolean);
        if (dbStaff.length > 0) setStaffPool(Array.from(new Set(dbStaff)));
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    prioFilter !== "All" ||
    channelFilter !== "All" ||
    staffFilter !== "All";

  function clearFilters() {
    setSearch("");
    setStatusFilter("All");
    setPrioFilter("All");
    setChannelFilter("All");
    setStaffFilter("All");
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (prioFilter !== "All" && t.priority !== prioFilter) return false;
      if (channelFilter !== "All" && t.channel !== channelFilter) return false;
      if (staffFilter !== "All" && t.assignee !== staffFilter) return false;
      if (
        q &&
        !t.subject.toLowerCase().includes(q) &&
        !t.client.toLowerCase().includes(q) &&
        !t.id.toLowerCase().includes(q) &&
        !t.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tickets, search, statusFilter, prioFilter, channelFilter, staffFilter]);

  const stats = useMemo(() => {
    const open = tickets.filter((t) => t.status !== "Resolved").length;
    const urgent = tickets.filter(
      (t) => t.priority === "Urgent" && t.status !== "Resolved"
    ).length;
    const resolved = tickets.filter((t) => t.status === "Resolved");
    const rated = resolved.filter((t) => typeof t.csat === "number" && t.csat > 0);
    const csat = rated.length
      ? (
          rated.reduce((s, t) => s + (t.csat ?? 0), 0) / rated.length
        ).toFixed(1)
      : "5.0";
    return { open, urgent, resolved: resolved.length, csat };
  }, [tickets]);

  const KPIS = [
    {
      label: "Open Tickets",
      value: `${stats.open}`,
      delta: `${tickets.length} total in desk`,
      color: "#0f67a6",
      spark: [5, 4, 6, 5, 4, Math.max(1, stats.open)],
    },
    {
      label: "Urgent / SLA Risk",
      value: `${stats.urgent}`,
      delta: stats.urgent > 0 ? "Needs immediate reply" : "SLA healthy",
      color: "#e11d48",
      spark: [1, 2, 1, 2, 1, Math.max(1, stats.urgent)],
    },
    {
      label: "Resolved",
      value: `${stats.resolved}`,
      delta: `${tickets.length ? Math.round((stats.resolved / tickets.length) * 100) : 0}% resolution rate`,
      color: "#0eb57d",
      spark: [2, 3, 4, 5, 6, Math.max(1, stats.resolved)],
    },
    {
      label: "Avg CSAT",
      value: `${stats.csat}/5`,
      delta: "Client satisfaction",
      color: "#1677e8",
      spark: [4.2, 4.4, 4.5, 4.6, 4.8, parseFloat(stats.csat)],
    },
  ];

  const detail = useMemo(
    () => tickets.find((t) => t.id === detailId) ?? null,
    [tickets, detailId]
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tickets) {
      map.set(t.category, (map.get(t.category) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [tickets]);

  async function patchTicket(
    id: string,
    patch: Partial<TicketRecord>,
    successMsg?: string
  ) {
    const prev = tickets;
    setTickets((list) =>
      list.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
    try {
      const res = await fetch(`/api/support/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Failed to update ticket");
      if (successMsg) notify(successMsg, "ok");
    } catch (err) {
      setTickets(prev);
      notify(
        err instanceof Error ? err.message : "Failed to save update.",
        "err"
      );
    }
  }

  function openCreate(initialStatus: TicketStatus = "Open") {
    setSubject("");
    setClient("");
    setAddingClient(false);
    setNewClientName("");
    setCategory("");
    setChannel("");
    setPriority("Normal");
    setStatus(initialStatus);
    setAssignee("");
    setDescription("");
    setModalOpen(true);
  }

  async function handleQuickAddClient() {
    const name = newClientName.trim();
    if (!name || savingClient) return;
    setSavingClient(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.client) {
        throw new Error(data?.error || "Failed to add client");
      }
      const createdName = String(data.client.name);
      setClientNames((prev) =>
        Array.from(new Set([createdName, ...prev])).sort()
      );
      setClient(createdName);
      setNewClientName("");
      setAddingClient(false);
      notify(`Client "${createdName}" added.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to add client.",
        "err"
      );
    } finally {
      setSavingClient(false);
    }
  }

  async function createTicket(keepOpen = false) {
    if (!subject.trim() || !client.trim()) return;
    const maxNum = tickets.reduce((mx, t) => {
      const m = /^TKT-(\d+)$/.exec(t.id);
      return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
    }, 5012);

    const newTicket: TicketRecord = {
      id: `TKT-${maxNum + 1}`,
      subject: subject.trim(),
      client: client.trim(),
      category: (category || "General") as TicketCategory,
      channel: (channel || "Portal") as TicketChannel,
      priority,
      status,
      assignee: assignee || "Unassigned",
      sla: status === "Resolved" ? "Met" : defaultSlaFor(priority),
      csat: status === "Resolved" ? 5 : null,
      createdAt: "Just now",
      thread: [
        {
          from: "client",
          author: client.trim(),
          text: description.trim() || subject.trim(),
          time: "Just now",
        },
      ],
    };

    const prev = tickets;
    if (!keepOpen) setModalOpen(false);
    setTickets((list) => [newTicket, ...list]);

    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newTicket),
      });
      if (!res.ok) throw new Error("Failed to create ticket");
      notify(`Ticket ${newTicket.id} created & saved.`);
      if (keepOpen) openCreate(status);
    } catch (err) {
      setTickets(prev);
      notify(
        err instanceof Error ? err.message : "Failed to create ticket.",
        "err"
      );
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const prev = tickets;
    setDeleteTarget(null);
    if (detailId === id) setDetailId(null);
    setTickets((list) => list.filter((t) => t.id !== id));
    try {
      const res = await fetch(`/api/support/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      notify(`Ticket ${id} deleted.`);
    } catch {
      setTickets(prev);
      notify("Failed to delete ticket.", "err");
    }
  }

  function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim() || !detail || !perm.edit) return;
    const text = reply.trim();
    const nextThread = [
      ...detail.thread,
      {
        from: replyMode,
        author: detail.assignee !== "Unassigned" ? detail.assignee : "Support Agent",
        text,
        time: new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ];
    const nextStatus =
      replyMode === "agent" && detail.status === "Open"
        ? ("In Progress" as TicketStatus)
        : detail.status;
    patchTicket(
      detail.id,
      { status: nextStatus, thread: nextThread },
      replyMode === "note" ? "Internal note added." : "Reply sent to client."
    );
    setReply("");
  }

  function handleDrop(targetStatus: TicketStatus) {
    setDragOverStatus(null);
    if (!perm.edit || !draggedId) return;
    const cur = tickets.find((t) => t.id === draggedId);
    setDraggedId(null);
    if (!cur || cur.status === targetStatus) return;
    patchTicket(
      cur.id,
      {
        status: targetStatus,
        sla: targetStatus === "Resolved" ? "Met" : cur.sla,
      },
      `Moved ${cur.id} to ${targetStatus}.`
    );
  }

  async function bulkAction(action: "resolve" | "delete" | { staff: string }) {
    if (selectedIds.length === 0) return;
    const ids = [...selectedIds];
    setSelectedIds([]);
    if (action === "delete") {
      if (!perm.del) return;
      const prev = tickets;
      setTickets((list) => list.filter((t) => !ids.includes(t.id)));
      try {
        await Promise.all(
          ids.map((id) =>
            fetch(`/api/support/${encodeURIComponent(id)}`, {
              method: "DELETE",
            }).then((r) => {
              if (!r.ok) throw new Error("Delete failed");
            })
          )
        );
        notify(`Deleted ${ids.length} tickets.`);
      } catch {
        setTickets(prev);
        notify("Bulk delete failed.", "err");
      }
      return;
    }

    if (!perm.edit) return;
    if (action === "resolve") {
      await Promise.all(
        ids.map((id) =>
          patchTicket(id, { status: "Resolved", sla: "Met" })
        )
      );
      notify(`Resolved ${ids.length} tickets.`);
    } else {
      await Promise.all(
        ids.map((id) => patchTicket(id, { assignee: action.staff }))
      );
      notify(`Assigned ${ids.length} tickets to ${action.staff}.`);
    }
  }

  function exportCsv() {
    const headers = [
      "ID",
      "Subject",
      "Client",
      "Category",
      "Channel",
      "Priority",
      "Status",
      "Assigned Staff",
      "SLA",
      "CSAT",
    ];
    const rows = visible.map((t) => [
      t.id,
      t.subject,
      t.client,
      t.category,
      t.channel,
      t.priority,
      t.status,
      t.assignee,
      t.sla,
      t.csat ?? "",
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
    a.download = `nova-support-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${visible.length} tickets.`);
  }

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
              Business · Support Desk
            </span>
            <h1 className="mt-1 text-2xl font-bold">
              Customer Support &amp; Tickets
            </h1>
            <p className="text-sm text-muted">
              Multi-channel helpdesk (Portal, Email, WhatsApp, Call) with SLA tracking, internal staff notes &amp; CSAT.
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
                onClick={() => openCreate("Open")}
                className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
              >
                <Plus className="h-4 w-4" /> New Ticket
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

        {/* Status Distribution Bar */}
        {!loading && tickets.length > 0 && (
          <div className="rounded-2xl border border-surface-border bg-surface/70 px-4 py-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-muted">
                Desk Queue Distribution ({tickets.length} tickets)
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {STATUS_ORDER.map((s) => {
                  const cnt = tickets.filter((t) => t.status === s).length;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        setStatusFilter((prev) => (prev === s ? "All" : s))
                      }
                      className={`inline-flex items-center gap-1.5 font-medium hover:opacity-80 ${
                        statusFilter === s ? "underline" : ""
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${statusBarColor[s]}`}
                      />
                      <span className="text-foreground">{s}:</span>
                      <span className="tabular-nums text-muted">{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-background">
              {STATUS_ORDER.map((s) => {
                const cnt = tickets.filter((t) => t.status === s).length;
                if (cnt === 0) return null;
                return (
                  <div
                    key={s}
                    className={`${statusBarColor[s]} h-full transition-all`}
                    style={{ width: `${(cnt / tickets.length) * 100}%` }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-surface-border bg-background p-1">
              <button
                type="button"
                onClick={() => setView("queue")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "queue"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" /> Queue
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
                onClick={() => setView("analytics")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "analytics"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" /> Analytics
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search subject, client, ID..."
                className="w-full rounded-lg border border-surface-border bg-background py-1.5 pr-3 pl-8 text-xs focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-surface-border/70 pt-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
              <Filter className="h-3 w-3" /> Filters:
            </span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "All" | TicketStatus)
              }
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={prioFilter}
              onChange={(e) =>
                setPrioFilter(e.target.value as "All" | TicketPriority)
              }
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] focus:outline-none"
            >
              <option value="All">All Priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value as "All" | TicketChannel)
              }
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] focus:outline-none"
            >
              <option value="All">All Channels</option>
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] focus:outline-none"
            >
              <option value="All">All Staff</option>
              {staffPool.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline"
              >
                <X className="h-3 w-3" /> Clear ({visible.length}/{tickets.length})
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
                className="h-20 animate-pulse rounded-2xl border border-surface-border bg-surface/60"
              />
            ))}
          </div>
        )}

        {/* 1. Queue View with Bulk Actions */}
        {!loading && view === "queue" && (
          <div className="space-y-3">
            {selectedIds.length > 0 && (perm.edit || perm.del) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-primary/30 bg-brand-primary/5 px-4 py-2.5 text-xs">
                <span className="font-semibold text-brand-primary">
                  {selectedIds.length} ticket{selectedIds.length > 1 ? "s" : ""}{" "}
                  selected
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {perm.edit && (
                    <>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            bulkAction({ staff: e.target.value });
                            e.target.value = "";
                          }
                        }}
                        className="rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <option value="">Assign Staff...</option>
                        {staffPool.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => bulkAction("resolve")}
                        className="rounded-lg bg-brand-green/15 px-2.5 py-1 text-[11px] font-semibold text-brand-teal dark:text-brand-green"
                      >
                        Mark Resolved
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
              <div className="divide-y divide-surface-border">
                {visible.map((t) => {
                  const checked = selectedIds.includes(t.id);
                  return (
                    <div
                      key={t.id}
                      onClick={() => setDetailId(t.id)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-background/50 ${prioBorder[t.priority]} ${
                        checked ? "bg-brand-primary/5" : ""
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {(perm.edit || perm.del) && (
                          <input
                            type="checkbox"
                            checked={checked}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked
                                  ? [...prev, t.id]
                                  : prev.filter((x) => x !== t.id)
                              )
                            }
                            className="mt-1 h-3.5 w-3.5 accent-brand-primary"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] font-semibold text-muted">
                              {t.id}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${prioTone[t.priority]}`}
                            >
                              {t.priority}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted">
                              <ChannelIcon channel={t.channel} />
                              {t.channel}
                            </span>
                            <span className="rounded bg-brand-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-brand-primary">
                              {t.category}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-sm font-semibold text-foreground">
                            {t.subject}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {t.client} · Staff: {t.assignee} ·{" "}
                            {t.thread.length} message
                            {t.thread.length === 1 ? "" : "s"}
                          </p>
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] ${
                            t.sla.includes("left") && t.priority === "Urgent"
                              ? "font-semibold text-rose-500"
                              : "text-muted"
                          }`}
                        >
                          <Clock className="h-3 w-3" /> {t.sla}
                        </span>
                        <select
                          disabled={!perm.edit}
                          value={t.status}
                          onChange={(e) => {
                            const next = e.target.value as TicketStatus;
                            patchTicket(
                              t.id,
                              {
                                status: next,
                                sla: next === "Resolved" ? "Met" : t.sla,
                              },
                              `Moved to ${next}.`
                            );
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold focus:outline-none ${statusTone[t.status]}`}
                        >
                          {STATUS_ORDER.map((s) => (
                            <option
                              key={s}
                              value={s}
                              className="bg-surface text-foreground"
                            >
                              {s}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setDetailId(t.id)}
                          title="Open conversation"
                          className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </button>
                        {perm.del && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(t)}
                            title="Delete ticket"
                            className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {visible.length === 0 && (
                  <p className="py-10 text-center text-sm text-muted">
                    No tickets match your filters.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. Drag-and-Drop Board View */}
        {!loading && view === "board" && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STATUS_ORDER.map((colStatus) => {
              const colItems = visible.filter((t) => t.status === colStatus);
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
                    {colItems.map((t) => (
                      <div
                        key={t.id}
                        draggable={perm.edit}
                        onDragStart={() => setDraggedId(t.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverStatus(null);
                        }}
                        onClick={() => setDetailId(t.id)}
                        className={`cursor-pointer rounded-xl border border-surface-border bg-surface p-3.5 transition-all hover:border-brand-primary/50 ${prioBorder[t.priority]} ${
                          draggedId === t.id ? "opacity-50" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold text-muted">
                            {t.id}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${prioTone[t.priority]}`}
                          >
                            {t.priority}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-bold text-foreground">
                          {t.subject}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {t.client} · {t.category}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between border-t border-surface-border/60 pt-2 text-[10px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {t.sla}
                          </span>
                          <span>{t.assignee.split(" ")[0]}</span>
                        </div>
                      </div>
                    ))}
                    {colItems.length === 0 && (
                      <p className="py-6 text-center text-[11px] text-muted/60">
                        Drop ticket here
                      </p>
                    )}
                  </div>
                  {perm.create && (
                    <button
                      type="button"
                      onClick={() => openCreate(colStatus)}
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

        {/* 3. Analytics View */}
        {!loading && view === "analytics" && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-surface-border bg-surface p-5">
              <h2 className="text-sm font-bold">Tickets by Category</h2>
              <p className="mb-3 text-xs text-muted">
                Issue distribution across categories
              </p>
              <div className="space-y-3">
                {categoryBreakdown.map(([cat, count]) => (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold">{cat}</span>
                      <span className="tabular-nums text-muted">{count}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
                      <div
                        className="nova-gradient h-full rounded-full"
                        style={{
                          width: `${Math.round((count / Math.max(1, tickets.length)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-surface-border bg-surface p-5">
              <h2 className="text-sm font-bold">Channel Mix</h2>
              <p className="mb-3 text-xs text-muted">
                Where client requests originate
              </p>
              <div className="space-y-3">
                {CHANNELS.map((ch) => {
                  const count = tickets.filter((t) => t.channel === ch).length;
                  return (
                    <div key={ch} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <ChannelIcon channel={ch} className="h-3.5 w-3.5" />
                          {ch}
                        </span>
                        <span className="tabular-nums text-muted">{count}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
                        <div
                          className="nova-gradient h-full rounded-full"
                          style={{
                            width: `${Math.round((count / Math.max(1, tickets.length)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-surface-border bg-surface p-5">
              <h2 className="text-sm font-bold">Staff Resolution Load</h2>
              <p className="mb-3 text-xs text-muted">
                Open vs resolved tickets per staff member
              </p>
              <div className="space-y-2.5">
                {staffPool.map((staff) => {
                  const openCnt = tickets.filter(
                    (t) => t.assignee === staff && t.status !== "Resolved"
                  ).length;
                  const resCnt = tickets.filter(
                    (t) => t.assignee === staff && t.status === "Resolved"
                  ).length;
                  return (
                    <div
                      key={staff}
                      className="flex items-center justify-between rounded-xl border border-surface-border bg-background/50 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold">{staff}</span>
                      <span className="tabular-nums text-muted">
                        {openCnt} open · {resCnt} resolved
                      </span>
                    </div>
                  );
                })}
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

      {/* Slide-Over Create Ticket Drawer (Matches Clients/Projects/Follow-ups) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createTicket(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col border-l border-surface-border bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-surface-border px-6 py-4">
              <div>
                <span className="text-[10px] font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
                  Support Desk · Ticket Intake
                </span>
                <h2 className="text-base font-bold">New Support Ticket</h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* 1. Ticket Identity */}
              <div className="space-y-3">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  1. Ticket Identity &amp; Client
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Subject / Issue *
                  </label>
                  <input
                    autoFocus
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Website contact form not sending leads"
                    className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted">
                      Client / Brand Name *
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
                      value={client}
                      onChange={(e) => setClient(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option value="">Select a client...</option>
                      {clientNames.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Issue Category
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          category === cat
                            ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                            : "border border-surface-border bg-background text-muted hover:text-foreground"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 2. Channel, SLA & Assignment */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  2. Channel, Priority &amp; Staff Assignment
                </p>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Intake Channel
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CHANNELS.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setChannel(ch)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                          channel === ch
                            ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                            : "border border-surface-border bg-background text-muted hover:text-foreground"
                        }`}
                      >
                        <ChannelIcon channel={ch} />
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as TicketPriority)
                      }
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as TicketStatus)
                      }
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Assigned Staff
                    </label>
                    <select
                      value={assignee}
                      onChange={(e) => setAssignee(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs"
                    >
                      <option value="">Select staff...</option>
                      {staffPool.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 3. Details */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  3. Issue Description
                </p>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the client issue, steps to reproduce, or urgency..."
                  className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-surface-border px-6 py-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!subject.trim() || !client.trim()}
                onClick={() => createTicket(true)}
                className="rounded-xl border border-brand-primary/40 bg-brand-primary/10 px-4 py-2 text-xs font-semibold text-brand-primary hover:bg-brand-primary/15 disabled:opacity-50"
              >
                Save &amp; Add Another
              </button>
              <button
                type="submit"
                disabled={!subject.trim() || !client.trim()}
                className="nova-gradient rounded-xl px-5 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-50"
              >
                Create Ticket
              </button>
            </div>
          </form>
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
                Delete Ticket?
              </h3>
            </div>
            <p className="mt-2 text-xs text-muted">
              Delete{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget.subject}
              </span>{" "}
              ({deleteTarget.id})? This cannot be undone.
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

      {/* Advanced Ticket Conversation & Resolution Drawer */}
      {detail && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
          onClick={() => setDetailId(null)}
        >
          <aside
            className="flex h-full w-full max-w-xl flex-col border-l border-surface-border bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-surface-border px-6 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-background px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                    {detail.id}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${prioTone[detail.priority]}`}
                  >
                    {detail.priority}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusTone[detail.status]}`}
                  >
                    {detail.status}
                  </span>
                  <span className="rounded bg-brand-primary/10 px-2 py-0.5 text-[10px] font-semibold text-brand-primary">
                    {detail.category}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold">{detail.subject}</h2>
                <p className="text-xs text-muted">
                  {detail.client} · {detail.channel} · SLA: {detail.sla}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailId(null)}
                className="rounded-lg p-1.5 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live Ticket Controls */}
            <div className="grid grid-cols-3 gap-2.5 border-b border-surface-border bg-background/40 px-6 py-3">
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-muted">
                  Status
                </label>
                <select
                  disabled={!perm.edit}
                  value={detail.status}
                  onChange={(e) => {
                    const next = e.target.value as TicketStatus;
                    patchTicket(
                      detail.id,
                      {
                        status: next,
                        sla: next === "Resolved" ? "Met" : detail.sla,
                      },
                      `Status set to ${next}.`
                    );
                  }}
                  className="w-full rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-xs font-semibold"
                >
                  {STATUS_ORDER.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-muted">
                  Priority
                </label>
                <select
                  disabled={!perm.edit}
                  value={detail.priority}
                  onChange={(e) =>
                    patchTicket(
                      detail.id,
                      { priority: e.target.value as TicketPriority },
                      "Priority updated."
                    )
                  }
                  className="w-full rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-xs font-semibold"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-muted">
                  Assigned Staff
                </label>
                <select
                  disabled={!perm.edit}
                  value={detail.assignee}
                  onChange={(e) =>
                    patchTicket(
                      detail.id,
                      { assignee: e.target.value },
                      "Assigned staff updated."
                    )
                  }
                  className="w-full rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-xs font-semibold"
                >
                  <option value="Unassigned">Unassigned</option>
                  {staffPool.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Thread */}
            <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
              {detail.thread.map((m, i) => {
                if (m.from === "note") {
                  return (
                    <div
                      key={i}
                      className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between text-[10px] font-semibold text-amber-500">
                        <span className="inline-flex items-center gap-1">
                          <Lock className="h-3 w-3" /> Internal Staff Note ·{" "}
                          {m.author ?? "Staff"}
                        </span>
                        <span>{m.time}</span>
                      </div>
                      <p className="mt-1 text-foreground">{m.text}</p>
                    </div>
                  );
                }
                return (
                  <div
                    key={i}
                    className={`flex ${m.from === "agent" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs ${
                        m.from === "agent"
                          ? "nova-gradient text-white"
                          : "border border-surface-border bg-background/70"
                      }`}
                    >
                      <p>{m.text}</p>
                      <p className="mt-1 text-[10px] opacity-75">
                        {m.from === "agent"
                          ? m.author || "Staff"
                          : m.author || detail.client}{" "}
                        · {m.time}
                      </p>
                    </div>
                  </div>
                );
              })}

              {detail.status === "Resolved" && (
                <div className="rounded-xl border border-brand-green/25 bg-brand-green/10 p-3 text-center">
                  <p className="text-xs font-semibold text-brand-teal dark:text-brand-green">
                    CSAT Rating ({detail.csat ?? 0}/5)
                  </p>
                  <div className="mt-1.5 flex items-center justify-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        disabled={!perm.edit}
                        onClick={() =>
                          patchTicket(
                            detail.id,
                            { csat: star },
                            `CSAT set to ${star}/5.`
                          )
                        }
                        className="p-0.5 text-brand-teal dark:text-brand-green"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            (detail.csat ?? 0) >= star
                              ? "fill-current"
                              : "opacity-35"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Reply / Internal Note Composer */}
            {perm.edit && detail.status !== "Resolved" ? (
              <div className="space-y-2.5 border-t border-surface-border px-6 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-surface-border bg-background p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setReplyMode("agent")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                        replyMode === "agent"
                          ? "nova-gradient text-white"
                          : "text-muted"
                      }`}
                    >
                      <User className="h-3 w-3" /> Reply to Client
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyMode("note")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                        replyMode === "note"
                          ? "bg-amber-500/20 text-amber-500"
                          : "text-muted"
                      }`}
                    >
                      <Lock className="h-3 w-3" /> Internal Note
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patchTicket(
                        detail.id,
                        { status: "Resolved", sla: "Met", csat: 5 },
                        "Ticket resolved · CSAT ready."
                      )
                    }
                    className="rounded-lg border border-brand-green/30 bg-brand-green/10 px-3 py-1 text-[11px] font-semibold text-brand-teal hover:bg-brand-green/20 dark:text-brand-green"
                  >
                    ✓ Mark Resolved
                  </button>
                </div>

                {replyMode === "agent" && (
                  <div className="flex flex-wrap gap-1">
                    {CANNED_REPLIES.map((txt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setReply(txt)}
                        className="rounded-md border border-surface-border bg-background px-2 py-0.5 text-[10px] text-muted hover:border-brand-primary/40 hover:text-brand-primary"
                      >
                        Macro #{idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={sendReply} className="flex items-center gap-2">
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={
                      replyMode === "note"
                        ? "Add private staff note (client won't see)..."
                        : "Write reply to client..."
                    }
                    className="flex-1 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!reply.trim()}
                    className="nova-gradient rounded-xl p-2.5 text-white disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            ) : detail.status === "Resolved" ? (
              <div className="flex items-center justify-between border-t border-surface-border px-6 py-4 text-xs">
                <span className="font-semibold text-brand-teal dark:text-brand-green">
                  ✓ Ticket resolved
                </span>
                {perm.edit && (
                  <button
                    type="button"
                    onClick={() =>
                      patchTicket(
                        detail.id,
                        { status: "Open", sla: defaultSlaFor(detail.priority) },
                        "Ticket reopened."
                      )
                    }
                    className="rounded-lg border border-surface-border px-3 py-1.5 font-semibold text-muted hover:text-foreground"
                  >
                    Reopen Ticket
                  </button>
                )}
              </div>
            ) : null}
          </aside>
        </div>
      )}
    </>
  );
}
