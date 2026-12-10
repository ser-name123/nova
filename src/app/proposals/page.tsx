"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowRightLeft,
  Bold,
  FileCheck,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  History,
  Italic,
  LayoutGrid,
  LayoutTemplate,
  List,
  ListOrdered,
  Pencil,
  Underline,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { MiniSparkline } from "@/components/charts/MiniCharts";
import { usePermissions } from "@/lib/permissions";
import { downloadPdf } from "@/lib/pdf";
import {
  TAX_REGIONS,
  taxLabelForCurrency,
  currencySymbol,
  type ProposalLineItem,
  type ProposalRecord,
  type ProposalStatus,
} from "@/lib/proposals";
import type { ClientRecord } from "@/lib/clients";
import type { LeadRecord } from "@/lib/crm-leads";
import type { ServiceRecord } from "@/lib/services";

const STATUSES: ProposalStatus[] = ["Draft", "Sent", "Under Review", "Approved", "Rejected"];

const statusTone: Record<ProposalStatus, string> = {
  Draft: "bg-muted/20 text-muted",
  Sent: "bg-brand-primary/10 text-brand-primary",
  "Under Review": "bg-amber-500/10 text-amber-500",
  Approved: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
  Rejected: "bg-rose-500/10 text-rose-500",
};

const fmt = (n: number, curr = "INR") =>
  `${currencySymbol(curr)}${Math.round(n).toLocaleString("en-IN")}`;

type ProposalTemplate = {
  name: string;
  desc: string;
  summary: string;
  deliverables: string[];
  items: ProposalLineItem[];
  isCustom?: boolean;
  /** Exact stored JSON string — used to delete the row by value match. */
  _raw?: string;
};

const TEMPLATES: ProposalTemplate[] = [
  {
    name: "Website & SEO",
    desc: "Corporate website build + technical SEO",
    summary:
      "End-to-end modern web platform engineered for speed, conversion, and search visibility, paired with technical SEO & schema markup.",
    deliverables: [
      "Discovery workshop & sitemap architecture",
      "Custom responsive UI/UX & Next.js build",
      "Technical SEO audit, schema & Core Web Vitals",
      "Analytics, Search Console & launch handover",
    ],
    items: [
      { desc: "Discovery & Strategy Workshop", qty: 1, rate: 25000 },
      { desc: "Website Design & Development", qty: 1, rate: 110000 },
      { desc: "Technical SEO Setup", qty: 1, rate: 35000 },
      { desc: "Monthly SEO Retainer", qty: 3, rate: 15000 },
    ],
  },
  {
    name: "Digital Marketing Retainer",
    desc: "Full-funnel monthly growth retainer",
    summary:
      "Integrated organic + social growth engine focused on consistent qualified leads, brand authority, and monthly ROI reporting.",
    deliverables: [
      "Monthly content calendar & creative production",
      "SEO blog & on-page optimization",
      "Social media & community management",
      "Live KPI dashboard & monthly review call",
    ],
    items: [
      { desc: "Strategy & Account Setup", qty: 1, rate: 20000 },
      { desc: "Social Media Management", qty: 1, rate: 35000 },
      { desc: "Content Creation & SEO", qty: 1, rate: 30000 },
      { desc: "Monthly Reporting & Analytics", qty: 1, rate: 10000 },
    ],
  },
  {
    name: "Paid Ads Scale",
    desc: "Google + Meta performance scaling",
    summary:
      "High-ROAS performance marketing across Google Search, Performance Max, and Meta Ads with conversion tracking and creative testing.",
    deliverables: [
      "Ad account audit, Pixel & Conversion API setup",
      "Google Search & Performance Max campaigns",
      "Meta Ads funnel & A/B creative testing",
      "Weekly ROAS & CPA optimization",
    ],
    items: [
      { desc: "Ad Account Audit & Tracking Setup", qty: 1, rate: 20000 },
      { desc: "Google Ads Management", qty: 1, rate: 35000 },
      { desc: "Meta Ads Management", qty: 1, rate: 30000 },
      { desc: "Ad Creative Production", qty: 1, rate: 25000 },
    ],
  },
  {
    name: "Blank / Custom",
    desc: "Start from scratch",
    summary: "Custom scope of work tailored to client business objectives and deliverables.",
    deliverables: ["Project kickoff & milestone plan"],
    items: [{ desc: "", qty: 1, rate: 0 }],
  },
];

function calcTotals(items: ProposalLineItem[], discountPct: number, taxPct: number) {
  const subtotal = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
  const discount = (subtotal * (Number(discountPct) || 0)) / 100;
  const taxable = subtotal - discount;
  const tax = (taxable * (Number(taxPct) || 0)) / 100;
  return { subtotal, discount, tax, total: taxable + tax };
}

/** True when the string already contains markup we should render as HTML. */
function looksLikeHtml(s: string): boolean {
  return /<\/?(p|br|ul|ol|li|b|strong|i|em|u|h[1-6]|span|div|a)\b/i.test(s);
}

/**
 * Sanitize a terms/notes string into safe display HTML.
 * - Plain text is escaped and newlines become <br>.
 * - HTML keeps only a safe subset of tags/attributes; scripts, event handlers
 *   and javascript: URLs are stripped.
 */
function sanitizeTermsHtml(input: string): string {
  const raw = input ?? "";
  if (!looksLikeHtml(raw)) {
    const esc = raw
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return esc.replace(/\r?\n/g, "<br />");
  }
  let html = raw
    // drop script/style blocks entirely
    .replace(/<\/?(script|style|iframe|object|embed)[^>]*>/gi, "")
    // drop inline event handlers (onclick=...)
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son\w+\s*=\s*'[^']*'/gi, "")
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, "")
    // neutralise javascript: URLs
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"');
  // allow only a safe tag whitelist
  const ALLOWED = new Set([
    "p", "br", "ul", "ol", "li", "b", "strong", "i", "em", "u",
    "h3", "h4", "h5", "h6", "span", "div", "a",
  ]);
  html = html.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (m, tag: string, attrs: string) => {
    const name = tag.toLowerCase();
    if (!ALLOWED.has(name)) return "";
    if (name === "a") {
      const href = /href\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs);
      const url = href ? (href[2] ?? href[3] ?? "#") : "#";
      return m.startsWith("</")
        ? "</a>"
        : `<a href="${url}" target="_blank" rel="noopener noreferrer">`;
    }
    return m.startsWith("</") ? `</${name}>` : `<${name}>`;
  });
  return html;
}

/** Flatten terms HTML to readable plain text for the (text-only) PDF note. */
function termsToPlain(input: string): string {
  const raw = input ?? "";
  if (!looksLikeHtml(raw)) return raw;
  return raw
    .replace(/<\/(p|div|h[1-6]|ul|ol)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Lightweight rich-text editor for Payment & Legal Terms.
 * Produces clean HTML, with a plain-text / raw-HTML toggle for power users.
 */
function RichTermsEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (html: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [rawMode, setRawMode] = useState(false);

  // Keep the contentEditable DOM in sync when the value changes externally
  // (presets, template/lead load, edit open) without clobbering the caret
  // during normal typing.
  useEffect(() => {
    const el = ref.current;
    if (!el || rawMode) return;
    const next = sanitizeTermsHtml(value);
    if (el.innerHTML !== next) el.innerHTML = next;
  }, [value, rawMode]);

  function exec(cmd: string) {
    const el = ref.current;
    if (!el) return;
    el.focus();
    document.execCommand(cmd, false);
    onChange(el.innerHTML);
  }

  const btn =
    "inline-flex h-7 w-7 items-center justify-center rounded-md border border-surface-border bg-background text-muted hover:border-brand-primary hover:text-brand-primary";

  return (
    <div className="rounded-xl border border-surface-border bg-background">
      <div className="flex flex-wrap items-center gap-1 border-b border-surface-border px-2 py-1.5">
        <button type="button" title="Bold" className={btn} onClick={() => exec("bold")}>
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button type="button" title="Italic" className={btn} onClick={() => exec("italic")}>
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button type="button" title="Underline" className={btn} onClick={() => exec("underline")}>
          <Underline className="h-3.5 w-3.5" />
        </button>
        <span className="mx-1 h-4 w-px bg-surface-border" />
        <button
          type="button"
          title="Bullet list"
          className={btn}
          onClick={() => exec("insertUnorderedList")}
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Numbered list"
          className={btn}
          onClick={() => exec("insertOrderedList")}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setRawMode((v) => !v)}
          className="ml-auto rounded-md border border-surface-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted hover:border-brand-primary hover:text-brand-primary"
        >
          {rawMode ? "Visual editor" : "Edit HTML"}
        </button>
      </div>
      {rawMode ? (
        <textarea
          rows={6}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="<ul><li>50% advance on approval</li><li>50% on delivery</li></ul>"
          className="w-full rounded-b-xl bg-background px-3 py-2 font-mono text-[11px] focus:outline-none"
        />
      ) : (
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          onInput={(e) => onChange((e.target as HTMLDivElement).innerHTML)}
          data-placeholder="Type payment & legal terms… use the toolbar for bullets and bold."
          className="prose-terms min-h-[88px] w-full rounded-b-xl px-3 py-2 text-xs leading-relaxed focus:outline-none empty:before:text-muted empty:before:content-[attr(data-placeholder)] [&_li]:ml-4 [&_li]:list-disc [&_ol_li]:list-decimal [&_ul]:my-1 [&_ol]:my-1"
        />
      )}
    </div>
  );
}

export default function ProposalsPage() {
  const router = useRouter();
  const { can } = usePermissions();
  const perm = {
    create: can("CRM & Sales", "create"),
    edit: can("CRM & Sales", "edit"),
    del: can("CRM & Sales", "del"),
    exp: can("CRM & Sales", "exp"),
  };

  const [proposals, setProposals] = useState<ProposalRecord[]>([]);
  const [customTemplates, setCustomTemplates] = useState<ProposalTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [servicesCatalog, setServicesCatalog] = useState<ServiceRecord[]>([]);

  const [view, setView] = useState<"card" | "list">("card");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ProposalStatus>("All");
  const [detail, setDetail] = useState<ProposalRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Builder state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [template, setTemplate] = useState("Website & SEO");
  const [title, setTitle] = useState("");
  const [client, setClient] = useState("");
  const [leadId, setLeadId] = useState("");
  const [preparedBy, setPreparedBy] = useState("NOVA TECH");
  const [currency, setCurrency] = useState<"INR" | "USD" | "AED" | "GBP" | "CAD">("INR");
  const [version, setVersion] = useState("v1.0");
  const [status, setStatus] = useState<ProposalStatus>("Draft");
  const [executiveSummary, setExecutiveSummary] = useState(TEMPLATES[0].summary);
  const [deliverables, setDeliverables] = useState<string[]>(TEMPLATES[0].deliverables);
  const [newDeliverable, setNewDeliverable] = useState("");
  const [items, setItems] = useState<ProposalLineItem[]>(TEMPLATES[0].items);
  const [taxPct, setTaxPct] = useState(18);
  const [discountPct, setDiscountPct] = useState(0);
  const [validity, setValidity] = useState(30);
  const [timelineWeeks, setTimelineWeeks] = useState(4);
  const [terms, setTerms] = useState(
    "<ul><li><strong>50%</strong> advance on approval, <strong>50%</strong> on milestone delivery.</li><li>Prices exclude third-party ad spend &amp; applicable taxes.</li></ul>"
  );
  const [saving, setSaving] = useState(false);
  const [saveTplName, setSaveTplName] = useState("");
  const [savingTplOpen, setSavingTplOpen] = useState(false);

  function notify(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [propRes, clRes, ldRes, svcRes, optRes] = await Promise.all([
        fetch("/api/proposals", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/clients", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/crm/leads", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/services", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
        fetch("/api/custom-options", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
      ]);
      if (Array.isArray(propRes?.proposals)) setProposals(propRes.proposals);
      if (Array.isArray(clRes?.clients)) setClients(clRes.clients);
      if (Array.isArray(ldRes?.leads)) setLeads(ldRes.leads);
      if (Array.isArray(svcRes?.services)) setServicesCatalog(svcRes.services);
      const rawTpls = optRes?.options?.proposal_template;
      if (Array.isArray(rawTpls)) {
        const parsed: ProposalTemplate[] = [];
        for (const s of rawTpls) {
          try {
            const obj = JSON.parse(s) as ProposalTemplate;
            if (obj?.name) parsed.push({ ...obj, isCustom: true, _raw: String(s) });
          } catch {}
        }
        setCustomTemplates(parsed);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totals = useMemo(() => calcTotals(items, discountPct, taxPct), [items, discountPct, taxPct]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return proposals.filter((p) => {
      const mS = statusFilter === "All" || p.status === statusFilter;
      const mQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.client.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q);
      return mS && mQ;
    });
  }, [proposals, search, statusFilter]);

  const stats = useMemo(() => {
    const sentValue = proposals.reduce((s, p) => s + p.valueNum, 0);
    const approved = proposals.filter((p) => p.status === "Approved").length;
    const win = Math.round((approved / Math.max(1, proposals.length)) * 100);
    const avgOpens = (
      proposals.reduce((s, p) => s + p.opens, 0) / Math.max(1, proposals.length)
    ).toFixed(1);
    return { sentValue, approved, win, avgOpens };
  }, [proposals]);

  const KPIS = [
    {
      label: "Proposed Value",
      value: `₹${(stats.sentValue / 100000).toFixed(2)}L`,
      delta: `${proposals.length} proposals`,
      color: "#0f67a6",
      spark: [4.2, 5.8, 7.1, 8.4, 9.2, Math.max(0.5, stats.sentValue / 100000)],
    },
    {
      label: "Approved",
      value: `${stats.approved}`,
      delta: "signed",
      color: "#0eb57d",
      spark: [1, 1, 2, 1, 2, stats.approved + 1],
    },
    {
      label: "Win Rate",
      value: `${stats.win}%`,
      delta: "conversion",
      color: "#1677e8",
      spark: [18, 22, 20, 24, 21, stats.win],
    },
    {
      label: "Avg Opens",
      value: stats.avgOpens,
      delta: "engagement",
      color: "#0d9488",
      spark: [1.5, 1.8, 2.0, 2.3, 2.1, parseFloat(stats.avgOpens) || 1],
    },
  ];

  const allTemplates = useMemo(() => [...TEMPLATES, ...customTemplates], [customTemplates]);

  function applyTemplate(tplName: string) {
    setTemplate(tplName);
    const found = allTemplates.find((t) => t.name === tplName);
    if (!found) return;
    setItems(found.items.map((it) => ({ ...it })));
    setExecutiveSummary(found.summary);
    setDeliverables([...found.deliverables]);
    if (!editingId && !title.trim() && tplName !== "Blank / Custom") {
      setTitle(found.name);
    }
  }

  async function handleSaveCustomTemplate() {
    const tName = saveTplName.trim();
    if (!tName) return;
    const tpl: ProposalTemplate = {
      name: tName,
      desc: `${items.length} items · ${deliverables.length} deliverables`,
      summary: executiveSummary,
      deliverables,
      items: items.filter((it) => it.desc.trim() !== ""),
      isCustom: true,
    };
    const rawValue = JSON.stringify(tpl);
    const res = await fetch("/api/custom-options", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        field_key: "proposal_template",
        value: rawValue,
      }),
    }).catch(() => null);
    if (res && res.ok) {
      setCustomTemplates((prev) => [
        ...prev.filter((x) => x.name !== tName),
        { ...tpl, _raw: rawValue },
      ]);
      setTemplate(tName);
      setSaveTplName("");
      setSavingTplOpen(false);
      notify(`Template "${tName}" saved to database!`);
    }
  }

  async function deleteTemplate(tpl: ProposalTemplate) {
    if (!tpl.isCustom) return;
    if (!confirm(`Delete saved template "${tpl.name}"? This cannot be undone.`)) return;
    // Prefer the exact stored string; fall back to re-stringifying without runtime-only fields.
    const value =
      tpl._raw ??
      JSON.stringify({
        name: tpl.name,
        desc: tpl.desc,
        summary: tpl.summary,
        deliverables: tpl.deliverables,
        items: tpl.items,
        isCustom: true,
      });
    const qs = new URLSearchParams({ field_key: "proposal_template", value });
    const res = await fetch(`/api/custom-options?${qs.toString()}`, {
      method: "DELETE",
    }).catch(() => null);
    if (res && res.ok) {
      setCustomTemplates((prev) => prev.filter((x) => x.name !== tpl.name));
      if (template === tpl.name) setTemplate(TEMPLATES[0].name);
      notify(`Template "${tpl.name}" deleted.`);
    } else {
      notify(`Could not delete "${tpl.name}". You may not have permission.`);
    }
  }

  function handleSelectLead(id: string) {
    setLeadId(id);
    const l = leads.find((x) => x.id === id);
    if (!l) return;
    setClient(l.company);
    if (!title.trim()) setTitle(`${l.service} Proposal`);
    if (l.notes) setExecutiveSummary(l.notes);
    // Country-wise tax region: prefer the lead's country, else its currency, else India.
    const region =
      TAX_REGIONS.find((r) => r.country.toLowerCase() === String(l.country ?? "").toLowerCase()) ??
      TAX_REGIONS.find((r) => r.currency === l.currency) ??
      TAX_REGIONS[0];
    setCurrency(region.currency);
    setTaxPct(region.taxPct);

    // Build the itemised breakdown from the lead's services.
    const matched: ProposalLineItem[] = [];
    if (l.servicesMulti && l.servicesMulti.length > 0 && servicesCatalog.length > 0) {
      for (const sName of l.servicesMulti) {
        const main = servicesCatalog.find((s) => s.name === sName);
        if (main) {
          matched.push({ desc: main.name, qty: 1, rate: main.base_price });
        } else {
          for (const svc of servicesCatalog) {
            const sub = svc.sub_services.find((sb) => sb.name === sName);
            if (sub) matched.push({ desc: `${svc.name} — ${sub.name}`, qty: 1, rate: sub.default_price });
          }
        }
      }
    }

    // Preserve the lead's AGREED deal value EXACTLY — the amount must not change
    // on convert. Keep the breakdown and add one reconciling line so the pre-tax
    // subtotal equals the agreed value; tax is then added on top per region.
    const leadValue = Number(l.valueNum) || 0;
    const subtotal = matched.reduce((s, it) => s + it.qty * it.rate, 0);
    if (leadValue > 0 && matched.length > 0) {
      const diff = Math.round(leadValue - subtotal);
      const final = [...matched];
      if (Math.abs(diff) >= 1) {
        final.push({
          desc: diff < 0 ? "Bundle / Package Discount" : "Agreed Scope Premium",
          qty: 1,
          rate: diff,
        });
      }
      setItems(final);
      setDiscountPct(0);
    } else if (leadValue > 0) {
      setItems([{ desc: `${l.service || l.company} — Agreed Project Scope`, qty: 1, rate: leadValue }]);
      setDiscountPct(0);
    } else if (matched.length > 0) {
      setItems(matched);
    }
  }

  function openNew() {
    setEditingId(null);
    setStep(1);
    setTemplate("Website & SEO");
    setTitle("");
    setClient("");
    setLeadId("");
    setVersion("v1.0");
    setStatus("Draft");
    setExecutiveSummary(TEMPLATES[0].summary);
    setDeliverables([...TEMPLATES[0].deliverables]);
    setNewDeliverable("");
    setItems(TEMPLATES[0].items.map((it) => ({ ...it })));
    setTaxPct(18);
    setDiscountPct(0);
    setValidity(30);
    setTimelineWeeks(4);
    setPreparedBy("NOVA TECH");
    setCurrency("INR");
    setSavingTplOpen(false);
    setSaveTplName("");
    setTerms(
      "50% advance on approval, 50% on milestone delivery. Prices exclude third-party ad spend & GST as applicable."
    );
    setWizardOpen(true);
  }

  function openEdit(p: ProposalRecord) {
    setEditingId(p.id);
    setStep(1);
    setTemplate(p.template || "Blank / Custom");
    setTitle(p.title);
    setClient(p.client);
    setLeadId(p.leadId || "");
    setVersion(p.version);
    setStatus(p.status);
    setExecutiveSummary(p.executiveSummary || TEMPLATES[0].summary);
    setDeliverables(p.deliverables?.length ? [...p.deliverables] : [...TEMPLATES[0].deliverables]);
    setNewDeliverable("");
    setItems(p.items?.length ? p.items.map((it) => ({ ...it })) : [{ desc: p.title, qty: 1, rate: p.valueNum }]);
    setTaxPct(p.taxPct ?? 18);
    setDiscountPct(p.discountPct ?? 0);
    setValidity(p.validity ?? 30);
    setTimelineWeeks(p.timelineWeeks ?? 4);
    setTerms(p.terms || "50% advance, 50% on delivery.");
    setDetail(null);
    setWizardOpen(true);
  }

  function addServiceToItems(desc: string, rate: number) {
    setItems((prev) => {
      const cleaned = prev.filter((it) => it.desc.trim() !== "" || it.rate > 0);
      return [...cleaned, { desc, qty: 1, rate }];
    });
  }

  async function saveProposal(targetStatus: ProposalStatus) {
    const cleanClient = client.trim() || "Client Organization";
    const cleanTitle = title.trim() || `${template} Proposal`;
    const cleanItems = items.filter((it) => it.desc.trim() !== "");
    // Deal value = pre-tax net (subtotal − discount). Tax is shown on top and
    // never inflates the agreed value, so it matches the CRM lead's value.
    const valueNum = Math.round(totals.subtotal - totals.discount);

    setSaving(true);
    try {
      if (editingId) {
        const res = await fetch(`/api/proposals/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client: cleanClient,
            leadId,
            title: cleanTitle,
            version,
            valueNum,
            status: targetStatus,
            template,
            items: cleanItems,
            taxPct,
            discountPct,
            validity,
            preparedBy,
            executiveSummary,
            deliverables,
            timelineWeeks,
            terms,
            currency,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error ?? "Failed to update proposal.");
          return;
        }
        setProposals((prev) => prev.map((p) => (p.id === editingId ? data.proposal : p)));
        setWizardOpen(false);
        notify(`Proposal ${editingId} updated & saved.`);
      } else {
        const maxNum = proposals.reduce((mx, p) => {
          const m = /(\d+)$/.exec(p.id);
          return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
        }, 41);
        const newId = `PR-2026-${String(maxNum + 1).padStart(3, "0")}`;
        const res = await fetch("/api/proposals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: newId,
            client: cleanClient,
            leadId,
            title: cleanTitle,
            version,
            valueNum,
            opens: targetStatus === "Sent" ? 1 : 0,
            status: targetStatus,
            template,
            items: cleanItems,
            taxPct,
            discountPct,
            validity,
            preparedBy,
            executiveSummary,
            deliverables,
            timelineWeeks,
            terms,
            currency,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error ?? "Failed to create proposal.");
          return;
        }
        setProposals((prev) => [data.proposal, ...prev]);
        setWizardOpen(false);
        notify(
          targetStatus === "Sent"
            ? `Proposal ${newId} saved & sent to ${cleanClient}!`
            : `Proposal ${newId} saved as Draft.`
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function updateProposalStatus(p: ProposalRecord, nextStatus: ProposalStatus) {
    const nextOpens = nextStatus === "Sent" ? p.opens + 1 : p.opens;
    setProposals((prev) =>
      prev.map((x) => (x.id === p.id ? { ...x, status: nextStatus, opens: nextOpens } : x))
    );
    await fetch(`/api/proposals/${encodeURIComponent(p.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, opens: nextOpens }),
    }).catch(() => {});
    notify(`${p.id} marked ${nextStatus}.`);
  }

  async function bumpVersion(p: ProposalRecord) {
    const match = /^v(\d+)\.(\d+)$/.exec(p.version);
    const nextVer = match ? `v${match[1]}.${parseInt(match[2], 10) + 1}` : "v1.1";
    setProposals((prev) => prev.map((x) => (x.id === p.id ? { ...x, version: nextVer } : x)));
    await fetch(`/api/proposals/${encodeURIComponent(p.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: nextVer }),
    }).catch(() => {});
    notify(`${p.id} bumped to ${nextVer}.`);
  }

  async function deleteProposal(id: string) {
    setProposals((prev) => prev.filter((p) => p.id !== id));
    setDetail(null);
    await fetch(`/api/proposals/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    notify(`Proposal ${id} deleted.`);
  }

  async function convertToProject(p: ProposalRecord) {
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: p.title,
        client: p.client,
        due: `${p.timelineWeeks} Weeks`,
        status: "Planning",
        priority: "High",
        budget: Number((p.valueNum / 100000).toFixed(2)),
        team: ["AS", "NK"],
        category: p.template || "Website Development",
        tasks: (p.deliverables ?? []).map((d) => ({ name: d, done: false })),
        startDate: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      }),
    }).catch(() => null);
    if (res && res.ok) {
      notify(`${p.id} converted to live Project in /projects!`);
    } else {
      notify(`Could not create project from ${p.id}.`);
    }
  }

  async function convertToQuotation(p: ProposalRecord) {
    const items = (p.items?.length ? p.items : [{ desc: p.title, qty: 1, rate: p.valueNum }]).map(
      (it) => ({ desc: it.desc, qty: it.qty, rate: it.rate, recurring: false })
    );
    const validDate = new Date();
    validDate.setDate(validDate.getDate() + (p.validity || 30));
    const validUntil = validDate.toISOString().slice(0, 10);
    const res = await fetch("/api/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: p.client,
        proposalId: p.id,
        type: "One-Time Project",
        currency: "INR",
        symbol: "₹",
        fx: 1,
        items,
        milestones: [
          { name: "Advance (on sign-off)", pct: 50 },
          { name: "On Delivery", pct: 50 },
        ],
        taxPct: p.taxPct ?? 18,
        discountPct: p.discountPct ?? 0,
        validUntil,
        status: "Draft",
        notes: p.executiveSummary || `Generated from proposal ${p.id} (${p.version}).`,
      }),
    }).catch(() => null);
    if (res && res.ok) {
      const data = await res.json().catch(() => ({}));
      notify(`Quotation ${data?.quotation?.id ?? ""} created from ${p.id}. Opening Quotations…`);
      router.push("/quotations");
    } else {
      notify(`Could not create quotation from ${p.id}.`);
    }
  }

  function downloadProposalPdf(p: ProposalRecord) {
    const itemsList = p.items?.length ? p.items : [{ desc: p.title, qty: 1, rate: p.valueNum }];
    const t = calcTotals(itemsList, p.discountPct ?? 0, p.taxPct ?? 18);
    const cur = p.currency ?? "INR";
    const sym = currencySymbol(cur).trim() || "₹";
    const money = (n: number) => `${sym}${Math.round(n).toLocaleString("en-IN")}`;
    downloadPdf(`${p.id}-${p.client.replace(/\s+/g, "-")}`, {
      docType: "Service Proposal",
      title: p.title,
      subtitle: `${p.id} (${p.version}) · Valid ${p.validity ?? 30} days · Timeline: ${p.timelineWeeks ?? 4} weeks`,
      meta: [
        ["Client", p.client],
        ["Prepared By", p.preparedBy || "NOVA TECH"],
        ["Status", p.status],
        ["Template", p.template || "Custom"],
      ],
      columns: ["Deliverable / Service", "Qty", "Rate", "Amount"],
      alignRight: [1, 2, 3],
      rows: [
        ...itemsList.map((it) => [
          it.desc,
          String(it.qty),
          money(it.rate),
          money(it.qty * it.rate),
        ]),
        ...(t.discount > 0 ? [["Discount", "", "", `-${money(t.discount)}`]] : []),
        [`${taxLabelForCurrency(cur)} (${p.taxPct ?? 18}%)`, "", "", money(t.tax)],
        ["Total Payable", "", "", money(t.total)],
      ],
      sections: [
        ...(p.executiveSummary
          ? [{ heading: "Executive Summary", body: p.executiveSummary }]
          : []),
        {
          heading: "Payment & Legal Terms",
          body:
            termsToPlain(p.terms || "") ||
            "50% advance on approval, 50% on milestone delivery.",
        },
      ],
      note: `Valid for ${p.validity ?? 30} days from the date of issue.`,
    });
    notify(`Proposal ${p.id} PDF downloaded.`);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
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
            Module 01 · Proposal Management
          </span>
          <h1 className="mt-1 text-2xl font-bold">Branded Service Proposals</h1>
          <p className="text-sm text-muted">
            Database-backed split-screen proposal builder with live preview, PDF export, versioning &amp; 1-click project conversion.
          </p>
        </div>
        {perm.create && (
          <button
            type="button"
            onClick={openNew}
            className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Create Proposal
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
              placeholder="Search proposals, clients..."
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

      {/* Proposals Grid / List */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl border border-surface-border bg-surface" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-surface-border bg-surface p-12 text-center">
          <FileText className="mx-auto h-8 w-8 text-brand-primary/60" />
          <p className="mt-3 text-sm font-semibold text-foreground">No proposals yet</p>
          <p className="mt-1 text-xs text-muted">
            Create your first branded proposal with live pricing &amp; PDF export.
          </p>
          {perm.create && (
            <button
              type="button"
              onClick={openNew}
              className="nova-gradient mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Proposal
            </button>
          )}
        </div>
      ) : view === "card" ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-2xl border border-surface-border bg-surface p-5 transition-colors hover:border-brand-primary/40"
            >
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-brand-primary">{p.id}</span>
                  <button
                    type="button"
                    onClick={() => perm.edit && bumpVersion(p)}
                    title="Bump version"
                    className="inline-flex items-center gap-1 rounded-md border border-surface-border px-1.5 py-0.5 text-[10px] font-medium text-muted hover:border-brand-primary hover:text-brand-primary"
                  >
                    <History className="h-2.5 w-2.5" /> {p.version}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setDetail(p)}
                  className="mt-2 block text-left text-base font-semibold hover:text-brand-primary"
                >
                  {p.title}
                </button>
                <p className="text-xs text-muted">
                  {p.client} · {p.template}
                </p>
                <p className="mt-3 text-xl font-bold tabular-nums">{fmt(p.valueNum, p.currency)}</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {p.timelineWeeks} wks · Valid {p.validity}d · {p.items?.length ?? 0} items
                </p>
              </div>

              <div className="mt-4 space-y-3 border-t border-surface-border pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 text-muted">
                    <Eye className="h-3.5 w-3.5" />{" "}
                    {p.opens ? `Opened ${p.opens}x` : "Not opened"}
                  </span>
                  {perm.edit ? (
                    <select
                      value={p.status}
                      onChange={(e) => updateProposalStatus(p, e.target.value as ProposalStatus)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold focus:outline-none ${statusTone[p.status]}`}
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st} className="bg-surface text-foreground">
                          {st}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusTone[p.status]}`}>
                      {p.status}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => downloadProposalPdf(p)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-surface-border py-1.5 text-[11px] font-semibold hover:border-brand-primary"
                  >
                    <Download className="h-3 w-3" /> PDF
                  </button>
                  {perm.edit && (
                    <button
                      type="button"
                      onClick={() => updateProposalStatus(p, "Sent")}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-surface-border py-1.5 text-[11px] font-semibold hover:border-brand-primary"
                    >
                      <Send className="h-3 w-3" /> Send
                    </button>
                  )}
                  {(p.status === "Sent" || p.status === "Under Review" || p.status === "Approved") &&
                    perm.create && (
                      <button
                        type="button"
                        onClick={() => convertToQuotation(p)}
                        title="Generate a quotation from this proposal"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-brand-primary/40 bg-brand-primary/10 py-1.5 text-[11px] font-semibold text-brand-primary"
                      >
                        <FileCheck className="h-3 w-3" /> Quotation
                      </button>
                    )}
                  {p.status === "Approved" && perm.create && (
                    <button
                      type="button"
                      onClick={() => convertToProject(p)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-brand-green/15 py-1.5 text-[11px] font-semibold text-brand-teal dark:text-brand-green"
                    >
                      <ArrowRightLeft className="h-3 w-3" /> Project
                    </button>
                  )}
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
                      onClick={() => deleteProposal(p.id)}
                      title="Delete"
                      className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-surface-border bg-background/60 text-[11px] font-semibold tracking-wider text-muted uppercase">
                <tr>
                  <th className="px-4 py-3">Proposal</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Template</th>
                  <th className="px-4 py-3">Deal Value (net)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {visible.map((p) => (
                  <tr key={p.id} className="hover:bg-background/40">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDetail(p)}
                        className="font-semibold text-foreground hover:text-brand-primary"
                      >
                        {p.title}
                      </button>
                      <p className="font-mono text-[10px] text-brand-primary">
                        {p.id} · {p.version}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-muted">{p.client}</td>
                    <td className="px-4 py-3 text-muted">{p.template}</td>
                    <td className="px-4 py-3 font-bold tabular-nums">{fmt(p.valueNum, p.currency)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${statusTone[p.status]}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => downloadProposalPdf(p)}
                          className="rounded-lg border border-surface-border px-2 py-1 text-[11px] font-semibold hover:border-brand-primary"
                        >
                          PDF
                        </button>
                        {perm.edit && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {perm.del && (
                          <button
                            type="button"
                            onClick={() => deleteProposal(p.id)}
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
      )}

      {/* Advance Split-Screen Proposal Builder Modal */}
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
                  <Sparkles className="h-3 w-3" /> Advance Proposal Builder
                </span>
                <h2 className="text-base font-bold">
                  {editingId ? `Edit Proposal · ${editingId}` : "Create Branded Service Proposal"}
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                {[
                  { n: 1, label: "1. Client & Setup" },
                  { n: 2, label: "2. Scope & Deliverables" },
                  { n: 3, label: "3. Services & Pricing" },
                  { n: 4, label: "4. Terms & Publish" },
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
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="text-xs font-semibold text-muted">
                          Choose Starter Template ({allTemplates.length})
                        </label>
                        <button
                          type="button"
                          onClick={() => setSavingTplOpen((v) => !v)}
                          className="text-[11px] font-semibold text-brand-primary hover:underline"
                        >
                          {savingTplOpen ? "Cancel" : "+ Save Current as Template"}
                        </button>
                      </div>
                      {savingTplOpen && (
                        <div className="mb-2.5 flex gap-2">
                          <input
                            value={saveTplName}
                            onChange={(e) => setSaveTplName(e.target.value)}
                            placeholder="New template name (e.g. E-Commerce Growth)"
                            className="flex-1 rounded-xl border border-brand-primary bg-background px-3 py-1.5 text-xs focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleSaveCustomTemplate}
                            className="nova-gradient rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Save Template
                          </button>
                        </div>
                      )}
                      <div className="grid gap-2 sm:grid-cols-2">
                        {allTemplates.map((t) => (
                          <div
                            key={t.name}
                            className={`group relative rounded-xl border transition-colors ${
                              template === t.name
                                ? "border-brand-primary bg-brand-primary/10"
                                : "border-surface-border bg-background/60 hover:border-brand-primary/40"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => applyTemplate(t.name)}
                              className="w-full rounded-xl p-3 text-left"
                            >
                              <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                                <span className="inline-flex min-w-0 items-center gap-1.5">
                                  <LayoutTemplate className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                                  <span className="truncate">{t.name}</span>
                                </span>
                                {t.isCustom && (
                                  <span className="shrink-0 rounded bg-brand-green/15 px-1.5 py-0.5 text-[9px] text-brand-teal dark:text-brand-green">
                                    Saved
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 pr-5 text-[11px] text-muted">{t.desc}</p>
                            </button>
                            {t.isCustom && (
                              <button
                                type="button"
                                title={`Delete template "${t.name}"`}
                                aria-label={`Delete template ${t.name}`}
                                onClick={() => deleteTemplate(t)}
                                className="absolute bottom-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted opacity-70 transition hover:bg-red-500/10 hover:text-red-500 hover:opacity-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {leads.length > 0 && (
                      <div className="rounded-xl border border-brand-primary/30 bg-brand-primary/5 p-3">
                        <label className="mb-1 block text-[11px] font-semibold text-brand-primary">
                          Link CRM Lead (Optional — Auto-fills Client, Services &amp; Title)
                        </label>
                        <select
                          value={leadId}
                          onChange={(e) => handleSelectLead(e.target.value)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        >
                          <option value="">— Select from CRM Pipeline —</option>
                          {leads.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.company} ({l.name}) · {l.service} · {l.value.replace(/^\?/, "₹")}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">
                          Client / Company *
                        </label>
                        <input
                          required
                          list="proposal-clients-list"
                          value={client}
                          onChange={(e) => setClient(e.target.value)}
                          placeholder="Select or type client name"
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                        <datalist id="proposal-clients-list">
                          {clients.map((c) => (
                            <option key={c.id} value={c.name} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">
                          Proposal Title *
                        </label>
                        <input
                          required
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g. Corporate Website & SEO"
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">Prepared By</label>
                        <input
                          value={preparedBy}
                          onChange={(e) => setPreparedBy(e.target.value)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">Currency</label>
                        <select
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value as "INR" | "USD" | "AED" | "GBP" | "CAD")}
                          className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        >
                          <option value="INR">INR (₹)</option>
                          <option value="USD">USD ($)</option>
                          <option value="AED">AED</option>
                          <option value="GBP">GBP (£)</option>
                          <option value="CAD">CAD (C$)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">Version</label>
                        <input
                          value={version}
                          onChange={(e) => setVersion(e.target.value)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">
                          Timeline (Wks)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={timelineWeeks}
                          onChange={(e) => setTimelineWeeks(Number(e.target.value) || 1)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted">
                          Valid (Days)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={validity}
                          onChange={(e) => setValidity(Number(e.target.value) || 15)}
                          className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-muted">
                        Executive Summary
                      </label>
                      <textarea
                        rows={4}
                        value={executiveSummary}
                        onChange={(e) => setExecutiveSummary(e.target.value)}
                        placeholder="Describe project goals, approach, and expected business outcome..."
                        className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                      />
                    </div>

                    <div className="space-y-2.5">
                      <label className="block text-xs font-semibold text-muted">
                        Key Deliverables &amp; Milestones ({deliverables.length})
                      </label>
                      <div className="flex gap-2">
                        <input
                          value={newDeliverable}
                          onChange={(e) => setNewDeliverable(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && newDeliverable.trim()) {
                              e.preventDefault();
                              setDeliverables((prev) => [...prev, newDeliverable.trim()]);
                              setNewDeliverable("");
                            }
                          }}
                          placeholder="Add deliverable (e.g. Monthly GA4 & GSC Dashboard)..."
                          className="flex-1 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newDeliverable.trim()) return;
                            setDeliverables((prev) => [...prev, newDeliverable.trim()]);
                            setNewDeliverable("");
                          }}
                          className="nova-gradient rounded-xl px-4 py-2 text-xs font-semibold text-white"
                        >
                          + Add
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {deliverables.map((d, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 rounded-xl border border-surface-border bg-background/60 px-3 py-1.5 text-xs"
                          >
                            <Check className="h-3.5 w-3.5 shrink-0 text-brand-green" />
                            <input
                              value={d}
                              onChange={(e) =>
                                setDeliverables((prev) =>
                                  prev.map((x, i) => (i === idx ? e.target.value : x))
                                )
                              }
                              className="flex-1 bg-transparent text-xs focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDeliverables((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-muted hover:text-rose-500"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {step === 3 && (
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
                                onClick={() => addServiceToItems(s.name, s.base_price)}
                                className="rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-brand-primary hover:text-brand-primary"
                              >
                                + {s.name} ({fmt(s.base_price)})
                              </button>
                            ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-muted">
                          Proposal Line Items
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setItems((p) => [...p, { desc: "", qty: 1, rate: 0 }])
                          }
                          className="text-xs font-semibold text-brand-primary hover:underline"
                        >
                          + Add Row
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
                              placeholder="Service / deliverable description"
                              className="col-span-6 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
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
                              className="col-span-3 rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                            />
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

                    {/* Country-wise tax structure — sets currency + tax rate + label */}
                    <div className="pt-2">
                      <label className="mb-1 block text-xs font-medium text-muted">
                        Tax Region (country-wise)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {TAX_REGIONS.map((r) => {
                          const active = currency === r.currency;
                          return (
                            <button
                              key={r.key}
                              type="button"
                              onClick={() => {
                                setCurrency(r.currency);
                                setTaxPct(r.taxPct);
                              }}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                active
                                  ? "border-brand-primary bg-brand-primary/10 text-brand-primary"
                                  : "border-surface-border text-muted hover:border-brand-primary/40 hover:text-foreground"
                              }`}
                            >
                              {r.country} · {r.taxLabel} {r.taxPct}%
                            </button>
                          );
                        })}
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

                {step === 4 && (
                  <div className="space-y-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-muted">
                        Proposal Status
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as ProposalStatus)}
                        className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-muted">
                          Payment &amp; Legal Terms
                        </label>
                        <div className="flex flex-wrap gap-1">
                          {[
                            {
                              label: "50/50 Split",
                              text: "<ul><li><strong>50%</strong> advance on approval</li><li><strong>50%</strong> on final delivery</li></ul>",
                            },
                            {
                              label: "40/30/30",
                              text: "<ul><li><strong>40%</strong> kickoff advance</li><li><strong>30%</strong> on staging</li><li><strong>30%</strong> on launch</li></ul>",
                            },
                            {
                              label: "Monthly Retainer",
                              text: "<p><strong>100% monthly advance</strong> billed on the 1st of every month.</p>",
                            },
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => setTerms(preset.text)}
                              className="rounded-md border border-surface-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted hover:border-brand-primary hover:text-brand-primary"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <RichTermsEditor value={terms} onChange={setTerms} />
                      <p className="mt-1 text-[10px] text-muted">
                        Formatting (bullets, bold, links) is saved as HTML and shown
                        exactly like this in the proposal preview &amp; PDF.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Live Branded Preview */}
              <div className="overflow-y-auto bg-background/60 p-6 lg:col-span-5">
                <div className="rounded-2xl border border-surface-border bg-surface p-5 shadow-lg space-y-4">
                  <div className="nova-gradient h-1 w-full rounded-full" />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-brand-primary uppercase">
                        <input
                          value={preparedBy}
                          onChange={(e) => setPreparedBy(e.target.value)}
                          placeholder="NOVA TECH"
                          className="w-24 bg-transparent uppercase focus:rounded focus:bg-background focus:px-1 focus:outline-none"
                        />
                        <span>· SERVICE PROPOSAL</span>
                      </div>
                      <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Untitled Service Proposal"
                        className="w-full bg-transparent text-base font-bold text-foreground focus:rounded focus:bg-background focus:px-1.5 focus:outline-none"
                      />
                      <div className="flex items-center gap-1 text-xs text-muted">
                        <Building2 className="h-3 w-3 shrink-0 text-brand-primary" />
                        <span>Prepared for:</span>
                        <input
                          value={client}
                          onChange={(e) => setClient(e.target.value)}
                          placeholder="Client Name"
                          className="min-w-0 flex-1 bg-transparent font-semibold text-foreground focus:rounded focus:bg-background focus:px-1.5 focus:outline-none"
                        />
                      </div>
                    </div>
                    <input
                      value={version}
                      onChange={(e) => setVersion(e.target.value)}
                      className="w-14 shrink-0 rounded-md border border-surface-border bg-transparent px-2 py-0.5 text-center text-[10px] font-semibold text-muted focus:border-brand-primary focus:outline-none"
                    />
                  </div>

                  <div className="rounded-xl border border-surface-border bg-background/50 p-3">
                    <p className="text-[10px] font-semibold uppercase text-muted">
                      Executive Summary
                    </p>
                    <textarea
                      rows={2}
                      value={executiveSummary}
                      onChange={(e) => setExecutiveSummary(e.target.value)}
                      placeholder="Write executive summary..."
                      className="mt-1 w-full resize-none bg-transparent text-[11px] leading-relaxed text-foreground/90 focus:outline-none"
                    />
                  </div>

                  {deliverables.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[10px] font-semibold uppercase text-muted">
                        Deliverables ({timelineWeeks} Weeks)
                      </p>
                      <ul className="space-y-1 text-[11px]">
                        {deliverables.map((d, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-foreground/90">
                            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-brand-green" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="border-t border-surface-border pt-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase text-muted">
                      Investment Breakdown
                    </p>
                    <div className="space-y-1.5 text-[11px]">
                      {items
                        .filter((it) => it.desc.trim())
                        .map((it, i) => (
                          <div key={i} className="flex justify-between gap-2">
                            <span className="truncate text-muted">
                              {it.desc} × {it.qty}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums">
                              {fmt(it.qty * it.rate, currency)}
                            </span>
                          </div>
                        ))}
                    </div>
                    <div className="mt-3 space-y-1 border-t border-surface-border pt-2 text-xs">
                      <div className="flex justify-between text-muted">
                        <span>Subtotal</span>
                        <span>{fmt(totals.subtotal, currency)}</span>
                      </div>
                      {totals.discount > 0 && (
                        <div className="flex justify-between text-emerald-500">
                          <span>Discount ({discountPct}%)</span>
                          <span>-{fmt(totals.discount, currency)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-muted">
                        <span>{taxLabelForCurrency(currency)} ({taxPct}%)</span>
                        <span>{fmt(totals.tax, currency)}</span>
                      </div>
                      <div className="flex justify-between pt-1 text-sm font-bold text-foreground">
                        <span>Grand Total</span>
                        <span className="text-brand-primary">{fmt(totals.total, currency)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-surface-border pt-2 text-[10px] text-muted">
                    <span className="font-semibold">Valid for {validity} days.</span>
                    <div
                      className="mt-1 leading-relaxed [&_a]:text-brand-primary [&_a]:underline [&_li]:ml-4 [&_li]:list-disc [&_ol_li]:list-decimal [&_ol]:my-0.5 [&_ul]:my-0.5"
                      dangerouslySetInnerHTML={{ __html: sanitizeTermsHtml(terms) }}
                    />
                  </div>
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
                  onClick={() => saveProposal("Draft")}
                  className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-foreground hover:border-brand-primary disabled:opacity-60"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveProposal(editingId ? status : "Sent")}
                  className="nova-gradient inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Save & Send Proposal"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Proposal Detail Drawer */}
      {detail && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
        >
          <div
            className="h-full w-full max-w-md overflow-y-auto border-l border-surface-border bg-surface p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono text-xs font-semibold text-brand-primary">
                  {detail.id} · {detail.version}
                </span>
                <h2 className="mt-1 text-lg font-bold">{detail.title}</h2>
                <p className="text-xs text-muted">
                  {detail.client} · {detail.timelineWeeks} weeks · Valid {detail.validity}d
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-surface-border bg-background/60 p-4">
              <p className="text-[11px] text-muted">Deal Value (net, excl. tax)</p>
              <p className="mt-1 text-2xl font-bold">{fmt(detail.valueNum, detail.currency)}</p>
              <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${statusTone[detail.status]}`}>
                {detail.status}
              </span>
            </div>

            {detail.executiveSummary && (
              <div>
                <p className="mb-1 text-xs font-semibold">Executive Summary</p>
                <p className="text-xs text-muted leading-relaxed">{detail.executiveSummary}</p>
              </div>
            )}

            {detail.deliverables && detail.deliverables.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold">Deliverables</p>
                <ul className="space-y-1.5 text-xs">
                  {detail.deliverables.map((d, i) => (
                    <li key={i} className="flex items-start gap-2 text-muted">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-green" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => downloadProposalPdf(detail)}
                className="nova-gradient inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
              {perm.edit && (
                <button
                  type="button"
                  onClick={() => openEdit(detail)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-surface-border px-4 py-2.5 text-xs font-semibold hover:border-brand-primary"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Footer note */}
      <div className="flex items-center gap-3 rounded-2xl border border-surface-border bg-surface p-5">
        <Copy className="h-5 w-5 text-brand-primary" />
        <p className="text-xs text-muted">
          Proposals sync live with CRM Leads, Services Catalog, and Projects — approved proposals convert to delivery projects in 1 click.
        </p>
      </div>
    </div>
  );
}
