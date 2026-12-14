"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  LayoutTemplate,
  List,
  Pencil,
  Plus,
  Printer,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { MiniSparkline } from "@/components/charts/MiniCharts";
import { CorporateQuotationDocument } from "@/components/quotations/CorporateQuotationDocument";
import { usePermissions } from "@/lib/permissions";
import { downloadPdf } from "@/lib/pdf";
import {
  QUOTE_CYCLES,
  cycleOf,
  type QuoteCorporateMeta,
  type QuoteLineItem,
  type QuoteMilestone,
  type QuoteRecord,
  type QuoteStatus,
  type QuoteTemplateChoice,
} from "@/lib/quotations";
import {
  DEFAULT_QUOTATION_TEMPLATE_SETTINGS,
  type QuotationTemplateSettings,
} from "@/lib/quotation-settings";
import { TAX_REGIONS, taxLabelForCurrency } from "@/lib/proposals";
import type { ClientRecord } from "@/lib/clients";
import type { ProposalRecord } from "@/lib/proposals";
import type { ServiceRecord } from "@/lib/services";

const STATUSES: QuoteStatus[] = ["Draft", "Sent", "Pending", "Accepted", "Rejected"];

const CURRENCIES = [
  { code: "INR", symbol: "₹", fx: 1 },
  { code: "USD", symbol: "$", fx: 83 },
  { code: "GBP", symbol: "£", fx: 105 },
  { code: "AED", symbol: "AED ", fx: 22.6 },
  { code: "EUR", symbol: "€", fx: 90 },
];

const TEMPLATES: { name: string; desc: string; items: QuoteLineItem[] }[] = [
  {
    name: "One-Time Project",
    desc: "Fixed-scope delivery",
    items: [
      { desc: "Website Design & Development", qty: 1, rate: 110000, recurring: false },
      { desc: "Technical SEO Setup", qty: 1, rate: 35000, recurring: false },
      { desc: "Content & Copywriting", qty: 1, rate: 25000, recurring: false },
    ],
  },
  {
    name: "Monthly Retainer",
    desc: "Recurring services",
    items: [
      { desc: "SEO Management (Monthly)", qty: 1, rate: 25000, recurring: true },
      { desc: "Social Media Management (Monthly)", qty: 1, rate: 30000, recurring: true },
      { desc: "Monthly Reporting & Analytics", qty: 1, rate: 8000, recurring: true },
    ],
  },
  {
    name: "Recurring + One-Time",
    desc: "Setup + monthly",
    items: [
      { desc: "Account Setup & Strategy", qty: 1, rate: 35000, recurring: false },
      { desc: "Ads Management (Monthly)", qty: 1, rate: 35000, recurring: true },
      { desc: "Creative Production (Monthly)", qty: 1, rate: 20000, recurring: true },
    ],
  },
  {
    name: "Custom",
    desc: "Start blank",
    items: [{ desc: "", qty: 1, rate: 0, recurring: false }],
  },
];

const statusTone: Record<QuoteStatus, string> = {
  Draft: "bg-muted/20 text-muted",
  Sent: "bg-brand-primary/10 text-brand-primary",
  Pending: "bg-amber-500/10 text-amber-500",
  Accepted: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
  Rejected: "bg-rose-500/10 text-rose-500",
};

function money(n: number, sym: string) {
  const v =
    sym === "₹"
      ? Math.round(n).toLocaleString("en-IN")
      : Math.round(n).toLocaleString("en-US");
  return `${sym}${v}`;
}

function calc(items: QuoteLineItem[], discountPct: number, taxPct: number) {
  const amt = (it: QuoteLineItem) => (Number(it.qty) || 0) * (Number(it.rate) || 0);
  const subtotal = items.reduce((s, it) => s + amt(it), 0);
  const oneTime = items.filter((i) => cycleOf(i) === "One-Time").reduce((s, it) => s + amt(it), 0);
  const recurring = items.filter((i) => cycleOf(i) !== "One-Time").reduce((s, it) => s + amt(it), 0);
  // Group recurring amounts by their billing cycle (Monthly / Quarterly / …).
  const byCycle: Record<string, number> = {};
  for (const it of items) {
    const c = cycleOf(it);
    if (c === "One-Time") continue;
    byCycle[c] = (byCycle[c] ?? 0) + amt(it);
  }
  const discount = (subtotal * (Number(discountPct) || 0)) / 100;
  const taxable = subtotal - discount;
  const tax = (taxable * (Number(taxPct) || 0)) / 100;
  return { subtotal, oneTime, recurring, byCycle, discount, tax, total: taxable + tax };
}

export default function QuotationsPage() {
  const { can } = usePermissions();
  const perm = {
    create: can("CRM & Sales", "create"),
    edit: can("CRM & Sales", "edit"),
    del: can("CRM & Sales", "del"),
  };

  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [proposals, setProposals] = useState<ProposalRecord[]>([]);
  const [servicesCatalog, setServicesCatalog] = useState<ServiceRecord[]>([]);

  const [view, setView] = useState<"card" | "list">("card");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | QuoteStatus>("All");
  const [dateField, setDateField] = useState<"createdAt" | "validUntil">("createdAt");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Builder state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [template, setTemplate] = useState("One-Time Project");
  const [proposalId, setProposalId] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [client, setClient] = useState("");
  const [items, setItems] = useState<QuoteLineItem[]>(TEMPLATES[0].items);
  const [milestones, setMilestones] = useState<QuoteMilestone[]>([
    { name: "Advance on Approval", pct: 50 },
    { name: "On Delivery / Go-Live", pct: 50 },
  ]);
  const [taxPct, setTaxPct] = useState(18);
  const [discountPct, setDiscountPct] = useState(0);
  const [validUntil, setValidUntil] = useState("2026-12-31");
  const [status, setStatus] = useState<QuoteStatus>("Draft");
  const [notes, setNotes] = useState("Taxes as applicable. Payment due within 7 days of invoice.");
  const [saving, setSaving] = useState(false);
  const [quoteSettings, setQuoteSettings] = useState<QuotationTemplateSettings>(
    DEFAULT_QUOTATION_TEMPLATE_SETTINGS
  );
  const [templateOption, setTemplateOption] = useState<QuoteTemplateChoice>("inherit");
  const [corporateMeta, setCorporateMeta] = useState<QuoteCorporateMeta>({});
  const [corporatePreviewQuote, setCorporatePreviewQuote] = useState<QuoteRecord | null>(null);
  // Billing cycles — built-ins plus any the user adds (dynamic).
  const [cycleOptions, setCycleOptions] = useState<string[]>(QUOTE_CYCLES);
  const [newCycle, setNewCycle] = useState("");

  function addCycleOption() {
    const c = newCycle.trim();
    if (!c || cycleOptions.includes(c)) {
      setNewCycle("");
      return;
    }
    setCycleOptions((p) => [...p, c]);
    setNewCycle("");
  }

  // Switching currency sets the country-wise tax rate (India GST 18, UAE VAT 5, …).
  function changeCurrency(code: string) {
    setCurrency(code);
    const region = TAX_REGIONS.find((r) => r.currency === code);
    if (region) setTaxPct(region.taxPct);
  }

  function notify(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [qtRes, clRes, prRes, svcRes, cfgRes] = await Promise.all([
        fetch("/api/quotations", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/clients", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/proposals", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/services", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/quotation-settings", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      ]);
      if (Array.isArray(qtRes?.quotations)) setQuotes(qtRes.quotations);
      if (Array.isArray(clRes?.clients)) setClients(clRes.clients);
      if (Array.isArray(prRes?.proposals)) setProposals(prRes.proposals);
      if (Array.isArray(svcRes?.services)) setServicesCatalog(svcRes.services);
      if (cfgRes?.settings) setQuoteSettings(cfgRes.settings);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cur = useMemo(
    () => CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0],
    [currency]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((x) => {
      const mS = statusFilter === "All" || x.status === statusFilter;
      const mQ =
        !q ||
        x.client.toLowerCase().includes(q) ||
        x.id.toLowerCase().includes(q) ||
        x.type.toLowerCase().includes(q);
      // Date-range filter (on either issue date or validity date)
      const raw = dateField === "createdAt" ? x.createdAt : x.validUntil;
      const d = raw ? raw.slice(0, 10) : "";
      const mFrom = !dateFrom || (d && d >= dateFrom);
      const mTo = !dateTo || (d && d <= dateTo);
      return mS && mQ && mFrom && mTo;
    });
  }, [quotes, search, statusFilter, dateField, dateFrom, dateTo]);

  const stats = useMemo(() => {
    const totalInr = quotes.reduce(
      (s, q) => s + calc(q.items, q.discountPct, q.taxPct).total * q.fx,
      0
    );
    const accepted = quotes.filter((q) => q.status === "Accepted").length;
    const pending = quotes.filter((q) => q.status === "Pending" || q.status === "Sent").length;
    return { totalInr, accepted, pending };
  }, [quotes]);

  const KPIS = [
    {
      label: "Quoted Value (INR)",
      value: `₹${(stats.totalInr / 100000).toFixed(2)}L`,
      delta: `${quotes.length} quotations`,
      color: "#0f67a6",
      spark: [3.2, 4.1, 4.9, 5.4, 6.2, Math.max(0.5, stats.totalInr / 100000)],
    },
    {
      label: "Accepted",
      value: `${stats.accepted}`,
      delta: "ready to convert",
      color: "#0eb57d",
      spark: [1, 1, 2, 1, 2, stats.accepted + 1],
    },
    {
      label: "Pending / Sent",
      value: `${stats.pending}`,
      delta: "awaiting sign-off",
      color: "#d97706",
      spark: [2, 3, 2, 1, 2, stats.pending + 1],
    },
    {
      label: "Currencies",
      value: `${new Set(quotes.map((q) => q.currency)).size || 1}`,
      delta: "INR · USD · GBP · AED",
      color: "#1677e8",
      spark: [1, 2, 2, 2, 2, 3],
    },
  ];

  const liveTotals = useMemo(
    () => calc(items, discountPct, taxPct),
    [items, discountPct, taxPct]
  );

  const milestonePctTotal = useMemo(
    () => milestones.reduce((s, m) => s + (Number(m.pct) || 0), 0),
    [milestones]
  );

  function applyTemplate(tplName: string) {
    setTemplate(tplName);
    const found = TEMPLATES.find((t) => t.name === tplName);
    if (found) setItems(found.items.map((it) => ({ ...it })));
  }

  function handleSelectProposal(pid: string) {
    setProposalId(pid);
    const p = proposals.find((x) => x.id === pid);
    if (!p) return;
    setClient(p.client);
    setTaxPct(p.taxPct ?? 18);
    setDiscountPct(p.discountPct ?? 0);
    if (p.items?.length) {
      setItems(
        p.items.map((it) => ({
          desc: it.desc,
          qty: it.qty,
          rate: it.rate,
          recurring: it.desc.toLowerCase().includes("monthly") || it.desc.toLowerCase().includes("retainer"),
        }))
      );
    }
  }

  function addServiceToItems(desc: string, rate: number, recurring: boolean) {
    setItems((prev) => {
      const cleaned = prev.filter((it) => it.desc.trim() !== "" || it.rate > 0);
      return [...cleaned, { desc, qty: 1, rate, recurring }];
    });
  }

  function openNew() {
    setEditingId(null);
    setStep(1);
    setTemplate("One-Time Project");
    setProposalId("");
    setCurrency("INR");
    setClient("");
    setItems(TEMPLATES[0].items.map((it) => ({ ...it })));
    setMilestones([
      { name: "Advance on Approval", pct: 50 },
      { name: "On Delivery / Go-Live", pct: 50 },
    ]);
    setTaxPct(18);
    setDiscountPct(0);
    setValidUntil("2026-12-31");
    setStatus("Draft");
    setNotes("Taxes as applicable. Payment due within 7 days of invoice.");
    setTemplateOption("inherit");
    setCorporateMeta({});
    setCycleOptions(QUOTE_CYCLES);
    setNewCycle("");
    setWizardOpen(true);
  }

  function openEdit(q: QuoteRecord) {
    setEditingId(q.id);
    setStep(1);
    setTemplate(q.type);
    setProposalId(q.proposalId ?? "");
    setCurrency(q.currency);
    setClient(q.client);
    setItems(q.items.map((it) => ({ ...it })));
    setMilestones(q.milestones.map((m) => ({ ...m })));
    setTaxPct(q.taxPct);
    setDiscountPct(q.discountPct);
    setValidUntil(q.validUntil);
    setStatus(q.status);
    setNotes(q.notes ?? "");
    setTemplateOption(q.templateOption ?? "inherit");
    setCorporateMeta(q.corporateMeta ?? {});
    // Include any custom cycles saved on the quote's items in the dropdown.
    const used = q.items.map((it) => cycleOf(it));
    setCycleOptions(Array.from(new Set([...QUOTE_CYCLES, ...used])));
    setNewCycle("");
    setWizardOpen(true);
  }

  async function saveQuote(targetStatus: QuoteStatus) {
    const cleanClient = client.trim() || "Client Organization";
    const cleanItems = items.filter((it) => it.desc.trim() !== "");

    setSaving(true);
    try {
      if (editingId) {
        const res = await fetch(`/api/quotations/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client: cleanClient,
            proposalId,
            type: template,
            currency,
            symbol: cur.symbol,
            fx: cur.fx,
            items: cleanItems,
            milestones,
            taxPct,
            discountPct,
            validUntil,
            status: targetStatus,
            notes,
            templateOption,
            corporateMeta,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error ?? "Failed to update quotation.");
          return;
        }
        setQuotes((prev) => prev.map((q) => (q.id === editingId ? data.quotation : q)));
        setWizardOpen(false);
        notify(`Quotation ${editingId} updated & saved.`);
      } else {
        const maxNum = quotes.reduce((mx, q) => {
          const m = /(\d+)$/.exec(q.id);
          return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
        }, 220);
        const newId = `QT-2026-${String(maxNum + 1).padStart(3, "0")}`;
        const res = await fetch("/api/quotations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: newId,
            client: cleanClient,
            proposalId,
            type: template,
            currency,
            symbol: cur.symbol,
            fx: cur.fx,
            items: cleanItems,
            milestones,
            taxPct,
            discountPct,
            validUntil,
            status: targetStatus,
            notes,
            templateOption,
            corporateMeta,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error ?? "Failed to create quotation.");
          return;
        }
        setQuotes((prev) => [data.quotation, ...prev]);
        setWizardOpen(false);
        notify(
          targetStatus === "Sent"
            ? `Quotation ${newId} saved & sent to ${cleanClient}!`
            : `Quotation ${newId} saved as Draft.`
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(q: QuoteRecord, nextStatus: QuoteStatus) {
    setQuotes((prev) => prev.map((x) => (x.id === q.id ? { ...x, status: nextStatus } : x)));
    await fetch(`/api/quotations/${encodeURIComponent(q.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    }).catch(() => {});
    notify(`${q.id} marked ${nextStatus}.`);
  }

  async function deleteQuote(id: string) {
    setQuotes((prev) => prev.filter((q) => q.id !== id));
    await fetch(`/api/quotations/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    notify(`Quotation ${id} deleted.`);
  }

  async function convertToProject(q: QuoteRecord) {
    const t = calc(q.items, q.discountPct, q.taxPct);
    const budgetInLakhs = Number(((t.total * q.fx) / 100000).toFixed(2));
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `${q.client} — ${q.type}`,
        client: q.client,
        due: q.validUntil || "30 Days",
        status: "Planning",
        priority: "High",
        budget: budgetInLakhs,
        team: ["AS", "VP"],
        category: q.type.includes("Retainer") ? "SEO Campaign" : "Website Development",
        tasks: q.items.map((it) => ({ name: it.desc, done: false })),
        startDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      }),
    }).catch(() => null);
    if (res && res.ok) {
      notify(`${q.id} converted to live Project in /projects!`);
    } else {
      notify(`Could not create project from ${q.id}.`);
    }
  }

  function resolveTemplate(q: QuoteRecord): "option1" | "option2" {
    if (q.templateOption === "option1" || q.templateOption === "option2") {
      return q.templateOption;
    }
    return quoteSettings.defaultTemplate;
  }

  function downloadCompactPdf(q: QuoteRecord) {
    const t = calc(q.items, q.discountPct, q.taxPct);
    const sym = q.symbol === "₹" ? "Rs." : q.symbol;
    downloadPdf(`${q.id}-${q.client.replace(/\s+/g, "-")}`, {
      docType: "Quotation",
      title: `${q.id} · ${q.client}`,
      subtitle: `${q.type} · Valid until ${q.validUntil} · Currency: ${q.currency}`,
      meta: [
        ["Client", q.client],
        ["Status", q.status],
        [
          "Milestones",
          q.milestones.map((m) => `${m.name} (${m.pct}%)`).join(" · ") || "100% Upfront",
        ],
        ["Tax", `${taxLabelForCurrency(q.currency)} ${q.taxPct}%`],
      ],
      columns: ["Item / Deliverable", "Billing", "Qty", "Rate", "Amount"],
      alignRight: [2, 3, 4],
      rows: [
        ...q.items.map((it) => [
          it.desc,
          cycleOf(it),
          String(it.qty),
          `${sym}${it.rate.toLocaleString("en-IN")}`,
          `${sym}${(it.qty * it.rate).toLocaleString("en-IN")}`,
        ]),
        ...(t.discount > 0
          ? [["Discount", "", "", "", `-${sym}${Math.round(t.discount).toLocaleString("en-IN")}`]]
          : []),
        [`${taxLabelForCurrency(q.currency)} (${q.taxPct}%)`, "", "", "", `${sym}${Math.round(t.tax).toLocaleString("en-IN")}`],
        ["Grand Total", "", "", "", `${sym}${Math.round(t.total).toLocaleString("en-IN")}`],
      ],
      note:
        q.notes ||
        "Prices are valid until the date stated above. Approval converts directly to project delivery.",
    });
    notify(`Quotation ${q.id} PDF downloaded.`);
  }

  function downloadQuotePdf(q: QuoteRecord) {
    if (resolveTemplate(q) === "option2") {
      setCorporatePreviewQuote(q);
      return;
    }
    downloadCompactPdf(q);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 print:max-w-none print:space-y-0">
      <div className={corporatePreviewQuote ? "space-y-6 print:hidden" : "space-y-6"}>
      {toast && (
        <div className="fixed right-5 bottom-5 z-[70] flex items-center gap-2 rounded-xl border border-brand-green/30 bg-surface px-4 py-2.5 text-xs font-semibold text-brand-teal shadow-xl dark:text-brand-green">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
            Module 01 · Quotations &amp; Estimates
          </span>
          <h1 className="mt-1 text-2xl font-bold">Multi-Currency Quotations</h1>
          <p className="text-sm text-muted">
            Database-backed split-screen quotation builder with recurring vs one-time split, payment milestones &amp; 1-click project conversion.
          </p>
        </div>
        {perm.create && (
          <button
            type="button"
            onClick={openNew}
            className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Generate Quotation
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPIS.map((k) => (
          <div
            key={k.label}
            className="rounded-2xl border border-surface-border bg-surface p-4 shadow-xs transition-colors hover:border-brand-primary/40"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-muted">{k.label}</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{k.value}</p>
              </div>
              <MiniSparkline points={k.spark} color={k.color} />
            </div>
            <p className="mt-2 text-xs font-semibold" style={{ color: k.color }}>
              {k.delta}
            </p>
          </div>
        ))}
      </div>

      {/* Filter & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quotations, clients..."
              className="w-full rounded-lg border border-surface-border bg-surface py-1.5 pr-3 pl-8 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>
          <div className="inline-flex rounded-xl border border-surface-border bg-surface p-1 text-xs">
            <button
              type="button"
              onClick={() => setView("card")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                view === "card" ? "nova-gradient text-white" : "text-muted hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                view === "list" ? "nova-gradient text-white" : "text-muted hover:text-foreground"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>

          {/* Date filter */}
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-surface px-2 py-1 text-xs">
            <CalendarDays className="h-3.5 w-3.5 text-muted" />
            <select
              value={dateField}
              onChange={(e) => setDateField(e.target.value as "createdAt" | "validUntil")}
              className="bg-transparent text-[11px] font-medium text-muted focus:outline-none"
              title="Which date to filter on"
            >
              <option value="createdAt">Created</option>
              <option value="validUntil">Valid until</option>
            </select>
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-md border border-surface-border bg-background px-1.5 py-0.5 text-[11px] focus:border-brand-primary focus:outline-none"
              title="From date"
            />
            <span className="text-muted">–</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-md border border-surface-border bg-background px-1.5 py-0.5 text-[11px] focus:border-brand-primary focus:outline-none"
              title="To date"
            />
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                title="Clear date filter"
                className="rounded p-0.5 text-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["All", ...STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                statusFilter === s
                  ? "bg-brand-primary text-white"
                  : "border border-surface-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Quotations List / Grid */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-surface-border bg-surface" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-surface-border bg-surface p-12 text-center">
          <FileSpreadsheet className="mx-auto h-8 w-8 text-brand-primary/60" />
          <p className="mt-3 text-sm font-semibold text-foreground">No quotations yet</p>
          <p className="mt-1 text-xs text-muted">
            Generate your first multi-currency quotation with milestones &amp; PDF export.
          </p>
          {perm.create && (
            <button
              type="button"
              onClick={openNew}
              className="nova-gradient mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Generate Quotation
            </button>
          )}
        </div>
      ) : view === "card" ? (
        <div className="space-y-3">
          {visible.map((q) => {
            const t = calc(q.items, q.discountPct, q.taxPct);
            return (
              <div
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-surface-border bg-surface p-5 transition-colors hover:border-brand-primary/40"
              >
                <div className="flex items-center gap-4">
                  <div className="rounded-xl bg-brand-primary/10 p-3 text-brand-primary">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-brand-primary">{q.id}</span>
                      <span className="text-sm font-semibold text-foreground">{q.client}</span>
                      {perm.edit ? (
                        <select
                          value={q.status}
                          onChange={(e) => updateStatus(q, e.target.value as QuoteStatus)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold focus:outline-none ${statusTone[q.status]}`}
                        >
                          {STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-surface text-foreground">
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusTone[q.status]}`}>
                          {q.status}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {q.type} · {q.items.length} items · {q.currency} · Valid until {q.validUntil}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-right">
                    <p className="text-lg font-bold tabular-nums">{money(t.total, q.symbol)}</p>
                    <p className="text-[11px] text-muted">
                      incl. {q.taxPct}% tax
                      {q.currency !== "INR" ? ` · ≈ ₹${Math.round(t.total * q.fx).toLocaleString("en-IN")}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => downloadQuotePdf(q)}
                      className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-2.5 py-1.5 text-xs font-semibold hover:border-brand-primary"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                    {q.status === "Accepted" && perm.create && (
                      <button
                        type="button"
                        onClick={() => convertToProject(q)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-green/15 px-2.5 py-1.5 text-xs font-semibold text-brand-teal dark:text-brand-green"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" /> Project
                      </button>
                    )}
                    {perm.edit && (
                      <button
                        type="button"
                        onClick={() => openEdit(q)}
                        title="Edit"
                        className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {perm.del && (
                      <button
                        type="button"
                        onClick={() => deleteQuote(q.id)}
                        title="Delete"
                        className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-surface-border bg-background/60 text-[11px] font-semibold tracking-wider text-muted uppercase">
                <tr>
                  <th className="px-4 py-3">Quotation</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Total (incl. Tax)</th>
                  <th className="px-4 py-3">Valid Until</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {visible.map((q) => {
                  const t = calc(q.items, q.discountPct, q.taxPct);
                  return (
                    <tr key={q.id} className="hover:bg-background/40">
                      <td className="px-4 py-3 font-mono font-semibold text-brand-primary">{q.id}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{q.client}</td>
                      <td className="px-4 py-3 text-muted">{q.type}</td>
                      <td className="px-4 py-3 font-bold tabular-nums">{money(t.total, q.symbol)}</td>
                      <td className="px-4 py-3 text-muted">{q.validUntil}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${statusTone[q.status]}`}>
                          {q.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => downloadQuotePdf(q)}
                            className="rounded-lg border border-surface-border px-2 py-1 text-[11px] font-semibold hover:border-brand-primary"
                          >
                            PDF
                          </button>
                          {perm.edit && (
                            <button
                              type="button"
                              onClick={() => openEdit(q)}
                              className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {perm.del && (
                            <button
                              type="button"
                              onClick={() => deleteQuote(q.id)}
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
      )}

      {/* Advance Split-Screen Quotation Builder Modal */}
      {wizardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface shadow-2xl"
          >
            {/* Builder Top Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border px-6 py-4">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
                  <Sparkles className="h-3 w-3" /> Advance Quotation Builder
                </span>
                <h2 className="text-base font-bold">
                  {editingId ? `Edit Quotation · ${editingId}` : "Generate Quotation"}
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                {[
                  { n: 1, label: "1. Client & Currency" },
                  { n: 2, label: "2. Services & Tax" },
                  { n: 3, label: "3. Milestones & Notes" },
                  { n: 4, label: "4. Status & Send" },
                ].map((s) => (
                  <button
                    key={s.n}
                    type="button"
                    onClick={() => setStep(s.n)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      step === s.n
                        ? "nova-gradient text-white"
                        : "border border-surface-border bg-background text-muted hover:text-foreground"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setWizardOpen(false)}
                  className="ml-2 rounded-lg p-1.5 text-muted hover:bg-background hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Split Body: Left Editor + Right Live Preview */}
            <div className="grid min-h-0 flex-1 lg:grid-cols-12">
              {/* Left Editor */}
              <div className="overflow-y-auto border-r border-surface-border p-6 space-y-5 lg:col-span-7">
                {step === 1 && (
                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-muted">
                        Quotation Structure
                      </label>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {TEMPLATES.map((t) => (
                          <button
                            key={t.name}
                            type="button"
                            onClick={() => applyTemplate(t.name)}
                            className={`rounded-xl border p-3 text-left transition-colors ${
                              template === t.name
                                ? "border-brand-primary bg-brand-primary/10"
                                : "border-surface-border bg-background/60 hover:border-brand-primary/40"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-xs font-semibold">
                              <LayoutTemplate className="h-3.5 w-3.5 text-brand-primary" />
                              {t.name}
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted">{t.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {proposals.length > 0 && (
                      <div className="rounded-xl border border-brand-primary/30 bg-brand-primary/5 p-3">
                        <label className="mb-1 block text-[11px] font-semibold text-brand-primary">
                          Import from Proposal (Optional — Auto-fills Client &amp; Line Items)
                        </label>
                        <select
                          value={proposalId}
                          onChange={(e) => handleSelectProposal(e.target.value)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        >
                          <option value="">— Select Existing Proposal —</option>
                          {proposals.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.id} · {p.client} · {p.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-1">
                        <label className="mb-1 block text-xs font-medium text-muted">
                          Client / Company *
                        </label>
                        <input
                          required
                          list="quote-clients-list"
                          value={client}
                          onChange={(e) => setClient(e.target.value)}
                          placeholder="Select or type client"
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                        <datalist id="quote-clients-list">
                          {clients.map((c) => (
                            <option key={c.id} value={c.name} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">Currency</label>
                        <select
                          value={currency}
                          onChange={(e) => changeCurrency(e.target.value)}
                          className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        >
                          {CURRENCIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} ({c.symbol.trim()})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">
                          Valid Until
                        </label>
                        <input
                          type="date"
                          value={validUntil}
                          onChange={(e) => setValidUntil(e.target.value)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    {servicesCatalog.length > 0 && (
                      <div className="rounded-xl border border-surface-border bg-background/60 p-3">
                        <p className="mb-2 text-[11px] font-semibold text-muted">
                          Quick-Add from Admin Services Catalog
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {servicesCatalog
                            .filter((s) => s.is_active)
                            .map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() =>
                                  addServiceToItems(
                                    s.name,
                                    s.base_price,
                                    s.billing_cycle === "Monthly"
                                  )
                                }
                                className="rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-brand-primary hover:text-brand-primary"
                              >
                                + {s.name}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-muted">
                          Quotation Line Items
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setItems((p) => [
                              ...p,
                              { desc: "", qty: 1, rate: 0, recurring: false, cycle: "One-Time" },
                            ])
                          }
                          className="text-xs font-semibold text-brand-primary hover:underline"
                        >
                          + Add Row
                        </button>
                      </div>
                      {/* Dynamic billing cycle adder */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-muted">Billing cycles:</span>
                        <span className="text-[10px] font-medium text-foreground">
                          {cycleOptions.join(" · ")}
                        </span>
                        <input
                          value={newCycle}
                          onChange={(e) => setNewCycle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCycleOption();
                            }
                          }}
                          placeholder="Add cycle…"
                          className="ml-auto w-28 rounded-lg border border-surface-border bg-background px-2 py-1 text-[10px] focus:border-brand-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={addCycleOption}
                          className="rounded-lg border border-surface-border px-2 py-1 text-[10px] font-semibold text-brand-primary hover:bg-brand-primary/5"
                        >
                          + Add
                        </button>
                      </div>
                      <div className="space-y-2">
                        {items.map((it, idx) => (
                          <div key={idx} className="grid grid-cols-12 items-center gap-2">
                            <input
                              value={it.desc}
                              onChange={(e) =>
                                setItems((p) =>
                                  p.map((x, i) =>
                                    i === idx ? { ...x, desc: e.target.value } : x
                                  )
                                )
                              }
                              placeholder="Service / item description"
                              className="col-span-5 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                            />
                            <input
                              type="number"
                              min={1}
                              value={it.qty}
                              onChange={(e) =>
                                setItems((p) =>
                                  p.map((x, i) =>
                                    i === idx
                                      ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) }
                                      : x
                                  )
                                )
                              }
                              className="col-span-2 rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                            />
                            <input
                              type="number"
                              min={0}
                              value={it.rate}
                              onChange={(e) =>
                                setItems((p) =>
                                  p.map((x, i) =>
                                    i === idx
                                      ? { ...x, rate: Math.max(0, Number(e.target.value) || 0) }
                                      : x
                                  )
                                )
                              }
                              className="col-span-2 rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                            />
                            <select
                              value={cycleOf(it)}
                              onChange={(e) =>
                                setItems((p) =>
                                  p.map((x, i) =>
                                    i === idx
                                      ? { ...x, cycle: e.target.value, recurring: e.target.value !== "One-Time" }
                                      : x
                                  )
                                )
                              }
                              className="col-span-2 rounded-lg border border-surface-border bg-background px-1.5 py-1.5 text-[10px] font-semibold focus:border-brand-primary focus:outline-none"
                            >
                              {cycleOptions.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setItems((p) =>
                                  p.length > 1 ? p.filter((_, i) => i !== idx) : p
                                )
                              }
                              className="col-span-1 flex justify-center text-muted hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">
                          Discount (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={80}
                          value={discountPct}
                          onChange={(e) => setDiscountPct(Number(e.target.value) || 0)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">
                          {taxLabelForCurrency(currency)} (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={taxPct}
                          onChange={(e) => setTaxPct(Number(e.target.value) || 0)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-muted">
                          Payment Milestones (Total: {milestonePctTotal}%)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setMilestones((p) => [...p, { name: "Milestone", pct: 0 }])
                          }
                          className="text-xs font-semibold text-brand-primary hover:underline"
                        >
                          + Add Milestone
                        </button>
                      </div>
                      {milestones.map((m, idx) => (
                        <div key={idx} className="grid grid-cols-12 items-center gap-2">
                          <input
                            value={m.name}
                            onChange={(e) =>
                              setMilestones((p) =>
                                p.map((x, i) =>
                                  i === idx ? { ...x, name: e.target.value } : x
                                )
                              )
                            }
                            placeholder="Milestone name"
                            className="col-span-7 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                          />
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={m.pct}
                            onChange={(e) =>
                              setMilestones((p) =>
                                p.map((x, i) =>
                                  i === idx ? { ...x, pct: Number(e.target.value) || 0 } : x
                                )
                              )
                            }
                            className="col-span-4 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setMilestones((p) =>
                                p.length > 1 ? p.filter((_, i) => i !== idx) : p
                              )
                            }
                            className="col-span-1 flex justify-center text-muted hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-muted">
                        Notes &amp; Tax Terms
                      </label>
                      <textarea
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-muted">
                          Quotation Status
                        </label>
                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value as QuoteStatus)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        >
                          {STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      {quoteSettings.allowPerQuoteOverride && (
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-muted">
                            PDF Template Format
                          </label>
                          <select
                            value={templateOption}
                            onChange={(e) =>
                              setTemplateOption(e.target.value as QuoteTemplateChoice)
                            }
                            className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                          >
                            <option value="inherit">
                              Admin Default ({quoteSettings.defaultTemplate === "option2" ? "Option 2 · Corporate 14-Page" : "Option 1 · Compact GST"})
                            </option>
                            <option value="option1">Option 1 · Compact GST Quotation</option>
                            <option value="option2">Option 2 · Corporate 14-Page Proposal</option>
                          </select>
                        </div>
                      )}
                    </div>

                    {(templateOption === "option2" ||
                      (templateOption === "inherit" &&
                        quoteSettings.defaultTemplate === "option2")) && (
                      <div className="space-y-3 rounded-xl border border-brand-primary/30 bg-brand-primary/5 p-3.5">
                        <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                          <FileText className="h-3.5 w-3.5 text-brand-primary" />
                          Option 2 Corporate Cover &amp; Letter Details
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <input
                            value={corporateMeta.attentionTo ?? ""}
                            onChange={(e) =>
                              setCorporateMeta((m) => ({ ...m, attentionTo: e.target.value }))
                            }
                            placeholder="Kind Attn (e.g. Fayyaz Bhai)"
                            className="rounded-lg border border-surface-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                          />
                          <input
                            value={corporateMeta.attentionRole ?? ""}
                            onChange={(e) =>
                              setCorporateMeta((m) => ({ ...m, attentionRole: e.target.value }))
                            }
                            placeholder="Designation (e.g. Managing Director)"
                            className="rounded-lg border border-surface-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                          />
                          <input
                            value={corporateMeta.clientPhone ?? ""}
                            onChange={(e) =>
                              setCorporateMeta((m) => ({ ...m, clientPhone: e.target.value }))
                            }
                            placeholder="Client Mobile (+971 ...)"
                            className="rounded-lg border border-surface-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                          />
                          <input
                            value={corporateMeta.clientEmail ?? ""}
                            onChange={(e) =>
                              setCorporateMeta((m) => ({ ...m, clientEmail: e.target.value }))
                            }
                            placeholder="Client Email"
                            className="rounded-lg border border-surface-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                          />
                          <input
                            value={corporateMeta.clientWebsite ?? ""}
                            onChange={(e) =>
                              setCorporateMeta((m) => ({ ...m, clientWebsite: e.target.value }))
                            }
                            placeholder="Client Website"
                            className="rounded-lg border border-surface-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                          />
                          <input
                            value={corporateMeta.subject ?? ""}
                            onChange={(e) =>
                              setCorporateMeta((m) => ({ ...m, subject: e.target.value }))
                            }
                            placeholder="Letter Subject"
                            className="rounded-lg border border-surface-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={corporateMeta.projectOverview ?? ""}
                          onChange={(e) =>
                            setCorporateMeta((m) => ({ ...m, projectOverview: e.target.value }))
                          }
                          placeholder="Project Overview paragraph (optional — uses Nova Tech default if blank)"
                          className="w-full rounded-lg border border-surface-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="rounded-xl border border-surface-border bg-background/60 p-4 text-xs text-muted">
                      Review the live quotation preview on the right. Once ready, save as Draft or Send directly to the client.
                    </div>
                  </div>
                )}
              </div>

              {/* Right Live Preview */}
              <div className="overflow-y-auto bg-background/60 p-6 lg:col-span-5">
                <div className="rounded-2xl border border-surface-border bg-surface p-5 shadow-lg space-y-4">
                  <div className="nova-gradient h-1 w-full rounded-full" />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="text-[10px] font-bold tracking-wider text-brand-primary uppercase">
                        NOVA TECH · QUOTATION
                      </span>
                      <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                        <input
                          value={client}
                          onChange={(e) => setClient(e.target.value)}
                          placeholder="Client / Company Name"
                          className="w-full bg-transparent focus:rounded focus:bg-background focus:px-1.5 focus:outline-none"
                        />
                      </div>
                      <p className="text-[11px] text-muted">
                        {template} · Valid until {validUntil || "—"}
                      </p>
                    </div>
                    <span className="rounded-md border border-surface-border px-2 py-0.5 text-[10px] font-semibold text-muted">
                      {currency}
                    </span>
                  </div>

                  <div className="border-t border-surface-border pt-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase text-muted">
                      Itemized Estimate
                    </p>
                    <div className="space-y-1.5 text-[11px]">
                      {items
                        .filter((it) => it.desc.trim())
                        .map((it, i) => (
                          <div key={i} className="flex justify-between gap-2">
                            <span className="truncate text-muted">
                              {it.desc} ({cycleOf(it) === "One-Time" ? "1x" : cycleOf(it)}) × {it.qty}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums">
                              {money(it.qty * it.rate, cur.symbol)}
                            </span>
                          </div>
                        ))}
                    </div>

                    <div className="mt-3 space-y-1 border-t border-surface-border pt-2 text-xs">
                      {liveTotals.oneTime > 0 && (
                        <div className="flex justify-between text-[11px] text-muted">
                          <span>One-Time Total</span>
                          <span>{money(liveTotals.oneTime, cur.symbol)}</span>
                        </div>
                      )}
                      {Object.entries(liveTotals.byCycle).map(([c, amt]) => (
                        <div key={c} className="flex justify-between text-[11px] text-muted">
                          <span>{c} Recurring</span>
                          <span>{money(amt, cur.symbol)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between text-muted">
                        <span>Subtotal</span>
                        <span>{money(liveTotals.subtotal, cur.symbol)}</span>
                      </div>
                      {liveTotals.discount > 0 && (
                        <div className="flex justify-between text-emerald-500">
                          <span>Discount ({discountPct}%)</span>
                          <span>-{money(liveTotals.discount, cur.symbol)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-muted">
                        <span>{taxLabelForCurrency(currency)} ({taxPct}%)</span>
                        <span>{money(liveTotals.tax, cur.symbol)}</span>
                      </div>
                      <div className="flex justify-between pt-1 text-sm font-bold text-foreground">
                        <span>Grand Total</span>
                        <span className="text-brand-primary">
                          {money(liveTotals.total, cur.symbol)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {milestones.length > 0 && (
                    <div className="border-t border-surface-border pt-3">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase text-muted">
                        Payment Schedule
                      </p>
                      <div className="space-y-1 text-[11px]">
                        {milestones.map((m, i) => (
                          <div key={i} className="flex justify-between text-muted">
                            <span>{m.name}</span>
                            <span className="font-semibold text-foreground">
                              {m.pct}% ({money((liveTotals.total * m.pct) / 100, cur.symbol)})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {notes && (
                    <p className="border-t border-surface-border pt-2 text-[10px] text-muted">
                      {notes}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Builder Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border px-6 py-4">
              <div className="flex gap-2">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted hover:text-foreground"
                  >
                    ← Back
                  </button>
                )}
                {step < 4 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s + 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-brand-primary/50 bg-brand-primary/10 px-4 py-2 text-xs font-semibold text-brand-primary"
                  >
                    Next Step <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveQuote("Draft")}
                  className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-foreground hover:border-brand-primary disabled:opacity-60"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveQuote(editingId ? status : "Sent")}
                  className="nova-gradient inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Save & Send Quotation"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Option 2: Corporate 14-Page Proposal / Quotation Preview & Print Modal */}
      {corporatePreviewQuote && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/75 backdrop-blur-xs print:static print:bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border bg-surface px-6 py-3 print:hidden">
            <div>
              <p className="text-sm font-bold text-foreground">
                {corporatePreviewQuote.id} · {corporatePreviewQuote.client} (Option 2 Corporate Proposal)
              </p>
              <p className="text-[11px] text-muted">
                Branded multi-page A4 layout — click Print / Save PDF to export as PDF.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadCompactPdf(corporatePreviewQuote)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:border-brand-primary"
              >
                <Download className="h-3.5 w-3.5" />
                Option 1 Compact PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="nova-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save 14-Page PDF
              </button>
              <button
                type="button"
                onClick={() => setCorporatePreviewQuote(null)}
                className="rounded-lg p-1.5 text-muted hover:bg-background hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto print:overflow-visible">
            <CorporateQuotationDocument
              quote={corporatePreviewQuote}
              profile={quoteSettings.companyProfile}
            />
          </div>
        </div>
      )}
    </div>
  );
}
