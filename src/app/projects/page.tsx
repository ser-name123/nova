"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  Clock,
  Columns3,
  Download,
  Filter,
  IndianRupee,
  LayoutList,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { MiniSparkline } from "@/components/charts/MiniCharts";
import { usePermissions } from "@/lib/permissions";
import type {
  ProjectPriority,
  ProjectRecord,
  ProjectStatus,
  ProjectTask,
} from "@/lib/projects";
import type { ServiceRecord } from "@/lib/services";
import type { ProposalRecord } from "@/lib/proposals";
import type { QuoteRecord } from "@/lib/quotations";
import {
  ProjectDetailDrawer,
  type TeamMember,
} from "@/components/projects/ProjectDetailDrawer";

const STATUSES: ProjectStatus[] = [
  "Planning",
  "In Progress",
  "Under Review",
  "Completed",
];

const DEFAULT_TEAM_POOL: TeamMember[] = [
  { id: "AS", name: "Aarav Sharma" },
  { id: "NK", name: "Neha Kapoor" },
  { id: "VP", name: "Vikram Patel" },
  { id: "IR", name: "Ishita Rao" },
  { id: "RM", name: "Rohan M." },
  { id: "SQ", name: "Sana Qureshi" },
];

const CATEGORIES: Record<string, string[]> = {
  "Website Development": [
    "Discovery & Requirements",
    "Wireframes & UX",
    "UI Design",
    "Development",
    "QA & Testing",
    "Launch & Handover",
  ],
  "SEO Campaign": [
    "Technical Audit",
    "Keyword Research",
    "On-Page Optimization",
    "Content Plan",
    "Link Building",
    "Monthly Reporting",
  ],
  "Paid Ads": [
    "Account Setup",
    "Audience Research",
    "Creative Production",
    "Campaign Launch",
    "Optimization",
    "Performance Reporting",
  ],
  "Hosting & Cloud": [
    "Provision Server",
    "Site Migration",
    "SSL & Security",
    "DNS Setup",
    "Monitoring Setup",
  ],
};

const STANDARD_WORKFLOW_TASKS: ProjectTask[] = [
  { name: "Discovery & Kickoff", done: false, hours: 2 },
  { name: "Scope & Architecture", done: false, hours: 3 },
  { name: "Core Execution", done: false, hours: 8 },
  { name: "Internal QA & Review", done: false, hours: 2 },
  { name: "Client Sign-Off & Handover", done: false, hours: 1 },
];

const mkTasks = (cat: string, doneCount = 0): ProjectTask[] =>
  (CATEGORIES[cat] ?? []).map((name, i) => ({ name, done: i < doneCount }));

const priorityTone: Record<ProjectPriority, string> = {
  High: "bg-rose-500/10 text-rose-500",
  Medium: "bg-amber-500/10 text-amber-500",
  Low: "bg-sky-500/10 text-sky-500",
};

const priorityWeight: Record<ProjectPriority, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

const statusTone: Record<ProjectStatus, string> = {
  Planning: "bg-sky-500/10 text-sky-500",
  "In Progress": "bg-brand-primary/10 text-brand-primary",
  "Under Review": "bg-violet-500/10 text-violet-500",
  Completed: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
};

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseDateMs(s: string): number {
  const trimmed = s.trim();
  if (!trimmed) return Number.MAX_SAFE_INTEGER;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T00:00:00`).getTime();
  }
  const m = /(\d{1,2})\s+([a-zA-Z]{3})/.exec(trimmed);
  if (m) {
    const day = parseInt(m[1], 10);
    const mon = MONTHS[m[2].toLowerCase()] ?? 0;
    return new Date(new Date().getFullYear(), mon, day).getTime();
  }
  return Number.MAX_SAFE_INTEGER;
}

function toIsoDate(s: string): string {
  const trimmed = s.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const m = /(\d{1,2})\s+([a-zA-Z]{3})/.exec(trimmed);
  if (m) {
    const day = String(parseInt(m[1], 10)).padStart(2, "0");
    const monIdx = MONTHS[m[2].toLowerCase()];
    if (monIdx !== undefined) {
      const mon = String(monIdx + 1).padStart(2, "0");
      return `${new Date().getFullYear()}-${mon}-${day}`;
    }
  }
  return "";
}

function formatDisplayDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [, , d] = iso.split("-");
  const m = parseInt(iso.split("-")[1], 10) - 1;
  return `${parseInt(d, 10)} ${MONTH_NAMES[m] ?? ""}`.trim();
}

const progressOf = (p: ProjectRecord) =>
  p.tasks.length
    ? Math.round((p.tasks.filter((t) => t.done).length / p.tasks.length) * 100)
    : p.status === "Completed"
      ? 100
      : 0;

const hoursOf = (p: ProjectRecord) =>
  p.tasks.reduce((sum, t) => sum + (t.hours ?? 0), 0);

const isAtRisk = (p: ProjectRecord) =>
  p.status !== "Completed" &&
  (progressOf(p) < 50 || (p.priority === "High" && progressOf(p) < 75));

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

type SortKey = "default" | "priority" | "budget" | "progress" | "due";
type ViewMode = "board" | "list" | "timeline" | "tasks" | "insights";

const priorityLeftBorder: Record<ProjectPriority, string> = {
  High: "border-l-2 border-l-rose-500",
  Medium: "border-l-2 border-l-amber-500",
  Low: "border-l-2 border-l-sky-500",
};

const stageBarColor: Record<ProjectStatus, string> = {
  Planning: "bg-sky-500",
  "In Progress": "bg-brand-primary",
  "Under Review": "bg-violet-500",
  Completed: "bg-brand-green",
};

export default function ProjectsPage() {
  const { can } = usePermissions();
  const perm = {
    create: can("Projects & Tasks", "create"),
    edit: can("Projects & Tasks", "edit"),
    del: can("Projects & Tasks", "del"),
  };

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [clientOptions, setClientOptions] = useState<string[]>([]);
  const [servicesCatalog, setServicesCatalog] = useState<ServiceRecord[]>([]);
  const [proposalsCatalog, setProposalsCatalog] = useState<ProposalRecord[]>([]);
  const [quotesCatalog, setQuotesCatalog] = useState<QuoteRecord[]>([]);
  const [teamPool, setTeamPool] = useState<TeamMember[]>(DEFAULT_TEAM_POOL);
  const [scopedClientName, setScopedClientName] = useState<string | null>(null);

  const [view, setView] = useState<ViewMode>("board");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [filterPriority, setFilterPriority] = useState<string>("All");
  const [filterCategory, setFilterCategory] = useState<string>("All");
  const [filterClient, setFilterClient] = useState<string>("All");
  const [filterMember, setFilterMember] = useState<string>("All");
  const [onlyAtRisk, setOnlyAtRisk] = useState(false);
  const [onlyActive, setOnlyActive] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("default");
  const [taskViewFilter, setTaskViewFilter] = useState<"all" | "open" | "done">("open");

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<ProjectStatus | null>(null);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);

  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "err" } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Form Drawer state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [importRef, setImportRef] = useState("");
  const [title, setTitle] = useState("");
  const [client, setClient] = useState("");
  const [customClientMode, setCustomClientMode] = useState(false);
  const [category, setCategory] = useState("");
  const [selectedSubServices, setSelectedSubServices] = useState<string[]>([]);
  const [addingService, setAddingService] = useState(false);
  const [newServiceName, setNewServiceName] = useState("");
  const [addingSubService, setAddingSubService] = useState(false);
  const [newSubServiceName, setNewSubServiceName] = useState("");
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [priority, setPriority] = useState<ProjectPriority>("Medium");
  const [status, setStatus] = useState<ProjectStatus>("Planning");
  const [team, setTeam] = useState<string[]>([]);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [newTaskDraft, setNewTaskDraft] = useState("");
  const [newTaskAssigneeDraft, setNewTaskAssigneeDraft] = useState("");
  const [newTaskHoursDraft, setNewTaskHoursDraft] = useState("2");
  const [budget, setBudget] = useState("2.00");
  const [startDate, setStartDate] = useState("");
  const [due, setDue] = useState("");

  function notify(msg: string, tone: "ok" | "err" = "ok") {
    setToast({ msg, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/projects", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      fetch("/api/clients", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      fetch("/api/admin/users", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
      fetch("/api/admin/services", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
      fetch("/api/proposals", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
      fetch("/api/quotations", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
    ]).then(([projRes, meRes, clRes, usersRes, srvRes, propRes, quoteRes]) => {
      if (!active) return;
      let clientFilterName: string | null = null;
      const u = meRes?.user;
      if (
        u &&
        (u.role === "Client Portal" || u.role === "Client") &&
        Array.isArray(clRes?.clients)
      ) {
        const match = clRes.clients.find(
          (c: { email?: string; contactName?: string; name?: string }) =>
            (u.email && c.email?.toLowerCase() === u.email.toLowerCase()) ||
            (u.name && c.contactName?.toLowerCase() === u.name.toLowerCase())
        );
        if (match?.name) {
          clientFilterName = match.name;
          setScopedClientName(match.name);
        }
      }

      if (Array.isArray(clRes?.clients)) {
        const names = Array.from(
          new Set(
            clRes.clients
              .map((c: { name?: string }) => String(c.name ?? "").trim())
              .filter(Boolean)
          )
        ) as string[];
        setClientOptions(names.sort());
      }

      const usersList = (
        usersRes as { users?: { name?: string; role?: string }[] }
      )?.users;
      if (Array.isArray(usersList) && usersList.length > 0) {
        const merged = new Map<string, TeamMember>();
        for (const m of DEFAULT_TEAM_POOL) merged.set(m.id, m);
        for (const usr of usersList) {
          if (!usr.name || usr.role === "Client Portal") continue;
          const id = initialsFor(usr.name);
          if (!merged.has(id)) merged.set(id, { id, name: usr.name });
        }
        setTeamPool(Array.from(merged.values()));
      }

      const srvList = (srvRes as { services?: ServiceRecord[] })?.services;
      if (Array.isArray(srvList) && srvList.length > 0) {
        setServicesCatalog(srvList);
      }

      const propList = (propRes as { proposals?: ProposalRecord[] })?.proposals;
      if (Array.isArray(propList)) setProposalsCatalog(propList);

      const quoteList = (quoteRes as { quotes?: QuoteRecord[] })?.quotes;
      if (Array.isArray(quoteList)) setQuotesCatalog(quoteList);

      if (Array.isArray(projRes?.projects)) {
        setProjects(
          clientFilterName
            ? projRes.projects.filter(
                (p: ProjectRecord) =>
                  p.client.toLowerCase() === clientFilterName!.toLowerCase()
              )
            : projRes.projects
        );
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const hasActiveFilters =
    search.trim() !== "" ||
    filterStatus !== "All" ||
    filterPriority !== "All" ||
    filterCategory !== "All" ||
    filterClient !== "All" ||
    filterMember !== "All" ||
    onlyAtRisk ||
    onlyActive ||
    sortBy !== "default";

  function resetFilters() {
    setSearch("");
    setFilterStatus("All");
    setFilterPriority("All");
    setFilterCategory("All");
    setFilterClient("All");
    setFilterMember("All");
    setOnlyAtRisk(false);
    setOnlyActive(false);
    setSortBy("default");
  }

  // Deep-link support: /projects?client=<name>&view=running|done — lets the
  // Clients page jump straight to a client's running or completed projects.
  // We FULLY sync the three deep-link-controlled filters so a lingering status
  // filter (e.g. from a previous "Done" jump) can never poison a "Running" jump.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const client = sp.get("client");
    const view = sp.get("view");
    if (!client && !view) return; // no deep-link → keep defaults
    setFilterClient(client || "All");
    setFilterStatus(view === "done" ? "Completed" : "All");
    setOnlyActive(view === "running");
    setView("board");
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = projects.filter((p) => {
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.client.toLowerCase().includes(q) &&
        !p.id.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filterStatus !== "All" && p.status !== filterStatus) return false;
      if (filterPriority !== "All" && p.priority !== filterPriority) return false;
      if (filterCategory !== "All" && p.category !== filterCategory) return false;
      if (filterClient !== "All" && p.client !== filterClient) return false;
      if (filterMember !== "All" && !p.team.includes(filterMember)) return false;
      if (onlyAtRisk && !isAtRisk(p)) return false;
      if (onlyActive && p.status === "Completed") return false;
      return true;
    });

    if (sortBy === "default") return filtered;
    return [...filtered].sort((a, b) => {
      if (sortBy === "priority")
        return priorityWeight[b.priority] - priorityWeight[a.priority];
      if (sortBy === "budget") return b.budget - a.budget;
      if (sortBy === "progress") return progressOf(a) - progressOf(b);
      if (sortBy === "due") return parseDateMs(a.due) - parseDateMs(b.due);
      return 0;
    });
  }, [
    projects,
    search,
    filterStatus,
    filterPriority,
    filterCategory,
    filterClient,
    filterMember,
    onlyAtRisk,
    onlyActive,
    sortBy,
  ]);

  const stats = useMemo(() => {
    const active = projects.filter((p) => p.status !== "Completed");
    const budgetSum = projects.reduce((s, p) => s + p.budget, 0);
    const activeBudget = active.reduce((s, p) => s + p.budget, 0);
    const totalTasks = projects.reduce((s, p) => s + p.tasks.length, 0);
    const doneTasks = projects.reduce(
      (s, p) => s + p.tasks.filter((t) => t.done).length,
      0
    );
    const avg = Math.round(
      projects.reduce((s, p) => s + progressOf(p), 0) /
        Math.max(1, projects.length)
    );
    const atRisk = projects.filter(isAtRisk).length;
    const highCount = active.filter((p) => p.priority === "High").length;
    return {
      active: active.length,
      budgetSum,
      activeBudget,
      totalTasks,
      doneTasks,
      avg,
      atRisk,
      highCount,
    };
  }, [projects]);

  const KPIS = [
    {
      label: "Active Projects",
      value: `${stats.active}`,
      delta: `${projects.length - stats.active} completed · ${projects.length} total`,
      color: "#0f67a6",
      spark: [12, 14, 15, 16, 18, Math.max(1, stats.active)],
    },
    {
      label: "Managed Budget",
      value: `₹${stats.budgetSum.toFixed(1)}L`,
      delta: `₹${stats.activeBudget.toFixed(1)}L active delivery`,
      color: "#0eb57d",
      spark: [6, 7, 8, 9, 10, Math.max(1, stats.budgetSum)],
    },
    {
      label: "Task Completion",
      value: `${stats.avg}%`,
      delta: `${stats.doneTasks}/${stats.totalTasks} deliverables done`,
      color: "#1677e8",
      spark: [40, 48, 55, 60, 64, Math.max(5, stats.avg)],
    },
    {
      label: "At Risk / High Priority",
      value: `${stats.atRisk}`,
      delta: `${stats.highCount} high-priority active`,
      color: "#d97706",
      spark: [4, 3, 2, 3, 2, Math.max(1, stats.atRisk)],
    },
  ];

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const activeServices = useMemo(
    () => servicesCatalog.filter((s) => s.is_active),
    [servicesCatalog]
  );

  const selectedServiceObj = useMemo(
    () =>
      activeServices.find(
        (s) => s.name.toLowerCase() === category.toLowerCase()
      ) ?? null,
    [activeServices, category]
  );

  const suggestedBudgetLakhs = useMemo(() => {
    if (!selectedServiceObj || selectedSubServices.length === 0) return 0;
    const totalInr = selectedServiceObj.sub_services
      .filter((sub) =>
        selectedSubServices.some(
          (sel) => sel.toLowerCase() === sub.name.toLowerCase()
        )
      )
      .reduce((sum, sub) => sum + (Number(sub.default_price) || 0), 0);
    return totalInr > 0 ? +(totalInr / 100000).toFixed(2) : 0;
  }, [selectedServiceObj, selectedSubServices]);

  const formDurationDays = useMemo(() => {
    if (!startDate || !due) return null;
    const s = parseDateMs(startDate);
    const d = parseDateMs(due);
    if (s === Number.MAX_SAFE_INTEGER || d === Number.MAX_SAFE_INTEGER) return null;
    return Math.round((d - s) / (1000 * 60 * 60 * 24));
  }, [startDate, due]);

  const formEstHours = useMemo(
    () => tasks.reduce((sum, t) => sum + (t.hours ?? 0), 0),
    [tasks]
  );

  const categoryFilterOptions = useMemo(() => {
    const set = new Set<string>(Object.keys(CATEGORIES));
    for (const s of activeServices) set.add(s.name);
    for (const p of projects) if (p.category) set.add(p.category);
    return Array.from(set);
  }, [activeServices, projects]);

  const clientFilterOptions = useMemo(() => {
    const set = new Set<string>(clientOptions);
    for (const p of projects) if (p.client) set.add(p.client);
    return Array.from(set).sort();
  }, [clientOptions, projects]);

  const allFlatTasks = useMemo(() => {
    const rows: {
      project: ProjectRecord;
      task: ProjectTask;
      taskIndex: number;
    }[] = [];
    for (const p of visible) {
      p.tasks.forEach((t, idx) => {
        if (taskViewFilter === "open" && t.done) return;
        if (taskViewFilter === "done" && !t.done) return;
        rows.push({ project: p, task: t, taskIndex: idx });
      });
    }
    return rows;
  }, [visible, taskViewFilter]);

  const clientMatrix = useMemo(() => {
    const map = new Map<
      string,
      {
        client: string;
        total: number;
        active: number;
        completed: number;
        budget: number;
        progressSum: number;
        atRisk: number;
      }
    >();
    for (const p of projects) {
      const key = p.client || "Unnamed Client";
      const cur = map.get(key) ?? {
        client: key,
        total: 0,
        active: 0,
        completed: 0,
        budget: 0,
        progressSum: 0,
        atRisk: 0,
      };
      cur.total += 1;
      if (p.status === "Completed") cur.completed += 1;
      else cur.active += 1;
      cur.budget += p.budget;
      cur.progressSum += progressOf(p);
      if (isAtRisk(p)) cur.atRisk += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.budget - a.budget);
  }, [projects]);

  const categoryStats = useMemo(() => {
    const map = new Map<
      string,
      { category: string; count: number; budget: number; progressSum: number }
    >();
    for (const p of projects) {
      const key = p.category || "General";
      const cur = map.get(key) ?? {
        category: key,
        count: 0,
        budget: 0,
        progressSum: 0,
      };
      cur.count += 1;
      cur.budget += p.budget;
      cur.progressSum += progressOf(p);
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.budget - a.budget);
  }, [projects]);

  function handleImportSource(refValue: string) {
    setImportRef(refValue);
    if (!refValue) return;
    if (refValue.startsWith("quote:")) {
      const qId = refValue.slice(6);
      const q = quotesCatalog.find((x) => x.id === qId);
      if (!q) return;
      setTitle(q.corporateMeta?.coverTitle || `${q.client} — ${q.type} Delivery`);
      setClient(q.client);
      setCustomClientMode(false);
      const totalInr = q.items.reduce((s, it) => s + it.qty * it.rate, 0);
      if (totalInr > 0) setBudget((totalInr / 100000).toFixed(2));
      const importedTasks: ProjectTask[] = [];
      for (const it of q.items) {
        if (Array.isArray(it.deliverables) && it.deliverables.length > 0) {
          for (const d of it.deliverables) {
            if (d.trim()) importedTasks.push({ name: d.trim(), done: false, hours: 3 });
          }
        } else if (it.desc?.trim()) {
          importedTasks.push({ name: it.desc.trim(), done: false, hours: 4 });
        }
      }
      if (importedTasks.length > 0) setTasks(importedTasks);
      notify(`Imported ${importedTasks.length} deliverables from Quotation ${q.id}.`);
    } else if (refValue.startsWith("prop:")) {
      const pId = refValue.slice(5);
      const pr = proposalsCatalog.find((x) => x.id === pId);
      if (!pr) return;
      setTitle(pr.title);
      setClient(pr.client);
      setCustomClientMode(false);
      if (pr.valueNum > 0) setBudget((pr.valueNum / 100000).toFixed(2));
      if (pr.timelineWeeks > 0) applySprintDays(pr.timelineWeeks * 7);
      const importedTasks =
        Array.isArray(pr.deliverables) && pr.deliverables.length > 0
          ? pr.deliverables
              .filter((d) => d.trim())
              .map((d) => ({ name: d.trim(), done: false, hours: 4 }))
          : pr.items
              .filter((it) => it.desc?.trim())
              .map((it) => ({ name: it.desc.trim(), done: false, hours: 4 }));
      if (importedTasks.length > 0) setTasks(importedTasks);
      notify(`Imported details from Proposal ${pr.id}.`);
    }
  }

  function applySprintDays(days: number) {
    const start = new Date();
    const end = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
    setStartDate(start.toISOString().slice(0, 10));
    setDue(end.toISOString().slice(0, 10));
  }

  async function bulkMoveStage(targetStatus: ProjectStatus) {
    if (!perm.edit || selectedIds.length === 0) return;
    const ids = [...selectedIds];
    setSelectedIds([]);
    await Promise.all(
      ids.map((id) => {
        const cur = projects.find((p) => p.id === id);
        if (!cur) return Promise.resolve();
        const nextTasks =
          targetStatus === "Completed"
            ? cur.tasks.map((t) => ({ ...t, done: true }))
            : cur.tasks;
        return patchProject(id, { status: targetStatus, tasks: nextTasks });
      })
    );
    notify(`Moved ${ids.length} projects to ${targetStatus}.`);
  }

  async function bulkSetPriority(targetPriority: ProjectPriority) {
    if (!perm.edit || selectedIds.length === 0) return;
    const ids = [...selectedIds];
    setSelectedIds([]);
    await Promise.all(
      ids.map((id) => patchProject(id, { priority: targetPriority }))
    );
    notify(`Updated priority to ${targetPriority} for ${ids.length} projects.`);
  }

  async function bulkDeleteSelected() {
    if (!perm.del || selectedIds.length === 0) return;
    const ids = [...selectedIds];
    setSelectedIds([]);
    const prevSnapshot = projects;
    setProjects((prev) => prev.filter((p) => !ids.includes(p.id)));
    try {
      await Promise.all(
        ids.map((id) =>
          fetch(`/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" }).then(
            (r) => {
              if (!r.ok) throw new Error("Delete failed");
            }
          )
        )
      );
      notify(`Deleted ${ids.length} projects.`);
    } catch {
      setProjects(prevSnapshot);
      notify("Failed to delete one or more projects.", "err");
    }
  }

  async function patchProject(
    id: string,
    patch: Partial<ProjectRecord>,
    successMsg?: string
  ) {
    const prevSnapshot = projects;
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Update failed");
      }
      if (successMsg) notify(successMsg, "ok");
    } catch (err) {
      setProjects(prevSnapshot);
      notify(
        err instanceof Error ? err.message : "Failed to save project update.",
        "err"
      );
    }
  }

  function pickCategory(cat: string) {
    setCategory(cat);
    setSelectedSubServices([]);
    setAddingSubService(false);
    setNewSubServiceName("");
    if (CATEGORIES[cat]) {
      setTasks(mkTasks(cat));
    } else {
      setTasks([]);
    }
  }

  function toggleSubService(subName: string) {
    const isSelected = selectedSubServices.includes(subName);
    if (isSelected) {
      setSelectedSubServices((prev) => prev.filter((x) => x !== subName));
      setTasks((prev) =>
        prev.filter((t) => t.name.toLowerCase() !== subName.toLowerCase())
      );
    } else {
      setSelectedSubServices((prev) => [...prev, subName]);
      setTasks((prev) => {
        if (prev.some((t) => t.name.toLowerCase() === subName.toLowerCase())) {
          return prev;
        }
        return [...prev, { name: subName, done: false, hours: 4 }];
      });
    }
  }

  async function handleCreateService() {
    const name = newServiceName.trim();
    if (!name || savingCatalog) return;
    setSavingCatalog(true);
    try {
      const res = await fetch("/api/admin/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.service) {
        throw new Error(data?.error || "Failed to add service");
      }
      const created: ServiceRecord = {
        ...data.service,
        sub_services: data.service.sub_services ?? [],
      };
      setServicesCatalog((prev) => [...prev, created]);
      setNewServiceName("");
      setAddingService(false);
      pickCategory(created.name);
      notify(`Service "${created.name}" added to database.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to add service.",
        "err"
      );
    } finally {
      setSavingCatalog(false);
    }
  }

  async function handleCreateSubService() {
    const name = newSubServiceName.trim();
    if (!name || !selectedServiceObj || savingCatalog) return;
    setSavingCatalog(true);
    try {
      const res = await fetch("/api/admin/sub-services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: selectedServiceObj.id,
          name,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.sub_service) {
        throw new Error(data?.error || "Failed to add sub-category");
      }
      const createdSub = data.sub_service;
      setServicesCatalog((prev) =>
        prev.map((svc) =>
          svc.id === selectedServiceObj.id
            ? { ...svc, sub_services: [...svc.sub_services, createdSub] }
            : svc
        )
      );
      setNewSubServiceName("");
      setAddingSubService(false);
      setSelectedSubServices((prev) => [...prev, createdSub.name]);
      setTasks((prev) =>
        prev.some(
          (t) => t.name.toLowerCase() === createdSub.name.toLowerCase()
        )
          ? prev
          : [...prev, { name: createdSub.name, done: false, hours: 4 }]
      );
      notify(`Sub-category "${createdSub.name}" added.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to add sub-category.",
        "err"
      );
    } finally {
      setSavingCatalog(false);
    }
  }

  function openCreate(initialStatus: ProjectStatus = "Planning") {
    setEditingId(null);
    setImportRef("");
    setTitle("");
    setClient("");
    setCustomClientMode(false);
    setCategory("");
    setSelectedSubServices([]);
    setAddingService(false);
    setAddingSubService(false);
    setPriority("Medium");
    setStatus(initialStatus);
    setTeam([]);
    setTasks([]);
    setNewTaskDraft("");
    setNewTaskAssigneeDraft("");
    setNewTaskHoursDraft("2");
    setBudget("2.00");
    setStartDate("");
    setDue("");
    setWizardOpen(true);
  }

  function openEdit(p: ProjectRecord) {
    setEditingId(p.id);
    setTitle(p.title);
    setClient(p.client);
    setCustomClientMode(false);
    setCategory(p.category);
    const matched = activeServices.find(
      (s) => s.name.toLowerCase() === p.category.toLowerCase()
    );
    const subNames = new Set(
      (matched?.sub_services ?? []).map((sub) => sub.name.toLowerCase())
    );
    setSelectedSubServices(
      p.tasks.filter((t) => subNames.has(t.name.toLowerCase())).map((t) => t.name)
    );
    setAddingService(false);
    setAddingSubService(false);
    setPriority(p.priority);
    setStatus(p.status);
    setTeam(p.team);
    setTasks(p.tasks.map((t) => ({ ...t })));
    setNewTaskDraft("");
    setNewTaskAssigneeDraft(p.team[0] ?? "");
    setNewTaskHoursDraft("2");
    setBudget(String(p.budget));
    setStartDate(toIsoDate(p.startDate) || p.startDate);
    setDue(toIsoDate(p.due) || p.due);
    setWizardOpen(true);
  }

  function duplicateProject(p: ProjectRecord) {
    setEditingId(null);
    setTitle(`${p.title} (Copy)`);
    setClient(p.client);
    setCustomClientMode(false);
    setCategory(p.category);
    setSelectedSubServices([]);
    setAddingService(false);
    setAddingSubService(false);
    setPriority(p.priority);
    setStatus("Planning");
    setTeam([...p.team]);
    setTasks(p.tasks.map((t) => ({ ...t, done: false })));
    setNewTaskDraft("");
    setNewTaskAssigneeDraft(p.team[0] ?? "");
    setNewTaskHoursDraft("2");
    setBudget(String(p.budget));
    setStartDate(toIsoDate(p.startDate) || p.startDate);
    setDue(toIsoDate(p.due) || p.due);
    setWizardOpen(true);
  }

  function toggleTeam(id: string) {
    setTeam((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleTask(i: number) {
    setTasks((prev) =>
      prev.map((t, j) => (j === i ? { ...t, done: !t.done } : t))
    );
  }

  async function save(keepOpen = false) {
    const maxNum = projects.reduce((mx, p) => {
      const m = /^PRJ-(\d+)$/.exec(p.id);
      return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
    }, 200);
    const formattedStart = startDate ? formatDisplayDate(startDate) : "Today";
    const formattedDue = due ? formatDisplayDate(due) : "TBD";
    const base: ProjectRecord = {
      id: editingId ?? `PRJ-${maxNum + 1}`,
      title: title.trim() || `${category || "New"} Project`,
      client: client.trim() || "Unnamed Client",
      due: formattedDue,
      status,
      priority,
      budget: parseFloat(budget) || 0,
      team,
      category: category.trim() || "General",
      tasks,
      startDate: formattedStart,
    };

    const prevSnapshot = projects;
    if (!keepOpen) setWizardOpen(false);

    if (editingId) {
      setProjects((prev) =>
        prev.map((p) => (p.id === editingId ? base : p))
      );
      try {
        const res = await fetch(
          `/api/projects/${encodeURIComponent(editingId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(base),
          }
        );
        if (!res.ok) throw new Error("Failed to update project");
        notify(`Project ${editingId} updated & saved.`);
      } catch (err) {
        setProjects(prevSnapshot);
        notify(
          err instanceof Error ? err.message : "Failed to update project.",
          "err"
        );
      }
    } else {
      setProjects((prev) => [base, ...prev]);
      try {
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(base),
        });
        if (!res.ok) throw new Error("Failed to create project");
        notify(`Project ${base.id} created & saved.`);
        if (keepOpen) {
          openCreate(status);
        }
      } catch (err) {
        setProjects(prevSnapshot);
        notify(
          err instanceof Error ? err.message : "Failed to create project.",
          "err"
        );
      }
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const prevSnapshot = projects;
    setDeleteTarget(null);
    if (activeProjectId === id) setActiveProjectId(null);
    setProjects((prev) => prev.filter((p) => p.id !== id));

    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete project");
      notify(`Project ${id} deleted.`);
    } catch (err) {
      setProjects(prevSnapshot);
      notify(
        err instanceof Error ? err.message : "Failed to delete project.",
        "err"
      );
    }
  }

  function advanceStage(id: string) {
    if (!perm.edit) return;
    const current = projects.find((p) => p.id === id);
    if (!current) return;
    const idx = STATUSES.indexOf(current.status);
    const next = STATUSES[Math.min(idx + 1, STATUSES.length - 1)];
    if (next === current.status) return;
    const nextTasks =
      next === "Completed"
        ? current.tasks.map((t) => ({ ...t, done: true }))
        : current.tasks;
    patchProject(id, { status: next, tasks: nextTasks }, `Moved to ${next}.`);
  }

  function handleDropOnStatus(targetStatus: ProjectStatus) {
    setDragOverStatus(null);
    if (!perm.edit || !draggedId) return;
    const current = projects.find((p) => p.id === draggedId);
    setDraggedId(null);
    if (!current || current.status === targetStatus) return;
    const nextTasks =
      targetStatus === "Completed"
        ? current.tasks.map((t) => ({ ...t, done: true }))
        : current.tasks;
    patchProject(
      current.id,
      { status: targetStatus, tasks: nextTasks },
      `Moved ${current.id} to ${targetStatus}.`
    );
  }

  function exportCsv() {
    const headers = [
      "ID",
      "Title",
      "Client",
      "Category",
      "Status",
      "Priority",
      "Budget (L)",
      "Progress %",
      "Tasks Done",
      "Total Tasks",
      "Est Hours",
      "Team",
      "Start Date",
      "Due Date",
    ];
    const rows = visible.map((p) => [
      p.id,
      p.title,
      p.client,
      p.category,
      p.status,
      p.priority,
      p.budget,
      progressOf(p),
      p.tasks.filter((t) => t.done).length,
      p.tasks.length,
      hoursOf(p),
      p.team.join("|"),
      p.startDate,
      p.due,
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
    a.download = `nova-projects-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${visible.length} projects to CSV.`);
  }

  const doneTasks = tasks.filter((t) => t.done).length;

  function addDraftTask() {
    if (!newTaskDraft.trim()) return;
    const hrs = parseFloat(newTaskHoursDraft);
    setTasks((prev) => [
      ...prev,
      {
        name: newTaskDraft.trim(),
        done: false,
        ...(newTaskAssigneeDraft ? { assignee: newTaskAssigneeDraft } : {}),
        ...(Number.isFinite(hrs) && hrs > 0 ? { hours: hrs } : {}),
      },
    ]);
    setNewTaskDraft("");
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !client.trim()) return;
    save();
  }

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
              Module 03 · Project Delivery
            </span>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold">Projects Workspace</h1>
              {scopedClientName && (
                <span className="rounded-full bg-brand-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                  Client Portal · {scopedClientName}
                </span>
              )}
            </div>
            <p className="text-sm text-muted">
              Interactive task checklists, drag-and-drop delivery stages, team workload &amp; budget tracking.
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
            {!scopedClientName && perm.create && (
              <button
                type="button"
                onClick={() => openCreate("Planning")}
                className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
              >
                <Plus className="h-4 w-4" /> New Project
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

        {/* Pipeline Health & Stage Distribution Bar */}
        {!loading && projects.length > 0 && (
          <div className="rounded-2xl border border-surface-border bg-surface/70 px-4 py-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-muted">
                Delivery Stage Distribution ({projects.length} projects · ₹
                {stats.budgetSum.toFixed(1)}L)
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {STATUSES.map((s) => {
                  const count = projects.filter((p) => p.status === s).length;
                  const stageBudget = projects
                    .filter((p) => p.status === s)
                    .reduce((sum, p) => sum + p.budget, 0);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        setFilterStatus((prev) => (prev === s ? "All" : s))
                      }
                      className={`inline-flex items-center gap-1.5 font-medium transition-opacity hover:opacity-80 ${
                        filterStatus === s ? "underline" : ""
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${stageBarColor[s]}`}
                      />
                      <span className="text-foreground">{s}:</span>
                      <span className="tabular-nums text-muted">
                        {count} (₹{stageBudget.toFixed(1)}L)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-background">
              {STATUSES.map((s) => {
                const count = projects.filter((p) => p.status === s).length;
                if (count === 0) return null;
                const pct = (count / projects.length) * 100;
                return (
                  <div
                    key={s}
                    title={`${s}: ${count} projects`}
                    className={`${stageBarColor[s]} h-full transition-all`}
                    style={{ width: `${pct}%` }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Toolbar: Views + Search + Filters + Sort */}
        <div className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-surface-border bg-background p-1">
              <button
                type="button"
                onClick={() => setView("board")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "board"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" /> Kanban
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
                onClick={() => setView("timeline")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "timeline"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <CalendarRange className="h-3.5 w-3.5" /> Timeline
              </button>
              <button
                type="button"
                onClick={() => setView("tasks")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "tasks"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" /> All Tasks
              </button>
              <button
                type="button"
                onClick={() => setView("insights")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === "insights"
                    ? "nova-gradient text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" /> Insights
              </button>
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <div className="relative w-full sm:w-60">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search project, client, ID..."
                  className="w-full rounded-lg border border-surface-border bg-background py-1.5 pr-3 pl-8 text-xs focus:border-brand-primary focus:outline-none"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="rounded-lg border border-surface-border bg-background px-2.5 py-1.5 text-xs text-muted focus:border-brand-primary focus:outline-none"
              >
                <option value="default">Sort: Default</option>
                <option value="priority">Sort: Priority (High→Low)</option>
                <option value="budget">Sort: Budget (High→Low)</option>
                <option value="progress">Sort: Progress (Low→High)</option>
                <option value="due">Sort: Due Date</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-surface-border/70 pt-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
              <Filter className="h-3 w-3" /> Filters:
            </span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] text-foreground focus:border-brand-primary focus:outline-none"
            >
              <option value="All">All Stages</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] text-foreground focus:border-brand-primary focus:outline-none"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] text-foreground focus:border-brand-primary focus:outline-none"
            >
              <option value="All">All Categories</option>
              {categoryFilterOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {!scopedClientName && (
              <select
                value={filterClient}
                onChange={(e) => setFilterClient(e.target.value)}
                className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] text-foreground focus:border-brand-primary focus:outline-none"
              >
                <option value="All">All Clients</option>
                {clientFilterOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            <select
              value={filterMember}
              onChange={(e) => setFilterMember(e.target.value)}
              className="rounded-lg border border-surface-border bg-background px-2.5 py-1 text-[11px] text-foreground focus:border-brand-primary focus:outline-none"
            >
              <option value="All">All Team</option>
              {teamPool.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} · {m.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyAtRisk((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                onlyAtRisk
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-500"
                  : "border-surface-border bg-background text-muted hover:text-foreground"
              }`}
            >
              <AlertTriangle className="h-3 w-3" /> At Risk
            </button>

            <button
              type="button"
              onClick={() => setOnlyActive((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                onlyActive
                  ? "border-brand-primary/40 bg-brand-primary/15 text-brand-primary"
                  : "border-surface-border bg-background text-muted hover:text-foreground"
              }`}
            >
              <Clock className="h-3 w-3" /> Running only
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline"
              >
                <X className="h-3 w-3" /> Clear ({visible.length}/{projects.length})
              </button>
            )}
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STATUSES.map((s) => (
              <div
                key={s}
                className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface/60 p-4"
              />
            ))}
          </div>
        )}

        {/* Kanban View */}
        {!loading && view === "board" && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STATUSES.map((colStatus) => {
              const its = visible.filter((p) => p.status === colStatus);
              const colBudget = its.reduce((s, p) => s + p.budget, 0);
              const isDropTarget = dragOverStatus === colStatus;
              return (
                <div
                  key={colStatus}
                  onDragOver={(e) => {
                    if (!perm.edit) return;
                    e.preventDefault();
                    if (dragOverStatus !== colStatus) setDragOverStatus(colStatus);
                  }}
                  onDragLeave={() => {
                    if (dragOverStatus === colStatus) setDragOverStatus(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnStatus(colStatus);
                  }}
                  className={`flex flex-col rounded-2xl border p-4 transition-colors ${
                    isDropTarget
                      ? "border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/20"
                      : "border-surface-border bg-surface/60"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusTone[colStatus]}`}
                      >
                        {colStatus}
                      </span>
                      <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-muted">
                        {its.length}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold tabular-nums text-muted">
                      ₹{colBudget.toFixed(1)}L
                    </span>
                  </div>

                  <div className="flex-1 space-y-3">
                    {its.map((task) => {
                      const prog = progressOf(task);
                      const hrs = hoursOf(task);
                      const risk = isAtRisk(task);
                      const nextTask = task.tasks.find((t) => !t.done);
                      return (
                        <div
                          key={task.id}
                          draggable={perm.edit}
                          onDragStart={() => setDraggedId(task.id)}
                          onDragEnd={() => {
                            setDraggedId(null);
                            setDragOverStatus(null);
                          }}
                          onClick={() => setActiveProjectId(task.id)}
                          className={`cursor-pointer rounded-xl border bg-surface p-3.5 transition-all hover:border-brand-primary/50 hover:shadow-md ${priorityLeftBorder[task.priority]} ${
                            draggedId === task.id
                              ? "opacity-50"
                              : "border-surface-border"
                          }`}
                        >
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] font-semibold text-muted">
                                {task.id}
                              </span>
                              <span className="rounded bg-background px-1.5 py-0.5 text-[9px] font-medium text-muted">
                                {task.category}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold ${priorityTone[task.priority]}`}
                            >
                              {task.priority}
                            </span>
                          </div>
                          <div className="text-left text-sm font-semibold text-foreground hover:text-brand-primary">
                            {task.title}
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            {task.client} · ₹{task.budget}L
                          </p>
                          {nextTask && (
                            <p className="mt-1.5 truncate rounded-md bg-background/70 px-2 py-1 text-[10px] text-muted">
                              Next: <span className="text-foreground">{nextTask.name}</span>
                            </p>
                          )}

                          <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                            <span className="inline-flex items-center gap-1">
                              <ListChecks className="h-3 w-3" />
                              {task.tasks.filter((t) => t.done).length}/
                              {task.tasks.length} tasks
                              {hrs > 0 ? ` · ${hrs}h` : ""}
                            </span>
                            {risk && (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-500">
                                <AlertTriangle className="h-2.5 w-2.5" /> Risk
                              </span>
                            )}
                          </div>

                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-background">
                            <div
                              className="nova-gradient h-full rounded-full transition-all"
                              style={{ width: `${prog}%` }}
                            />
                          </div>

                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="flex -space-x-1.5">
                              {task.team.map((m) => {
                                const fullName =
                                  teamPool.find((x) => x.id === m)?.name ?? m;
                                return (
                                  <span
                                    key={m}
                                    title={fullName}
                                    className="grid h-5 w-5 place-items-center rounded-full border border-surface bg-brand-primary/15 text-[8px] font-bold text-brand-primary"
                                  >
                                    {m}
                                  </span>
                                );
                              })}
                            </div>
                            {perm.edit ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  advanceStage(task.id);
                                }}
                                title="Advance stage"
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-brand-primary hover:bg-brand-primary/10"
                              >
                                {prog === 100 ? (
                                  <CheckCircle2 className="h-3 w-3 text-brand-green" />
                                ) : (
                                  <Clock className="h-3 w-3" />
                                )}
                                {prog}% →
                              </button>
                            ) : (
                              <span className="text-[11px] font-semibold text-muted">
                                {prog}%
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex items-center justify-between border-t border-surface-border/60 pt-2">
                            <span className="inline-flex items-center gap-1 text-[10px] text-muted">
                              <Calendar className="h-3 w-3" /> Due {task.due}
                            </span>
                            <span
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {perm.edit && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(task)}
                                  title="Edit"
                                  className="rounded p-1 text-muted hover:text-brand-primary"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                              {perm.del && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(task)}
                                  title="Delete"
                                  className="rounded p-1 text-muted hover:text-rose-500"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    {its.length === 0 && (
                      <p className="py-6 text-center text-[11px] text-muted/60">
                        {perm.edit ? "Drop a project here" : "No projects"}
                      </p>
                    )}
                  </div>

                  {!scopedClientName && perm.create && (
                    <button
                      type="button"
                      onClick={() => openCreate(colStatus)}
                      className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-surface-border py-2 text-[11px] font-semibold text-muted transition-colors hover:border-brand-primary/50 hover:text-brand-primary"
                    >
                      <Plus className="h-3 w-3" /> Add to {colStatus}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* List View */}
        {!loading && view === "list" && (
          <div className="space-y-3">
            {selectedIds.length > 0 && (perm.edit || perm.del) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-primary/30 bg-brand-primary/5 px-4 py-2.5 text-xs">
                <span className="font-semibold text-brand-primary">
                  {selectedIds.length} project{selectedIds.length > 1 ? "s" : ""} selected
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {perm.edit && (
                    <>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            bulkMoveStage(e.target.value as ProjectStatus);
                            e.target.value = "";
                          }
                        }}
                        className="rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-semibold focus:outline-none"
                      >
                        <option value="">Move to Stage...</option>
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            bulkSetPriority(e.target.value as ProjectPriority);
                            e.target.value = "";
                          }
                        }}
                        className="rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-semibold focus:outline-none"
                      >
                        <option value="">Set Priority...</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </>
                  )}
                  {perm.del && (
                    <button
                      type="button"
                      onClick={bulkDeleteSelected}
                      className="rounded-lg bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/25"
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
                              visible.every((p) => selectedIds.includes(p.id))
                            }
                            onChange={(e) =>
                              setSelectedIds(
                                e.target.checked ? visible.map((p) => p.id) : []
                              )
                            }
                            className="h-3.5 w-3.5 rounded border-surface-border accent-brand-primary"
                          />
                        </th>
                      )}
                      <th className="px-5 py-3 font-medium">Project</th>
                      <th className="px-4 py-3 font-medium">Team</th>
                      <th className="px-4 py-3 font-medium">Priority</th>
                      <th className="px-4 py-3 font-medium">Budget</th>
                      <th className="px-4 py-3 font-medium">Progress</th>
                      <th className="px-4 py-3 font-medium">Timeline</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {visible.map((p) => {
                      const prog = progressOf(p);
                      const hrs = hoursOf(p);
                      const checked = selectedIds.includes(p.id);
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setActiveProjectId(p.id)}
                          className={`cursor-pointer hover:bg-background/50 ${
                            checked ? "bg-brand-primary/5" : ""
                          }`}
                        >
                          {(perm.edit || perm.del) && (
                            <td
                              className="px-4 py-3.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedIds((prev) =>
                                    e.target.checked
                                      ? [...prev, p.id]
                                      : prev.filter((id) => id !== p.id)
                                  )
                                }
                                className="h-3.5 w-3.5 rounded border-surface-border accent-brand-primary"
                              />
                            </td>
                          )}
                          <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2 font-semibold text-foreground">
                            {p.title}
                            {isAtRisk(p) && (
                              <span title="At Risk" className="inline-flex">
                                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted">
                            {p.client} · {p.category} · {p.id}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex -space-x-1.5">
                            {p.team.map((m) => (
                              <span
                                key={m}
                                title={
                                  teamPool.find((x) => x.id === m)?.name ?? m
                                }
                                className="grid h-6 w-6 place-items-center rounded-full border border-surface bg-brand-primary/15 text-[9px] font-bold text-brand-primary"
                              >
                                {m}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${priorityTone[p.priority]}`}
                          >
                            {p.priority}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold tabular-nums">
                          ₹{p.budget}L
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-background">
                              <div
                                className="nova-gradient h-full rounded-full"
                                style={{ width: `${prog}%` }}
                              />
                            </div>
                            <span className="text-xs tabular-nums text-muted">
                              {prog}%
                              {hrs > 0 ? ` · ${hrs}h` : ""}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-muted">
                          {p.startDate} → {p.due}
                        </td>
                        <td
                          className="px-4 py-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            disabled={!perm.edit}
                            value={p.status}
                            onChange={(e) => {
                              const next = e.target.value as ProjectStatus;
                              const nextTasks =
                                next === "Completed"
                                  ? p.tasks.map((t) => ({ ...t, done: true }))
                                  : p.tasks;
                              patchProject(
                                p.id,
                                { status: next, tasks: nextTasks },
                                `Moved to ${next}.`
                              );
                            }}
                            className={`rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-semibold focus:outline-none ${statusTone[p.status]}`}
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
                          className="px-5 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            {perm.edit && (
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                title="Edit"
                                className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {perm.del && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(p)}
                                title="Delete"
                                className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {!perm.edit && !perm.del && (
                              <span className="text-[11px] text-muted/50">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-5 py-10 text-center text-xs text-muted"
                      >
                        No projects match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </div>
        )}

        {/* Timeline & Workload View */}
        {!loading && view === "timeline" && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-3 rounded-2xl border border-surface-border bg-surface p-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Delivery Schedule</h2>
                <span className="text-xs text-muted">
                  Sorted by due date ({visible.length} projects)
                </span>
              </div>
              <div className="space-y-2.5">
                {[...visible]
                  .sort((a, b) => parseDateMs(a.due) - parseDateMs(b.due))
                  .map((p) => {
                    const prog = progressOf(p);
                    return (
                      <div
                        key={p.id}
                        onClick={() => setActiveProjectId(p.id)}
                        className="cursor-pointer rounded-xl border border-surface-border bg-background/50 p-3.5 transition-colors hover:border-brand-primary/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] font-semibold text-muted">
                                {p.id}
                              </span>
                              <span className="truncate text-xs font-bold text-foreground">
                                {p.title}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted">
                              {p.client} · {p.startDate} → {p.due}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusTone[p.status]}`}
                            >
                              {p.status}
                            </span>
                            <span className="text-xs font-bold tabular-nums text-brand-primary">
                              {prog}%
                            </span>
                          </div>
                        </div>
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface">
                          <div
                            className="nova-gradient h-full rounded-full transition-all"
                            style={{ width: `${prog}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                {visible.length === 0 && (
                  <p className="py-8 text-center text-xs text-muted">
                    No projects match your filters.
                  </p>
                )}
              </div>
            </div>

            {/* Team Workload Breakdown */}
            <div className="space-y-3 rounded-2xl border border-surface-border bg-surface p-5">
              <h2 className="text-sm font-bold">Team Workload</h2>
              <p className="text-xs text-muted">
                Active projects &amp; open tasks per member
              </p>
              <div className="space-y-2.5">
                {teamPool.map((m) => {
                  const assigned = projects.filter(
                    (p) => p.status !== "Completed" && p.team.includes(m.id)
                  );
                  const openTasks = assigned.reduce(
                    (s, p) => s + p.tasks.filter((t) => !t.done).length,
                    0
                  );
                  const loadPct = Math.min(100, assigned.length * 25);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setFilterMember((prev) => (prev === m.id ? "All" : m.id))
                      }
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        filterMember === m.id
                          ? "border-brand-primary bg-brand-primary/5"
                          : "border-surface-border bg-background/50 hover:border-brand-primary/30"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-semibold">
                          <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-primary/15 text-[9px] font-bold text-brand-primary">
                            {m.id}
                          </span>
                          {m.name}
                        </span>
                        <span className="text-[11px] text-muted">
                          {assigned.length} active · {openTasks} tasks
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                        <div
                          className="nova-gradient h-full rounded-full"
                          style={{ width: `${loadPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* All Tasks Cross-Project View */}
        {!loading && view === "tasks" && (
          <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border px-5 py-3">
              <div>
                <h2 className="text-sm font-bold">Cross-Project Deliverables</h2>
                <p className="text-xs text-muted">
                  Check off tasks across any project directly ({allFlatTasks.length} shown)
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-surface-border bg-background p-0.5 text-[11px] font-semibold">
                {(["open", "done", "all"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTaskViewFilter(f)}
                    className={`rounded-md px-2.5 py-1 capitalize transition-colors ${
                      taskViewFilter === f
                        ? "nova-gradient text-white"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-surface-border">
              {allFlatTasks.map(({ project: p, task, taskIndex }) => (
                <div
                  key={`${p.id}-${taskIndex}-${task.name}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-background/40"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <button
                      type="button"
                      disabled={!perm.edit}
                      onClick={() => {
                        const nextTasks = p.tasks.map((t, i) =>
                          i === taskIndex ? { ...t, done: !t.done } : t
                        );
                        patchProject(p.id, { tasks: nextTasks });
                      }}
                      className={`grid h-4.5 w-4.5 shrink-0 place-items-center rounded border transition-colors ${
                        task.done
                          ? "border-brand-green bg-brand-green/20 text-brand-teal dark:text-brand-green"
                          : "border-surface-border hover:border-brand-primary"
                      }`}
                    >
                      {task.done && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`truncate text-xs font-semibold ${
                          task.done ? "text-muted line-through" : "text-foreground"
                        }`}
                      >
                        {task.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveProjectId(p.id)}
                        className="text-[11px] text-muted hover:text-brand-primary"
                      >
                        {p.id} · {p.title} ({p.client})
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {task.assignee && (
                      <span className="rounded-full bg-brand-primary/10 px-2 py-0.5 font-semibold text-brand-primary">
                        {task.assignee}
                      </span>
                    )}
                    {task.hours ? (
                      <span className="rounded-md bg-background px-2 py-0.5 tabular-nums text-muted">
                        {task.hours}h
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusTone[p.status]}`}
                    >
                      {p.status}
                    </span>
                  </div>
                </div>
              ))}
              {allFlatTasks.length === 0 && (
                <p className="py-10 text-center text-xs text-muted">
                  No tasks match your current filters.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Insights & Client Matrix View */}
        {!loading && view === "insights" && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-surface-border bg-surface p-5 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold">Client Delivery Matrix</h2>
                  <p className="text-xs text-muted">
                    Click any client to filter the workspace
                  </p>
                </div>
                <span className="text-xs font-semibold text-muted">
                  {clientMatrix.length} clients
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-surface-border text-muted">
                      <th className="py-2 pr-3 font-medium">Client</th>
                      <th className="px-3 py-2 font-medium">Active / Done</th>
                      <th className="px-3 py-2 font-medium">Total Budget</th>
                      <th className="px-3 py-2 font-medium">Avg Progress</th>
                      <th className="py-2 pl-3 text-right font-medium">Health</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border/70">
                    {clientMatrix.map((c) => {
                      const avg = Math.round(c.progressSum / Math.max(1, c.total));
                      return (
                        <tr
                          key={c.client}
                          onClick={() => {
                            setFilterClient(c.client);
                            setView("board");
                          }}
                          className="cursor-pointer hover:bg-background/50"
                        >
                          <td className="py-2.5 pr-3 font-semibold text-foreground">
                            {c.client}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-muted">
                            {c.active} active · {c.completed} done
                          </td>
                          <td className="px-3 py-2.5 font-semibold tabular-nums">
                            ₹{c.budget.toFixed(2)}L
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-background">
                                <div
                                  className="nova-gradient h-full rounded-full"
                                  style={{ width: `${avg}%` }}
                                />
                              </div>
                              <span className="tabular-nums text-muted">
                                {avg}%
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            {c.atRisk > 0 ? (
                              <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-500">
                                {c.atRisk} At Risk
                              </span>
                            ) : (
                              <span className="rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-semibold text-brand-teal dark:text-brand-green">
                                On Track
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-surface-border bg-surface p-5">
                <h2 className="text-sm font-bold">Service Category Allocation</h2>
                <p className="mb-3 text-xs text-muted">
                  Budget &amp; delivery share by category
                </p>
                <div className="space-y-3">
                  {categoryStats.map((cat) => {
                    const avg = Math.round(
                      cat.progressSum / Math.max(1, cat.count)
                    );
                    const pct =
                      stats.budgetSum > 0
                        ? Math.round((cat.budget / stats.budgetSum) * 100)
                        : 0;
                    return (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">{cat.category}</span>
                          <span className="tabular-nums text-muted">
                            {cat.count} · ₹{cat.budget.toFixed(1)}L ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
                          <div
                            className="nova-gradient h-full rounded-full"
                            style={{ width: `${avg}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 rounded-2xl border border-surface-border bg-surface p-5">
          <p className="text-xs text-muted">
            Click any project to manage tasks, assignees &amp; estimated hours · Drag Kanban cards across stages · Auto-synced with Supabase.
          </p>
        </div>
      </div>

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

      {/* Slide-over Project Detail & Task Drawer */}
      {activeProject && (
        <ProjectDetailDrawer
          project={activeProject}
          teamPool={teamPool}
          canEdit={perm.edit}
          canCreate={perm.create}
          canDelete={perm.del}
          onClose={() => setActiveProjectId(null)}
          onUpdate={patchProject}
          onOpenWizardEdit={openEdit}
          onDuplicate={duplicateProject}
          onRequestDelete={(p) => setDeleteTarget(p)}
        />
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
            <div className="flex items-center gap-2.5 text-rose-500">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="text-sm font-bold text-foreground">
                Delete Project?
              </h3>
            </div>
            <p className="mt-2 text-xs text-muted">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget.title}
              </span>{" "}
              ({deleteTarget.id})? This action cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-surface-border px-3.5 py-2 text-xs font-semibold text-muted hover:text-foreground"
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

      {/* Advanced Project Form Slide-Over Drawer */}
      {wizardOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
          onClick={() => setWizardOpen(false)}
        >
          <form
            onSubmit={handleFormSubmit}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col border-l border-surface-border bg-surface shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-surface-border px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
                    Project Delivery · Workspace Record
                  </span>
                  <span className="rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-brand-teal dark:text-brand-green">
                    {tasks.length} Tasks · {formEstHours}h · ₹{parseFloat(budget || "0").toFixed(2)}L
                  </span>
                </div>
                <h2 className="mt-0.5 text-base font-bold">
                  {editingId ? `Edit Project · ${editingId}` : "Create New Project"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="rounded-lg p-1.5 text-muted hover:bg-background hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* 1. Project Identity & Classification */}
              <div className="space-y-3">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  1. Project Identity &amp; Classification
                </p>

                {!editingId && (proposalsCatalog.length > 0 || quotesCatalog.length > 0) && (
                  <div className="rounded-xl border border-brand-primary/25 bg-brand-primary/5 p-2.5">
                    <label className="mb-1 block text-[11px] font-semibold text-brand-primary">
                      Import from Quotation or Proposal (Optional — Auto-fills Project)
                    </label>
                    <select
                      value={importRef}
                      onChange={(e) => handleImportSource(e.target.value)}
                      className="w-full rounded-lg border border-surface-border bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-brand-primary focus:outline-none"
                    >
                      <option value="">— Start from scratch —</option>
                      {quotesCatalog.length > 0 && (
                        <optgroup label="Quotations">
                          {quotesCatalog.map((q) => (
                            <option key={q.id} value={`quote:${q.id}`}>
                              {q.id} · {q.client} ({q.status})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {proposalsCatalog.length > 0 && (
                        <optgroup label="Proposals">
                          {proposalsCatalog.map((pr) => (
                            <option key={pr.id} value={`prop:${pr.id}`}>
                              {pr.id} · {pr.title} ({pr.client})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Project Title *
                  </label>
                  <input
                    autoFocus
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Corporate Next.js Website Revamp"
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
                      onClick={() => setCustomClientMode((v) => !v)}
                      className="text-[11px] font-semibold text-brand-primary hover:underline"
                    >
                      {customClientMode ? "Select from list" : "+ Custom"}
                    </button>
                  </div>
                  {customClientMode ? (
                    <input
                      required
                      value={client}
                      onChange={(e) => setClient(e.target.value)}
                      placeholder="Type client / brand name"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  ) : (
                    <select
                      required
                      value={client}
                      onChange={(e) => setClient(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option value="">Select a client...</option>
                      {client &&
                        !clientOptions.some(
                          (c) => c.toLowerCase() === client.toLowerCase()
                        ) && <option value={client}>{client}</option>}
                      {clientOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted">
                      Service Category (from Database)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingService((v) => !v);
                        setNewServiceName("");
                      }}
                      className="text-[11px] font-semibold text-brand-primary hover:underline"
                    >
                      {addingService ? "Cancel" : "+ Add Service"}
                    </button>
                  </div>

                  {addingService && (
                    <div className="mb-2 flex gap-1.5">
                      <input
                        autoFocus
                        value={newServiceName}
                        onChange={(e) => setNewServiceName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleCreateService();
                          }
                        }}
                        placeholder="New service name (e.g. App Development)..."
                        className="min-w-0 flex-1 rounded-xl border border-brand-primary/60 bg-background px-3 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingCatalog || !newServiceName.trim()}
                        onClick={handleCreateService}
                        className="nova-gradient shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Add
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {(activeServices.length > 0
                      ? activeServices.map((s) => ({
                          name: s.name,
                          subCount: s.sub_services.filter((x) => x.is_active).length,
                        }))
                      : Object.keys(CATEGORIES).map((c) => ({
                          name: c,
                          subCount: CATEGORIES[c].length,
                        }))
                    ).map((srv) => {
                      const active =
                        category.toLowerCase() === srv.name.toLowerCase();
                      return (
                        <button
                          key={srv.name}
                          type="button"
                          onClick={() => pickCategory(srv.name)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                            active
                              ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                              : "border border-surface-border bg-background text-muted hover:text-foreground"
                          }`}
                        >
                          {srv.name}
                          {srv.subCount > 0 ? ` (${srv.subCount})` : ""}
                        </button>
                      );
                    })}
                  </div>

                  {selectedServiceObj && (
                    <div className="mt-2.5 rounded-xl border border-surface-border bg-background/60 p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">
                          {selectedServiceObj.name} · Sub-Categories
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingSubService((v) => !v);
                            setNewSubServiceName("");
                          }}
                          className="text-[11px] font-semibold text-brand-primary hover:underline"
                        >
                          {addingSubService ? "Cancel" : "+ Add Sub-Category"}
                        </button>
                      </div>

                      {addingSubService && (
                        <div className="mb-2 flex gap-1.5">
                          <input
                            autoFocus
                            value={newSubServiceName}
                            onChange={(e) => setNewSubServiceName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleCreateSubService();
                              }
                            }}
                            placeholder={`Add sub-category under ${selectedServiceObj.name}...`}
                            className="min-w-0 flex-1 rounded-lg border border-brand-primary/60 bg-surface px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={savingCatalog || !newSubServiceName.trim()}
                            onClick={handleCreateSubService}
                            className="nova-gradient shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
                          >
                            Add
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {selectedServiceObj.sub_services
                          .filter((sub) => sub.is_active)
                          .map((sub) => {
                            const subActive = selectedSubServices.some(
                              (x) => x.toLowerCase() === sub.name.toLowerCase()
                            );
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => toggleSubService(sub.name)}
                                className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                                  subActive
                                    ? "bg-brand-primary/15 text-brand-primary ring-1 ring-brand-primary/40"
                                    : "border border-surface-border bg-surface text-muted hover:text-foreground"
                                }`}
                              >
                                {sub.name}
                                {sub.default_price > 0
                                  ? ` · ₹${(sub.default_price / 1000).toFixed(0)}k`
                                  : ""}
                              </button>
                            );
                          })}
                        {selectedServiceObj.sub_services.filter((s) => s.is_active)
                          .length === 0 && (
                          <span className="text-[11px] text-muted">
                            No sub-categories yet. Click &ldquo;+ Add Sub-Category&rdquo; to create one.
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as ProjectPriority)
                      }
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option>High</option>
                      <option>Medium</option>
                      <option>Low</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Stage / Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as ProjectStatus)
                      }
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      {STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 2. Timeline, Budget & Team */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                    2. Timeline, Budget &amp; Team
                  </p>
                  {formDurationDays !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        formDurationDays < 0
                          ? "bg-rose-500/10 text-rose-500"
                          : "bg-brand-primary/10 text-brand-primary"
                      }`}
                    >
                      {formDurationDays < 0
                        ? "Due before start!"
                        : `${formDurationDays} days sprint`}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-medium text-muted">Sprint:</span>
                    {[7, 15, 30, 60, 90].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => applySprintDays(d)}
                        className="rounded-md border border-surface-border bg-background px-2 py-0.5 text-[10px] font-semibold text-muted hover:border-brand-primary/50 hover:text-brand-primary"
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-medium text-muted">Budget:</span>
                    {["0.50", "1.00", "2.50", "5.00"].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBudget(b)}
                        className="rounded-md border border-surface-border bg-background px-2 py-0.5 text-[10px] font-semibold text-muted hover:border-brand-primary/50 hover:text-brand-primary"
                      >
                        ₹{parseFloat(b)}L
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <label className="text-xs font-medium text-muted">
                        Budget (₹ L)
                      </label>
                      {suggestedBudgetLakhs > 0 && (
                        <button
                          type="button"
                          onClick={() => setBudget(String(suggestedBudgetLakhs))}
                          className="text-[10px] font-semibold text-brand-teal hover:underline dark:text-brand-green"
                        >
                          Use ₹{suggestedBudgetLakhs}L
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <IndianRupee className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-muted" />
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        className="w-full rounded-xl border border-surface-border bg-background py-2 pr-2 pl-7 text-xs focus:border-brand-primary focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={toIsoDate(startDate)}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={toIsoDate(due)}
                      onChange={(e) => setDue(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Assigned Team ({team.length} selected)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {teamPool.map((m) => {
                      const active = team.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleTeam(m.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                              : "border border-surface-border bg-background text-muted hover:text-foreground"
                          }`}
                        >
                          <span className="grid h-4 w-4 place-items-center rounded-full bg-brand-primary/15 text-[8px] font-bold text-brand-primary">
                            {m.id}
                          </span>
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. Deliverables & Task Checklist */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                    3. Deliverables &amp; Tasks ({doneTasks}/{tasks.length})
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setTasks((prev) => {
                        const existing = new Set(prev.map((x) => x.name.toLowerCase()));
                        const additions = STANDARD_WORKFLOW_TASKS.filter(
                          (x) => !existing.has(x.name.toLowerCase())
                        );
                        return [...prev, ...additions];
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline"
                  >
                    <Sparkles className="h-3 w-3" /> Load Standard Workflow
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    value={newTaskDraft}
                    onChange={(e) => setNewTaskDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addDraftTask();
                      }
                    }}
                    placeholder="Add custom deliverable or milestone..."
                    className="min-w-[160px] flex-1 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                  <select
                    value={newTaskAssigneeDraft}
                    onChange={(e) => setNewTaskAssigneeDraft(e.target.value)}
                    className="rounded-xl border border-surface-border bg-background px-2 py-2 text-[11px] text-muted focus:outline-none"
                  >
                    <option value="">Assignee</option>
                    {teamPool.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1 rounded-xl border border-surface-border bg-background px-2.5 py-2">
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={newTaskHoursDraft}
                      onChange={(e) => setNewTaskHoursDraft(e.target.value)}
                      className="w-8 bg-transparent text-right text-xs tabular-nums focus:outline-none"
                    />
                    <span className="text-[10px] text-muted">h</span>
                  </div>
                  <button
                    type="button"
                    onClick={addDraftTask}
                    className="nova-gradient shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                  >
                    + Add
                  </button>
                </div>

                <div className="space-y-1.5">
                  {tasks.map((t, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 rounded-xl border border-surface-border bg-background/60 px-3 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTask(i)}
                        className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                          t.done
                            ? "border-brand-green bg-brand-green/20 text-brand-teal dark:text-brand-green"
                            : "border-surface-border"
                        }`}
                      >
                        {t.done && <CheckCircle2 className="h-3 w-3" />}
                      </button>
                      <input
                        value={t.name}
                        onChange={(e) =>
                          setTasks((p) =>
                            p.map((x, j) =>
                              j === i ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        className={`min-w-0 flex-1 bg-transparent text-xs focus:outline-none ${
                          t.done
                            ? "text-muted line-through"
                            : "text-foreground"
                        }`}
                      />
                      <select
                        value={t.assignee ?? ""}
                        onChange={(e) =>
                          setTasks((p) =>
                            p.map((x, j) =>
                              j === i
                                ? { ...x, assignee: e.target.value || undefined }
                                : x
                            )
                          )
                        }
                        className="rounded-lg border border-surface-border bg-surface px-1.5 py-0.5 text-[10px] text-muted focus:outline-none"
                      >
                        <option value="">—</option>
                        {teamPool.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.id}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-0.5 rounded-lg border border-surface-border bg-surface px-1.5 py-0.5">
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={t.hours ?? ""}
                          placeholder="0"
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            setTasks((p) =>
                              p.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      hours:
                                        Number.isFinite(v) && v > 0 ? v : undefined,
                                    }
                                  : x
                              )
                            );
                          }}
                          className="w-7 bg-transparent text-right text-[10px] tabular-nums focus:outline-none"
                        />
                        <span className="text-[10px] text-muted">h</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setTasks((p) => p.filter((_, j) => j !== i))
                        }
                        className="rounded p-0.5 text-muted hover:text-rose-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sticky Drawer Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-surface-border px-6 py-4">
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted hover:text-foreground"
              >
                Cancel
              </button>
              {!editingId && (
                <button
                  type="button"
                  disabled={!title.trim() || !client.trim()}
                  onClick={() => save(true)}
                  className="rounded-xl border border-brand-primary/40 bg-brand-primary/10 px-4 py-2 text-xs font-semibold text-brand-primary hover:bg-brand-primary/15 disabled:opacity-50"
                >
                  Save &amp; Add Another
                </button>
              )}
              <button
                type="submit"
                disabled={!title.trim() || !client.trim()}
                className="nova-gradient rounded-xl px-5 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-50"
              >
                {editingId ? "Save Changes" : "Create Project"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
