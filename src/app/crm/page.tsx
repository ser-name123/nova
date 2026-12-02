"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Columns3,
  Flame,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Snowflake,
  Sun,
  Table2,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { MiniSparkline } from "@/components/charts/MiniCharts";
import { OptionSelect } from "@/components/ui/OptionSelect";
import { usePermissions } from "@/lib/permissions";
import type { ServiceRecord } from "@/lib/services";
import type { ClientRecord } from "@/lib/clients";

type Priority = string;
type Lead = {
  id: string;
  name: string;
  company: string;
  service: string;
  source: string;
  priority: Priority;
  stage: string;
  value: string;
  valueNum: number;
  email: string;
  phone: string;
  jobTitle?: string;
  website?: string;
  owner?: string;
  followUp?: string;
  tags?: string[];
  notes?: string;
  score?: number;
  timeline?: string;
  country?: string;
  city?: string;
  industry?: string;
  companySize?: string;
  servicesMulti?: string[];
  billingModel?: string;
  currency?: string;
  utmCampaign?: string;
  lostReason?: string;
  budgetConfirmed?: boolean;
  decisionMaker?: boolean;
  preferredChannel?: string;
  autoWelcomeMsg?: boolean;
  autoFollowUp2d?: boolean;
  attachments?: { name: string; size: string; category: string }[];
};

const STAGES = ["New", "Contacted", "Interested", "Meeting Scheduled", "Proposal Sent", "Negotiation", "Won"];

const priorityTone: Record<Priority, string> = {
  Hot: "bg-rose-500/10 text-rose-500",
  Warm: "bg-amber-500/10 text-amber-500",
  Cold: "bg-sky-500/10 text-sky-500",
};

const PRIORITY_ICON: Record<Priority, React.ElementType> = { Hot: Flame, Warm: Sun, Cold: Snowflake };

export default function CrmPage() {
  const { can } = usePermissions();
  const perm = {
    create: can("CRM & Sales", "create"),
    edit: can("CRM & Sales", "edit"),
    del: can("CRM & Sales", "del"),
  };
  const [leads, setLeads] = useState<Lead[]>([]);
  const [view, setView] = useState<"board" | "table">("board");
  const [stageFilter, setStageFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState<"All" | Priority>("All");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Lead | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [service, setService] = useState("Website + SEO");
  const [source, setSource] = useState("Manual Entry");
  const [stage, setStage] = useState("New");
  const [priority, setPriority] = useState<Priority>("Hot");
  const [value, setValue] = useState("150000");
  const [owner, setOwner] = useState("Auto-Assign (Round Robin)");
  const [followUp, setFollowUp] = useState("");
  const [tags, setTags] = useState<string[]>(["Retainer"]);
  const [notes, setNotes] = useState("");
  const [countryOptions, setCountryOptions] = useState([
    "India",
    "United Arab Emirates",
    "United States",
    "United Kingdom",
    "Canada",
    "Australia",
    "Singapore",
    "Germany",
  ]);
  const [industryOptions, setIndustryOptions] = useState([
    "Real Estate & Infra",
    "Healthcare & Clinics",
    "E-Commerce & Retail",
    "SaaS & IT Services",
    "Finance & Advisory",
    "Logistics & Manufacturing",
  ]);
  const [billingOptions, setBillingOptions] = useState([
    "One-Time Project",
    "Monthly Retainer",
    "Hybrid (Setup + MRR)",
  ]);
  const [addingField, setAddingField] = useState<
    | "country"
    | "industry"
    | "billing"
    | "timeline"
    | "priority"
    | "service"
    | "currency"
    | "source"
    | "stage"
    | "tag"
    | null
  >(null);
  const [tagOptions, setTagOptions] = useState<string[]>([
    "High Budget",
    "Retainer",
    "Urgent",
    "SEO",
    "Paid Ads",
    "Enterprise",
  ]);
  const [servicesCatalog, setServicesCatalog] = useState<ServiceRecord[]>([]);
  const [existingClients, setExistingClients] = useState<ClientRecord[]>([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [manualPriceOverride, setManualPriceOverride] = useState(false);
  const [serviceOptions, setServiceOptions] = useState<string[]>([
    "SEO",
    "Google Ads",
    "Meta Ads",
    "Website Dev",
    "Branding",
    "Social Media",
    "Hosting & M365",
    "Content & Email",
  ]);

  useEffect(() => {
    fetch("/api/admin/services", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.services)) {
          setServicesCatalog(d.services);
          const activeNames = d.services
            .filter((s: ServiceRecord) => s.is_active)
            .map((s: ServiceRecord) => s.name);
          if (activeNames.length > 0) {
            setServiceOptions(activeNames);
          }
        }
      })
      .catch(() => {});

    fetch("/api/custom-options", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const opts = (d?.options ?? {}) as Record<string, string[]>;
        const merge = (setter: React.Dispatch<React.SetStateAction<string[]>>, key: string) => {
          const saved = opts[key];
          if (!Array.isArray(saved) || saved.length === 0) return;
          setter(saved);
        };
        merge(setCountryOptions, "country");
        merge(setIndustryOptions, "industry");
        merge(setBillingOptions, "billing");
        merge(setCurrencyOptions, "currency");
        merge(setSourceOptions, "source");
        merge(setTimelineOptions, "timeline");
        merge(setStageOptions, "stage");
        merge(setPriorityOptions, "priority");
        merge(setTagOptions, "tag");
      })
      .catch(() => {});
    fetch("/api/crm/leads", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.leads)) {
          setLeads(d.leads);
        }
      })
      .catch(() => {});

    fetch("/api/clients", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.clients)) {
          setExistingClients(d.clients);
        }
      })
      .catch(() => {});
  }, []);
  const [timelineOptions, setTimelineOptions] = useState([
    "Immediate (<15d)",
    "This Month",
    "Next Quarter",
  ]);
  const [priorityOptions, setPriorityOptions] = useState<string[]>([
    "Hot",
    "Warm",
    "Cold",
  ]);
  const [customOptionVal, setCustomOptionVal] = useState("");
  const [country, setCountry] = useState("India");
  const [city, setCity] = useState("");
  const [industry, setIndustry] = useState("Real Estate & Infra");
  const [companySize, setCompanySize] = useState("11–50");
  const [servicesMulti, setServicesMulti] = useState<string[]>(["Website Dev", "Technical SEO"]);
  const [billingModel, setBillingModel] = useState<string>("Hybrid (Setup + MRR)");
  const [currency, setCurrency] = useState<string>("INR");
  const [currencyOptions, setCurrencyOptions] = useState<string[]>([
    "INR",
    "USD",
    "AED",
    "GBP",
    "EUR",
  ]);
  const [sourceOptions, setSourceOptions] = useState<string[]>([
    "Manual Entry",
    "Website Form",
    "Meta Lead Form",
    "Google Ads",
    "WhatsApp Bot",
    "LinkedIn Lead Gen",
    "Referral",
  ]);
  const [stageOptions, setStageOptions] = useState<string[]>([...STAGES, "Lost"]);
  const [mrrValue, setMrrValue] = useState("45000");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [lostReason, setLostReason] = useState("Price / Budget Mismatch");
  const [preferredChannel, setPreferredChannel] = useState<"WhatsApp" | "Phone" | "Email" | "Meet">("WhatsApp");
  const [autoFollowUp2d, setAutoFollowUp2d] = useState(true);
  const [autoWelcomeMsg, setAutoWelcomeMsg] = useState(true);
  const [timeline, setTimeline] = useState("Immediate (<15d)");
  const [budgetConfirmed, setBudgetConfirmed] = useState(true);
  const [decisionMaker, setDecisionMaker] = useState(true);
  const [attachments, setAttachments] = useState<
    { name: string; size: string; category: string }[]
  >([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      const mStage = stageFilter === "All" || l.stage === stageFilter;
      const mPrio = priorityFilter === "All" || l.priority === priorityFilter;
      const mQ = !q || l.name.toLowerCase().includes(q) || l.company.toLowerCase().includes(q) || l.service.toLowerCase().includes(q);
      return mStage && mPrio && mQ;
    });
  }, [leads, search, stageFilter, priorityFilter]);

  const stats = useMemo(() => {
    const open = leads.filter((l) => l.stage !== "Won");
    const pipeline = open.reduce((s, l) => s + l.valueNum, 0);
    const hot = leads.filter((l) => l.priority === "Hot" && l.stage !== "Won").length;
    const won = leads.filter((l) => l.stage === "Won").length;
    const conv = Math.round((won / Math.max(1, leads.length)) * 100);
    return { pipeline, open: open.length, hot, won, conv };
  }, [leads]);

  const KPIS = [
    { label: "Open Pipeline", value: `₹${stats.pipeline.toFixed(2)}L`, delta: "+18.4%", color: "#0eb57d", spark: [11, 13, 12, 15, 17, stats.pipeline] },
    { label: "Open Leads", value: `${stats.open}`, delta: "live", color: "#0f67a6", spark: [18, 20, 19, 22, 21, stats.open] },
    { label: "Hot Leads", value: `${stats.hot}`, delta: "priority", color: "#e11d48", spark: [3, 5, 4, 6, 5, stats.hot] },
    { label: "Conversion", value: `${stats.conv}%`, delta: "MTD", color: "#1677e8", spark: [20, 24, 22, 28, 26, stats.conv] },
  ];

  function resetForm() {
    setSelectedClientId("");
    setName("");
    setCompany("");
    setJobTitle("");
    setEmail("");
    setPhone("");
    setWebsite("");
    setService("Website + SEO");
    setSource("Manual Entry");
    setStage("New");
    setPriority("Hot");
    setValue("70000");
    setManualPriceOverride(false);
    setOwner("Auto-Assign (Round Robin)");
    setFollowUp("");
    setTags(["Retainer"]);
    setNotes("");
    setCountry("India");
    setCity("");
    setIndustry("Real Estate & Infra");
    setCompanySize("11–50");
    setServicesMulti(["SEO", "Website Dev"]);
    setBillingModel("Hybrid (Setup + MRR)");
    setCurrency("INR");
    setMrrValue("70000");
    setUtmCampaign("");
    setLostReason("Price / Budget Mismatch");
    setPreferredChannel("WhatsApp");
    setAutoFollowUp2d(true);
    setAutoWelcomeMsg(true);
    setAttachments([]);
  }

  function handleFileSelect(files: FileList | null) {
    if (!files || files.length === 0) return;
    const next = Array.from(files).map((f) => ({
      name: f.name,
      size:
        f.size >= 1024 * 1024
          ? `${(f.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(f.size / 1024))} KB`,
      category: "RFP / Brief",
    }));
    setAttachments((prev) => [...prev, ...next]);
  }

  function addCustomOption(
    field:
      | "country"
      | "industry"
      | "billing"
      | "timeline"
      | "priority"
      | "service"
      | "currency"
      | "source"
      | "stage"
      | "tag"
  ) {
    const val = customOptionVal.trim();
    if (!val) return;
    if (field === "country") {
      if (!countryOptions.includes(val)) setCountryOptions((p) => [...p, val]);
      setCountry(val);
    } else if (field === "industry") {
      if (!industryOptions.includes(val)) setIndustryOptions((p) => [...p, val]);
      setIndustry(val);
    } else if (field === "billing") {
      if (!billingOptions.includes(val)) setBillingOptions((p) => [...p, val]);
      setBillingModel(val);
    } else if (field === "timeline") {
      if (!timelineOptions.includes(val)) setTimelineOptions((p) => [...p, val]);
      setTimeline(val);
    } else if (field === "service") {
      if (!serviceOptions.includes(val)) setServiceOptions((p) => [...p, val]);
      if (!servicesMulti.includes(val)) {
        const next = [...servicesMulti, val];
        setServicesMulti(next);
        setService(next.join(" + "));
      }
    } else if (field === "currency") {
      const code = val.toUpperCase();
      if (!currencyOptions.includes(code)) setCurrencyOptions((p) => [...p, code]);
      setCurrency(code);
    } else if (field === "source") {
      if (!sourceOptions.includes(val)) setSourceOptions((p) => [...p, val]);
      setSource(val);
    } else if (field === "stage") {
      if (!stageOptions.includes(val)) setStageOptions((p) => [...p, val]);
      setStage(val);
    } else if (field === "tag") {
      if (!tagOptions.includes(val)) setTagOptions((p) => [...p, val]);
      if (!tags.includes(val)) setTags((p) => [...p, val]);
    } else {
      if (!priorityOptions.includes(val)) setPriorityOptions((p) => [...p, val]);
      setPriority(val);
    }
    const persistedVal = field === "currency" ? val.toUpperCase() : val;
    fetch("/api/custom-options", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ field_key: field, value: persistedVal }),
    }).catch(() => {});
    setCustomOptionVal("");
    setAddingField(null);
  }

  function removeCustomOption(
    field:
      | "country"
      | "industry"
      | "billing"
      | "timeline"
      | "priority"
      | "currency"
      | "source"
      | "stage"
      | "tag",
    targetVal: string
  ) {
    if (!targetVal) return;
    if (field === "country" && countryOptions.length > 1) {
      const next = countryOptions.filter((x) => x !== targetVal);
      setCountryOptions(next);
      if (country === targetVal) setCountry(next[0]);
    } else if (field === "industry" && industryOptions.length > 1) {
      const next = industryOptions.filter((x) => x !== targetVal);
      setIndustryOptions(next);
      if (industry === targetVal) setIndustry(next[0]);
    } else if (field === "billing" && billingOptions.length > 1) {
      const next = billingOptions.filter((x) => x !== targetVal);
      setBillingOptions(next);
      if (billingModel === targetVal) setBillingModel(next[0]);
    } else if (field === "timeline" && timelineOptions.length > 1) {
      const next = timelineOptions.filter((x) => x !== targetVal);
      setTimelineOptions(next);
      if (timeline === targetVal) setTimeline(next[0]);
    } else if (field === "currency" && currencyOptions.length > 1) {
      const next = currencyOptions.filter((x) => x !== targetVal);
      setCurrencyOptions(next);
      if (currency === targetVal) setCurrency(next[0]);
    } else if (field === "source" && sourceOptions.length > 1) {
      const next = sourceOptions.filter((x) => x !== targetVal);
      setSourceOptions(next);
      if (source === targetVal) setSource(next[0]);
    } else if (field === "stage" && stageOptions.length > 1) {
      const next = stageOptions.filter((x) => x !== targetVal);
      setStageOptions(next);
      if (stage === targetVal) setStage(next[0]);
    } else if (field === "priority" && priorityOptions.length > 1) {
      const next = priorityOptions.filter((x) => x !== targetVal);
      setPriorityOptions(next);
      if (priority === targetVal) setPriority(next[0]);
    } else if (field === "tag" && tagOptions.length > 1) {
      setTagOptions((p) => p.filter((x) => x !== targetVal));
      setTags((p) => p.filter((x) => x !== targetVal));
    }

    fetch(
      `/api/custom-options?field_key=${encodeURIComponent(field)}&value=${encodeURIComponent(targetVal)}`,
      { method: "DELETE" }
    ).catch(() => {});
  }

  function calculateServicesTotal(selected: string[], catalog: ServiceRecord[]) {
    let total = 0;
    for (const svc of catalog) {
      if (!selected.includes(svc.name)) continue;
      const selectedSubs = svc.sub_services.filter((sub) =>
        selected.includes(sub.name)
      );
      if (selectedSubs.length > 0) {
        total += selectedSubs.reduce((sum, sub) => sum + (Number(sub.default_price) || 0), 0);
      } else {
        total += Number(svc.base_price) || 0;
      }
    }
    return total;
  }

  function toggleServiceChip(srv: string) {
    setServicesMulti((prev) => {
      const next = prev.includes(srv) ? prev.filter((x) => x !== srv) : [...prev, srv];
      if (next.length > 0) setService(next.join(" + "));
      if (!manualPriceOverride && servicesCatalog.length > 0) {
        const total = calculateServicesTotal(next, servicesCatalog);
        setValue(String(total));
        setMrrValue(String(total));
      }
      return next;
    });
  }

  function handleSelectExistingClient(cid: string) {
    setSelectedClientId(cid);
    if (!cid) return;
    const c = existingClients.find((x) => x.id === cid);
    if (!c) return;
    setName(c.contactName || "");
    setJobTitle(c.contactRole || "");
    setCompany(c.name || "");
    setWebsite(c.website || "");
    setEmail(c.email || "");
    setPhone(c.phone || "");
    setCity(c.address || "");
    if (c.industry) {
      if (!industryOptions.includes(c.industry)) {
        setIndustryOptions((prev) => [...prev, c.industry]);
      }
      setIndustry(c.industry);
    }
    if (c.manager) setOwner(c.manager);
  }

  function openCreate() {
    setEditingId(null);
    resetForm();
    setModalOpen(true);
  }

  function openEdit(lead: Lead) {
    setEditingId(lead.id);
    setManualPriceOverride(true);
    setName(lead.name);
    setCompany(lead.company);
    setJobTitle(lead.jobTitle ?? "");
    setEmail(lead.email);
    setPhone(lead.phone);
    setWebsite(lead.website ?? "");
    setService(lead.service);
    setSource(lead.source);
    setStage(lead.stage);
    setPriority(lead.priority);
    setValue(String(lead.valueNum));
    setOwner(lead.owner ?? "Aarav Sharma");
    setFollowUp(lead.followUp ?? "");
    setTags(lead.tags ?? []);
    setNotes(lead.notes ?? "");
    setCountry(lead.country ?? "India");
    setCity(lead.city ?? "");
    setIndustry(lead.industry ?? "Real Estate & Infra");
    setCompanySize(lead.companySize ?? "11–50");
    setServicesMulti(lead.servicesMulti ?? [lead.service]);
    setBillingModel(lead.billingModel ?? "Hybrid (Setup + MRR)");
    setCurrency(lead.currency ?? "INR");
    setUtmCampaign(lead.utmCampaign ?? "");
    setLostReason(lead.lostReason ?? "Price / Budget Mismatch");
    setTimeline(lead.timeline ?? "Immediate (<15d)");
    setBudgetConfirmed(lead.budgetConfirmed ?? true);
    setDecisionMaker(lead.decisionMaker ?? true);
    setPreferredChannel((lead.preferredChannel as "WhatsApp" | "Phone" | "Email" | "Meet") ?? "WhatsApp");
    setAutoWelcomeMsg(lead.autoWelcomeMsg ?? true);
    setAutoFollowUp2d(lead.autoFollowUp2d ?? true);
    setAttachments(lead.attachments ?? []);
    setDetail(null);
    setModalOpen(true);
  }

  const duplicateMatch = useMemo(() => {
    if (editingId) return null;
    const e = email.trim().toLowerCase();
    const c = company.trim().toLowerCase();
    const p = phone.trim();
    if (!e && c.length < 3 && p.length < 5) return null;
    return (
      leads.find(
        (l) =>
          (e && l.email.toLowerCase() === e) ||
          (c.length >= 3 && l.company.toLowerCase() === c) ||
          (p.length >= 5 && l.phone.includes(p))
      ) ?? null
    );
  }, [email, company, phone, leads, editingId]);

  function toggleTag(t: string) {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  const liveScore = useMemo(() => {
    let s = priority === "Hot" ? 35 : priority === "Warm" ? 20 : 10;
    const v = parseFloat(value) || 0;
    if (v >= 2) s += 20;
    else if (v >= 1) s += 12;
    if (email.includes("@")) s += 10;
    if (phone.trim().length >= 8) s += 10;
    if (website.trim().length >= 5) s += 5;
    if (budgetConfirmed) s += 10;
    if (decisionMaker) s += 10;
    return Math.min(100, s);
  }, [priority, value, email, phone, website, budgetConfirmed, decisionMaker]);

  async function saveLead(keepOpen = false) {
    if (!name.trim() || !company.trim()) return;
    const rawAmt = billingModel === "Monthly Retainer" ? mrrValue : value;
    const numAmt = parseFloat(rawAmt.replace(/,/g, "")) || 0;
    const sym = currency === "INR" ? "₹" : currency === "USD" ? "$" : currency === "GBP" ? "£" : `${currency} `;
    const formattedVal = `${sym}${numAmt.toLocaleString("en-IN")}`;
    const v = numAmt >= 1000 ? numAmt / 100000 : numAmt;
    if (editingId) {
      const updatedLead: Lead = {
        id: editingId,
        name: name.trim(),
        company: company.trim(),
        jobTitle: jobTitle.trim(),
        email: email.trim() || (leads.find((l) => l.id === editingId)?.email ?? ""),
        phone: phone.trim() || (leads.find((l) => l.id === editingId)?.phone ?? ""),
        website: website.trim(),
        service,
        source,
        stage,
        priority,
        value: formattedVal,
        valueNum: v,
        owner,
        followUp,
        tags,
        notes: notes.trim(),
        score: liveScore,
        timeline,
        country,
        city: city.trim(),
        industry,
        companySize,
        servicesMulti,
        billingModel,
        currency,
        utmCampaign: utmCampaign.trim(),
        lostReason: stage === "Lost" ? lostReason : undefined,
        budgetConfirmed,
        decisionMaker,
        preferredChannel,
        autoWelcomeMsg,
        autoFollowUp2d,
        attachments,
      };
      setLeads((prev) => prev.map((l) => (l.id === editingId ? updatedLead : l)));
      setModalOpen(false);
      fetch(`/api/crm/leads/${encodeURIComponent(editingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedLead),
      }).catch(() => {});
      notify(`Lead ${editingId} updated & saved to database.`);
      return;
    }
    const maxNum = leads.reduce((mx, l) => {
      const m = /^LD-(\d+)$/.exec(l.id);
      return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
    }, 409);
    const assignedOwner =
      owner === "Auto-Assign (Round Robin)" ? "Aarav Sharma" : owner;
    const newLead: Lead = {
      id: `LD-${maxNum + 1}`,
      name: name.trim(),
      company: company.trim(),
      jobTitle: jobTitle.trim(),
      service,
      source,
      priority,
      stage,
      value: formattedVal,
      valueNum: v,
      email: email.trim() || `${name.trim().toLowerCase().replace(/\s+/g, ".")}@company.com`,
      phone: phone.trim() || "+91 98000 00000",
      website: website.trim(),
      owner: assignedOwner,
      followUp,
      tags,
      notes: notes.trim(),
      score: liveScore,
      timeline,
      country,
      city: city.trim(),
      industry,
      companySize,
      servicesMulti,
      billingModel,
      currency,
      utmCampaign: utmCampaign.trim(),
      lostReason: stage === "Lost" ? lostReason : undefined,
      budgetConfirmed,
      decisionMaker,
      preferredChannel,
      autoWelcomeMsg,
      autoFollowUp2d,
      attachments,
    };
    setLeads((prev) => [newLead, ...prev]);
    const res = await fetch("/api/crm/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newLead),
    }).catch(() => null);
    if (res && !res.ok) {
      notify(`Lead saved locally, DB sync failed.`);
    }
    if (keepOpen) {
      resetForm();
      notify(`Lead ${newLead.name} (${newLead.id}) saved to database · Ready for next!`);
    } else {
      setModalOpen(false);
      notify(`Lead ${newLead.name} (${newLead.id}) saved & assigned to ${assignedOwner}.`);
    }
  }

  function handleAddLead(e: React.FormEvent) {
    e.preventDefault();
    saveLead(false);
  }

  function deleteLead(id: string) {
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setDetail(null);
    fetch(`/api/crm/leads/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    notify(`Lead ${id} deleted.`);
  }

  function advanceStage(id: string) {
    const current = leads.find((l) => l.id === id);
    if (!current) return;
    const idx = STAGES.indexOf(current.stage);
    const nextStage = STAGES[Math.min(idx + 1, STAGES.length - 1)];
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, stage: nextStage } : l))
    );
    fetch(`/api/crm/leads/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: nextStage }),
    }).catch(() => {});
  }

  function moveToStage(id: string, nextStage: string) {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, stage: nextStage } : l)));
    fetch(`/api/crm/leads/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: nextStage }),
    }).catch(() => {});
  }

  async function convertToClient(l: Lead) {
    setLeads((prev) => prev.map((x) => (x.id === l.id ? { ...x, stage: "Won" } : x)));
    setDetail(null);
    fetch(`/api/crm/leads/${encodeURIComponent(l.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: "Won" }),
    }).catch(() => {});

    const alreadyClient = existingClients.some(
      (c) => c.name.trim().toLowerCase() === l.company.trim().toLowerCase()
    );
    if (alreadyClient) {
      notify(`${l.company} already exists in Clients · Lead marked Won.`);
      return;
    }

    const parsedDigits = parseInt(l.value.replace(/[^0-9]/g, ""), 10);
    const mrrNum =
      !Number.isNaN(parsedDigits) && parsedDigits > 0
        ? parsedDigits
        : Math.round((l.valueNum || 0.5) * 100000);

    const maxCl = existingClients.reduce((mx, c) => {
      const m = /^CL-(\d+)$/.exec(c.id);
      return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
    }, 100);

    const mainServiceNames = servicesCatalog.map((s) => s.name);
    const rawMulti = l.servicesMulti?.length ? l.servicesMulti : l.service ? [l.service] : [];
    const servicesList = rawMulti.filter((s) => mainServiceNames.length === 0 || mainServiceNames.includes(s));
    const subServicesList = rawMulti.filter((s) => mainServiceNames.length > 0 && !mainServiceNames.includes(s));

    const newClient: ClientRecord = {
      id: `CL-${maxCl + 1}`,
      name: l.company,
      industry: l.industry || "Other",
      website: l.website || "",
      gstin: "",
      companySize: l.companySize || "SME (15-100)",
      contactName: l.name,
      contactRole: l.jobTitle || "Primary Contact",
      email: l.email,
      phone: l.phone,
      altPhone: "",
      address: l.city || "",
      manager: l.owner || "Aarav Sharma",
      servicesList: servicesList.length ? servicesList : [l.service || "SEO"],
      subServicesList,
      services: l.service || "Retainer Services",
      mrrNum,
      billingCycle: l.billingModel?.includes("One-Time") ? "One-Time" : "Monthly",
      contractStart: new Date().toISOString().slice(0, 10),
      renewalDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      portal: "Active",
      margin: 45,
      projects: 1,
      completedProjects: 0,
      openInvoices: 0,
      credentials: 0,
      health: "Healthy",
      notes: l.notes || `Converted from CRM Lead ${l.id}.`,
    };

    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newClient),
      });
      const data = await res.json();
      if (res.ok && data.client) {
        setExistingClients((prev) => [data.client, ...prev]);
        notify(`${l.company} converted & saved to Clients!`);
      } else {
        notify(data.error ?? `Lead marked Won, but client save failed.`);
      }
    } catch {
      notify(`Lead marked Won, network error saving client.`);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {toast && (
        <div className="fixed right-5 bottom-5 z-[60] flex items-center gap-2 rounded-xl border border-brand-green/30 bg-surface px-4 py-2.5 text-xs font-semibold text-brand-teal shadow-xl dark:text-brand-green">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">Module 01 · CRM &amp; Sales</span>
          <h1 className="mt-1 text-2xl font-bold">Leads &amp; Sales Pipeline</h1>
          <p className="text-sm text-muted">Multi-channel capture · auto-assignment · drag through stages to close.</p>
        </div>
        {perm.create && (
        <button type="button" onClick={openCreate} className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95">
          <Plus className="h-4 w-4" />
          Add Manual Lead
        </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-surface-border bg-surface p-1">
          <button type="button" onClick={() => setView("board")} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${view === "board" ? "nova-gradient text-white shadow-xs" : "text-muted hover:text-foreground"}`}>
            <Columns3 className="h-3.5 w-3.5" /> Pipeline Board
          </button>
          <button type="button" onClick={() => setView("table")} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${view === "table" ? "nova-gradient text-white shadow-xs" : "text-muted hover:text-foreground"}`}>
            <Table2 className="h-3.5 w-3.5" /> Table
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-52">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter leads..." className="w-full rounded-lg border border-surface-border bg-background py-1.5 pr-3 pl-8 text-xs focus:border-brand-primary focus:outline-none" />
          </div>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as "All" | Priority)} className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs font-medium text-muted focus:border-brand-primary focus:outline-none">
            <option value="All">All Priority</option>
            <option value="Hot">Hot</option>
            <option value="Warm">Warm</option>
            <option value="Cold">Cold</option>
          </select>
        </div>
      </div>

      {/* Stage pills (table view) */}
      {view === "table" && (
        <div className="flex flex-wrap gap-2">
          {["All", ...STAGES].map((s) => (
            <button key={s} type="button" onClick={() => setStageFilter(s)} className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${stageFilter === s ? "nova-gradient text-white" : "border border-surface-border bg-surface text-muted hover:text-foreground"}`}>
              {s}
            </button>
          ))}
        </div>
      )}

      {/* BOARD VIEW */}
      {view === "board" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
          {STAGES.map((stage) => {
            const items = visible.filter((l) => l.stage === stage);
            const colValue = items.reduce((s, l) => s + l.valueNum, 0);
            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedId) {
                    moveToStage(draggedId, stage);
                    setDraggedId(null);
                  }
                }}
                className="rounded-xl border border-surface-border bg-surface/60 p-3"
              >
                <div className="mb-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">{stage}</span>
                    <span className="rounded-full bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted">{items.length}</span>
                  </div>
                  <p className="text-[10px] text-muted">₹{colValue.toFixed(2)}L</p>
                </div>
                <div className="space-y-2">
                  {items.map((l) => {
                    const PIcon = PRIORITY_ICON[l.priority];
                    return (
                      <div
                        key={l.id}
                        draggable
                        onDragStart={() => setDraggedId(l.id)}
                        className="group cursor-grab rounded-lg border border-surface-border bg-surface p-3 transition-colors hover:border-brand-primary/40 active:cursor-grabbing"
                      >
                        <button type="button" onClick={() => setDetail(l)} className="w-full text-left">
                          <p className="text-xs font-semibold text-foreground">{l.name}</p>
                          <p className="text-[10px] text-muted">{l.company}</p>
                          <p className="mt-1.5 text-[10px] text-muted">{l.service}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold ${priorityTone[l.priority]}`}>
                              <PIcon className="h-2.5 w-2.5" />
                              {l.priority}
                            </span>
                            <span className="text-[10px] font-bold tabular-nums">{l.value}</span>
                          </div>
                        </button>
                        {stage !== "Won" && (
                          <button type="button" onClick={() => advanceStage(l.id)} title="Advance to next stage" className="mt-2 flex w-full items-center justify-center gap-1 rounded-md border border-surface-border py-1 text-[10px] font-semibold text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:text-brand-primary">
                            Advance <ArrowRight className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {items.length === 0 && <p className="py-3 text-center text-[10px] text-muted/60">—</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TABLE VIEW */}
      {view === "table" && (
        <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
          <div className="flex items-center justify-between border-b border-surface-border px-5 py-3">
            <span className="text-xs font-semibold text-muted">{visible.length} leads shown</span>
          </div>
          {/* Mobile Native Card List */}
          <div className="divide-y divide-surface-border md:hidden">
            {visible.map((lead) => (
              <div key={lead.id} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{lead.name}</p>
                    <p className="text-xs text-muted">
                      {lead.company} · {lead.service}
                    </p>
                  </div>
                  <span className="text-sm font-bold tabular-nums text-foreground">
                    {lead.value}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${lead.priority === "Hot"
                          ? "bg-rose-500/10 text-rose-500"
                          : lead.priority === "Warm"
                            ? "bg-amber-500/10 text-amber-500"
                            : "bg-sky-500/10 text-sky-500"
                        }`}
                    >
                      {lead.priority}
                    </span>
                    <span className="rounded-md bg-brand-primary/10 px-2 py-0.5 text-[10px] font-medium text-brand-primary">
                      {lead.stage}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => notify(`Email composer opened for ${lead.name}`)}
                      className="rounded-lg border border-surface-border p-1.5 text-muted"
                    >
                      <Mail className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => notify(`WhatsApp template queued for ${lead.name}`)}
                      className="rounded-lg border border-surface-border p-1.5 text-muted"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border text-xs text-muted">
                  <th className="px-5 py-3 font-medium">Lead</th>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Priority</th>
                  <th className="px-4 py-3 font-medium">Stage</th>
                  <th className="px-4 py-3 font-medium">Est. Value</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {visible.map((lead) => {
                  const PIcon = PRIORITY_ICON[lead.priority];
                  return (
                    <tr key={lead.id} className="hover:bg-background/50">
                      <td className="px-5 py-3.5">
                        <button type="button" onClick={() => setDetail(lead)} className="text-left">
                          <div className="font-semibold text-foreground hover:text-brand-primary">{lead.name}</div>
                          <div className="text-xs text-muted">{lead.company} · {lead.id}</div>
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-xs">{lead.service}</td>
                      <td className="px-4 py-3.5 text-xs text-muted">{lead.source}</td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${priorityTone[lead.priority]}`}>
                          <PIcon className="h-3 w-3" />
                          {lead.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <select value={lead.stage} onChange={(e) => moveToStage(lead.id, e.target.value)} className="rounded-md border border-surface-border bg-brand-primary/5 px-2 py-0.5 text-xs font-medium text-brand-primary focus:border-brand-primary focus:outline-none">
                          {STAGES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3.5 font-semibold tabular-nums">{lead.value}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" onClick={() => notify(`Calling ${lead.name}…`)} title="Call" className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"><Phone className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => notify(`Email composer opened for ${lead.name}`)} title="Email" className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"><Mail className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => notify(`WhatsApp template queued for ${lead.name}`)} title="WhatsApp" className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-green"><MessageCircle className="h-3.5 w-3.5" /></button>
                          {perm.edit && <button type="button" onClick={() => openEdit(lead)} title="Edit" className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"><Pencil className="h-3.5 w-3.5" /></button>}
                          {perm.del && <button type="button" onClick={() => deleteLead(lead.id)} title="Delete" className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>}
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

      {/* ENTERPRISE ADD / EDIT LEAD DRAWER */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end bg-black/55 backdrop-blur-xs sm:items-stretch"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleAddLead}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[92vh] w-full flex-col rounded-t-3xl border-t border-surface-border bg-surface shadow-2xl sm:h-full sm:max-w-xl sm:rounded-none sm:border-t-0 sm:border-l"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-surface-border px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold tracking-wider text-brand-teal uppercase dark:text-brand-green">
                    CRM · Enterprise Lead Intake
                  </span>
                  <span className="rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-brand-teal dark:text-brand-green">
                    Lead Score: {liveScore}/100
                  </span>
                </div>
                <h2 className="mt-0.5 text-base font-bold">
                  {editingId ? `Edit Lead · ${editingId}` : "Create New Lead"}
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

            {/* Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {duplicateMatch && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-500">
                  Possible duplicate detected:{" "}
                  <span className="font-semibold">
                    {duplicateMatch.name} ({duplicateMatch.company} · {duplicateMatch.id})
                  </span>
                </div>
              )}

              {/* Section 1: Contact & Company */}
              <div className="space-y-3">
                <p className="text-[11px] font-bold tracking-wider text-muted uppercase">
                  1. Contact, Company &amp; Geography
                </p>
                {!editingId && existingClients.length > 0 && (
                  <div className="rounded-xl border border-brand-primary/30 bg-brand-primary/5 p-3">
                    <label className="mb-1 block text-[11px] font-semibold text-brand-primary">
                      Select Existing Client (Optional — Auto-fills details)
                    </label>
                    <select
                      value={selectedClientId}
                      onChange={(e) => handleSelectExistingClient(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option value="">— New Prospect (Manual Entry) —</option>
                      {existingClients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.contactName || c.industry})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Contact Name *
                    </label>
                    <input
                      autoFocus
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Rohan Mehta"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Job Title / Role
                    </label>
                    <input
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="e.g. Marketing Director"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Company Name *
                    </label>
                    <input
                      required
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="e.g. Apex Infra Pvt Ltd"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Website URL
                    </label>
                    <input
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://company.com"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Work Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rohan@apexinfra.in"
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
                      placeholder="+91 98100 11223"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        Country
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingField(addingField === "country" ? null : "country");
                          setCustomOptionVal("");
                        }}
                        className="text-[10px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingField === "country" ? "Cancel" : "+ Add"}
                      </button>
                    </div>
                    {addingField === "country" ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={customOptionVal}
                          onChange={(e) => setCustomOptionVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomOption("country");
                            }
                          }}
                          placeholder="e.g. Singapore"
                          className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomOption("country")}
                          className="nova-gradient rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <OptionSelect
                        value={country}
                        options={countryOptions}
                        onChange={setCountry}
                        onRemove={(val) => removeCustomOption("country", val)}
                      />
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      City (Local SEO Target)
                    </label>
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Mumbai / Delhi / Dubai"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        Industry Vertical
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingField(addingField === "industry" ? null : "industry");
                          setCustomOptionVal("");
                        }}
                        className="text-[10px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingField === "industry" ? "Cancel" : "+ Add"}
                      </button>
                    </div>
                    {addingField === "industry" ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={customOptionVal}
                          onChange={(e) => setCustomOptionVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomOption("industry");
                            }
                          }}
                          placeholder="e.g. EdTech / Hospitality"
                          className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomOption("industry")}
                          className="nova-gradient rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <OptionSelect
                        value={industry}
                        options={industryOptions}
                        onChange={setIndustry}
                        onRemove={(val) => removeCustomOption("industry", val)}
                      />
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Company Size
                    </label>
                    <select
                      value={companySize}
                      onChange={(e) => setCompanySize(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option>1–10 Employees</option>
                      <option>11–50</option>
                      <option>51–200</option>
                      <option>200+ Enterprise</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Service Selection & Pricing */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-bold tracking-wider text-muted uppercase">
                  2. Service Selection &amp; Pricing
                </p>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted">
                      Services Interested (Multi-Select)
                    </label>
                    <Link
                      href="/admin/services"
                      className="text-[10px] font-semibold text-brand-teal hover:underline dark:text-brand-green"
                    >
                      Manage in Admin →
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {serviceOptions.map((srv) => (
                      <button
                        key={srv}
                        type="button"
                        onClick={() => toggleServiceChip(srv)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${servicesMulti.includes(srv)
                            ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                            : "border border-surface-border bg-background text-muted hover:text-foreground"
                          }`}
                      >
                        {srv}
                      </button>
                    ))}
                  </div>

                  {/* Sub-Services from Admin Catalog for selected Main Services */}
                  {servicesCatalog
                    .filter(
                      (svc) =>
                        svc.is_active &&
                        servicesMulti.includes(svc.name) &&
                        svc.sub_services.some((sub) => sub.is_active)
                    )
                    .map((svc) => (
                      <div
                        key={svc.id}
                        className="mt-2.5 rounded-xl border border-surface-border bg-background/60 p-2.5"
                      >
                        <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-muted uppercase">
                          {svc.name} · Sub-Services
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {svc.sub_services
                            .filter((sub) => sub.is_active)
                            .map((sub) => (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => toggleServiceChip(sub.name)}
                                className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${servicesMulti.includes(sub.name)
                                    ? "bg-brand-primary/15 text-brand-primary ring-1 ring-brand-primary/40"
                                    : "border border-surface-border bg-surface text-muted hover:text-foreground"
                                  }`}
                              >
                                {sub.name}
                              </button>
                            ))}
                        </div>
                      </div>
                    ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        Billing Model
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingField(addingField === "billing" ? null : "billing");
                          setCustomOptionVal("");
                        }}
                        className="text-[10px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingField === "billing" ? "Cancel" : "+ Add"}
                      </button>
                    </div>
                    {addingField === "billing" ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={customOptionVal}
                          onChange={(e) => setCustomOptionVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomOption("billing");
                            }
                          }}
                          placeholder="e.g. Quarterly Milestone"
                          className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomOption("billing")}
                          className="nova-gradient rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <OptionSelect
                        value={billingModel}
                        options={billingOptions}
                        onChange={setBillingModel}
                        onRemove={(val) => removeCustomOption("billing", val)}
                      />
                    )}
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        Currency
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingField(addingField === "currency" ? null : "currency");
                          setCustomOptionVal("");
                        }}
                        className="text-[10px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingField === "currency" ? "Cancel" : "+ Add"}
                      </button>
                    </div>
                    {addingField === "currency" ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={customOptionVal}
                          onChange={(e) => setCustomOptionVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomOption("currency");
                            }
                          }}
                          placeholder="e.g. SGD / CAD"
                          className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomOption("currency")}
                          className="nova-gradient rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <OptionSelect
                        value={currency}
                        options={currencyOptions}
                        onChange={setCurrency}
                        onRemove={(val) => removeCustomOption("currency", val)}
                      />
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        Lead Source
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingField(addingField === "source" ? null : "source");
                          setCustomOptionVal("");
                        }}
                        className="text-[10px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingField === "source" ? "Cancel" : "+ Add"}
                      </button>
                    </div>
                    {addingField === "source" ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={customOptionVal}
                          onChange={(e) => setCustomOptionVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomOption("source");
                            }
                          }}
                          placeholder="e.g. Partner Channel"
                          className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomOption("source")}
                          className="nova-gradient rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <OptionSelect
                        value={source}
                        options={sourceOptions}
                        onChange={setSource}
                        onRemove={(val) => removeCustomOption("source", val)}
                      />
                    )}
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        Timeline
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingField(addingField === "timeline" ? null : "timeline");
                          setCustomOptionVal("");
                        }}
                        className="text-[10px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingField === "timeline" ? "Cancel" : "+ Add"}
                      </button>
                    </div>
                    {addingField === "timeline" ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={customOptionVal}
                          onChange={(e) => setCustomOptionVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomOption("timeline");
                            }
                          }}
                          placeholder="e.g. Q2 2027"
                          className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomOption("timeline")}
                          className="nova-gradient rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <OptionSelect
                        value={timeline}
                        options={timelineOptions}
                        onChange={setTimeline}
                        onRemove={(val) => removeCustomOption("timeline", val)}
                      />
                    )}
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        Pipeline Stage
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingField(addingField === "stage" ? null : "stage");
                          setCustomOptionVal("");
                        }}
                        className="text-[10px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingField === "stage" ? "Cancel" : "+ Add"}
                      </button>
                    </div>
                    {addingField === "stage" ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={customOptionVal}
                          onChange={(e) => setCustomOptionVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomOption("stage");
                            }
                          }}
                          placeholder="e.g. Demo Scheduled"
                          className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomOption("stage")}
                          className="nova-gradient rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <OptionSelect
                        value={stage}
                        options={stageOptions}
                        onChange={setStage}
                        onRemove={(val) => removeCustomOption("stage", val)}
                      />
                    )}
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">
                        {billingModel === "Monthly Retainer"
                          ? "Monthly Retainer (MRR)"
                          : "Estimated Deal Value"}
                      </label>
                      {manualPriceOverride && servicesCatalog.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const total = calculateServicesTotal(servicesMulti, servicesCatalog);
                            setManualPriceOverride(false);
                            setValue(String(total));
                            setMrrValue(String(total));
                          }}
                          className="text-[10px] font-semibold text-brand-primary hover:underline"
                        >
                          Auto (₹{calculateServicesTotal(servicesMulti, servicesCatalog).toLocaleString("en-IN")})
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted">
                        {currency === "INR" ? "₹" : currency === "USD" ? "$" : currency === "GBP" ? "£" : `${currency} `}
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={billingModel === "Monthly Retainer" ? mrrValue : value}
                        onChange={(e) => {
                          setManualPriceOverride(true);
                          if (billingModel === "Monthly Retainer") {
                            setMrrValue(e.target.value);
                          } else {
                            setValue(e.target.value);
                          }
                        }}
                        placeholder="70000"
                        className="w-full rounded-xl border border-surface-border bg-background py-2 pr-3 pl-11 text-sm focus:border-brand-primary focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {stage === "Lost" && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                    <label className="mb-1 block text-xs font-semibold text-rose-500">
                      Lost Lead Reason (Required for Lost Analysis)
                    </label>
                    <select
                      value={lostReason}
                      onChange={(e) => setLostReason(e.target.value)}
                      className="w-full rounded-xl border border-rose-500/30 bg-background px-3 py-2 text-xs focus:outline-none"
                    >
                      <option>Price / Budget Mismatch</option>
                      <option>Chose Competitor</option>
                      <option>Project Delayed / On Hold</option>
                      <option>No Response after Follow-ups</option>
                      <option>Out of Scope</option>
                    </select>
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted">
                      Lead Temperature / Priority
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingField(addingField === "priority" ? null : "priority");
                        setCustomOptionVal("");
                      }}
                      className="text-[10px] font-semibold text-brand-primary hover:underline"
                    >
                      {addingField === "priority" ? "Cancel" : "+ Add Priority"}
                    </button>
                  </div>
                  {addingField === "priority" && (
                    <div className="mb-2 flex gap-1.5">
                      <input
                        autoFocus
                        value={customOptionVal}
                        onChange={(e) => setCustomOptionVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomOption("priority");
                          }
                        }}
                        placeholder="e.g. Super Hot / VIP"
                        className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-3 py-1.5 text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomOption("priority")}
                        className="nova-gradient rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Add
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    {priorityOptions.map((p) => {
                      const PIcon = PRIORITY_ICON[p] ?? Flame;
                      const active = priority === p;
                      const tone = priorityTone[p] ?? "bg-brand-primary/10 text-brand-primary";
                      return (
                        <div
                          key={p}
                          className={`relative flex items-center justify-center rounded-xl border text-xs font-semibold transition-colors ${active
                              ? `${tone} border-current`
                              : "border-surface-border bg-background text-muted hover:text-foreground"
                            }`}
                        >
                          <button
                            type="button"
                            onClick={() => setPriority(p)}
                            className="flex flex-1 items-center justify-center gap-1.5 py-2"
                          >
                            <PIcon className="h-3.5 w-3.5" />
                            {p}
                          </button>
                          {priorityOptions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeCustomOption("priority", p)}
                              title={`Remove "${p}"`}
                              className="mr-1.5 rounded p-0.5 text-[10px] opacity-60 hover:bg-rose-500/15 hover:text-rose-400 hover:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Section 3: Assignment & Follow-up Details */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-bold tracking-wider text-muted uppercase">
                  3. Assignment &amp; Follow-up Details
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Assign Sales Owner
                    </label>
                    <select
                      value={owner}
                      onChange={(e) => setOwner(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option>Auto-Assign (Round Robin)</option>
                      <option>Aarav Sharma</option>
                      <option>Neha Kapoor</option>
                      <option>Vikram Patel</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Next Follow-Up Date
                    </label>
                    <input
                      type="date"
                      value={followUp}
                      onChange={(e) => setFollowUp(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted">Tags</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingField(addingField === "tag" ? null : "tag");
                        setCustomOptionVal("");
                      }}
                      className="text-[10px] font-semibold text-brand-primary hover:underline"
                    >
                      {addingField === "tag" ? "Cancel" : "+ Add Tag"}
                    </button>
                  </div>
                  {addingField === "tag" && (
                    <div className="mb-2 flex gap-1.5">
                      <input
                        autoFocus
                        value={customOptionVal}
                        onChange={(e) => setCustomOptionVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomOption("tag");
                          }
                        }}
                        placeholder="e.g. Referral VIP / Q1"
                        className="min-w-0 flex-1 rounded-xl border border-brand-primary bg-background px-3 py-1.5 text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomOption("tag")}
                        className="nova-gradient rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Add
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {tagOptions.map((t) => (
                      <div
                        key={t}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${tags.includes(t)
                            ? "bg-brand-primary/15 text-brand-primary"
                            : "border border-surface-border bg-background text-muted hover:text-foreground"
                          }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleTag(t)}
                          className="text-left"
                        >
                          {t}
                        </button>
                        {tagOptions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeCustomOption("tag", t)}
                            title={`Remove "${t}"`}
                            className="rounded-full p-0.5 opacity-60 hover:bg-rose-500/15 hover:text-rose-400 hover:opacity-100"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Preferred Channel &amp; Automation Rules
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(["WhatsApp", "Phone", "Email", "Meet"] as const).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setPreferredChannel(ch)}
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold ${preferredChannel === ch
                            ? "border-brand-primary bg-brand-primary/12 text-brand-primary"
                            : "border-surface-border bg-background text-muted"
                          }`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-3 text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-muted">
                      <input
                        type="checkbox"
                        checked={autoWelcomeMsg}
                        onChange={(e) => setAutoWelcomeMsg(e.target.checked)}
                        className="accent-brand-green"
                      />
                      Send Welcome Email / WhatsApp
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-muted">
                      <input
                        type="checkbox"
                        checked={autoFollowUp2d}
                        onChange={(e) => setAutoFollowUp2d(e.target.checked)}
                        className="accent-brand-green"
                      />
                      Auto 2-Day Follow-Up Task
                    </label>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Internal Notes / Requirement Summary
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Key pain points, budget expectations, competitors..."
                    className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted">
                      Supporting Documents (Multiple Files Allowed)
                    </label>
                    {attachments.length > 0 && (
                      <span className="rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-semibold text-brand-teal dark:text-brand-green">
                        {attachments.length} {attachments.length === 1 ? "file" : "files"} attached
                      </span>
                    )}
                  </div>
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileSelect(e.dataTransfer.files);
                    }}
                    className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-surface-border bg-background/60 px-4 py-4 text-center transition-colors hover:border-brand-primary"
                  >
                    <Upload className="h-5 w-5 text-brand-primary" />
                    <span className="text-xs font-medium text-foreground">
                      {attachments.length > 0
                        ? "+ Add more documents (drag & drop or browse)"
                        : "Click to upload multiple documents or drag & drop"}
                    </span>
                    <span className="text-[10px] text-muted">
                      Select multiple PDF, DOCX, XLSX, PNG, JPG files at once or batch-by-batch
                    </span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                      onChange={(e) => {
                        handleFileSelect(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>

                  {attachments.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {attachments.map((file, idx) => (
                        <div
                          key={`${file.name}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-background px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-foreground">
                              {file.name}
                            </p>
                            <p className="text-[10px] text-muted">{file.size}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={file.category}
                              onChange={(e) =>
                                setAttachments((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, category: e.target.value } : item
                                  )
                                )
                              }
                              className="rounded-lg border border-surface-border bg-surface px-2 py-1 text-[10px] font-medium text-muted focus:outline-none"
                            >
                              <option>RFP / Brief</option>
                              <option>Company Profile</option>
                              <option>Pricing / Scope</option>
                              <option>Screenshot</option>
                              <option>NDA / Contract</option>
                              <option>Other</option>
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setAttachments((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="rounded p-1 text-muted hover:text-rose-500"
                              title="Remove file"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-surface-border px-6 py-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted hover:text-foreground"
              >
                Cancel
              </button>
              {!editingId && (
                <button
                  type="button"
                  onClick={() => saveLead(true)}
                  className="rounded-xl border border-brand-primary/40 bg-brand-primary/10 px-4 py-2 text-xs font-semibold text-brand-primary hover:bg-brand-primary/15"
                >
                  Save &amp; Add Another
                </button>
              )}
              <button
                type="submit"
                className="nova-gradient rounded-xl px-5 py-2 text-xs font-semibold text-white shadow-xs"
              >
                {editingId ? "Save Changes" : "Save Lead"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LEAD DETAIL DRAWER */}
      {detail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs" onClick={() => setDetail(null)}>
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-surface-border bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold">{detail.name}</h2>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityTone[detail.priority] ?? "bg-brand-primary/10 text-brand-primary"}`}>
                    {detail.priority}
                  </span>
                  <span className="rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-brand-teal dark:text-brand-green">
                    Score: {detail.score ?? 75}/100
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  {detail.jobTitle ? `${detail.jobTitle} · ` : ""}
                  {detail.company} · {detail.id}
                </p>
              </div>
              <button type="button" onClick={() => setDetail(null)} className="rounded-lg p-1 text-muted hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>

            {/* Key Deal Metrics */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-surface-border bg-background/60 p-3">
                <p className="text-[10px] text-muted">Est. Value &amp; Billing</p>
                <p className="text-sm font-bold tabular-nums">
                  {detail.value}{" "}
                  <span className="text-[11px] font-medium text-muted">
                    ({detail.currency ?? "INR"})
                  </span>
                </p>
                <p className="mt-0.5 text-[10px] text-muted">
                  {detail.billingModel ?? "Hybrid (Setup + MRR)"}
                </p>
              </div>
              <div className="rounded-xl border border-surface-border bg-background/60 p-3">
                <p className="text-[10px] text-muted">Stage &amp; Owner</p>
                <p className="text-sm font-bold text-brand-primary">{detail.stage}</p>
                <p className="mt-0.5 text-[10px] text-muted">
                  Owner: {detail.owner ?? "Aarav Sharma"}
                </p>
              </div>
            </div>

            {detail.stage === "Lost" && detail.lostReason && (
              <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-500">
                Lost Reason: <span className="font-semibold">{detail.lostReason}</span>
              </div>
            )}

            {/* Contact, Company & Geography */}
            <div className="mt-4 space-y-2 rounded-xl border border-surface-border bg-background/60 p-4 text-xs">
              <p className="text-[10px] font-bold tracking-wider text-muted uppercase">
                Contact, Company &amp; Geography
              </p>
              <div className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-muted" /> {detail.email}</div>
              <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-muted" /> {detail.phone}</div>
              <div className="text-[11px] text-muted">
                Website: <strong className="text-brand-primary">{detail.website || "—"}</strong>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-muted">
                <span>Country: <strong className="text-foreground">{detail.country ?? "India"}</strong></span>
                <span>City: <strong className="text-foreground">{detail.city || "—"}</strong></span>
                <span>Industry: <strong className="text-foreground">{detail.industry || "—"}</strong></span>
                <span>Size: <strong className="text-foreground">{detail.companySize || "—"}</strong></span>
              </div>
            </div>

            {/* Services, Attribution & BANT */}
            <div className="mt-3 space-y-2.5 rounded-xl border border-surface-border bg-background/60 p-4 text-xs">
              <p className="text-[10px] font-bold tracking-wider text-muted uppercase">
                Services, Attribution &amp; BANT
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(detail.servicesMulti && detail.servicesMulti.length > 0
                  ? detail.servicesMulti
                  : [detail.service]
                ).map((srv) => (
                  <span
                    key={srv}
                    className="rounded-md bg-brand-green/15 px-2 py-0.5 text-[11px] font-medium text-brand-teal dark:text-brand-green"
                  >
                    {srv}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-muted">
                <span>Source: <strong className="text-foreground">{detail.source}</strong></span>
                <span>UTM: <strong className="text-foreground">{detail.utmCampaign || "—"}</strong></span>
                <span>Timeline: <strong className="text-foreground">{detail.timeline ?? "Immediate (<15d)"}</strong></span>
                <span>Follow-Up: <strong className="text-foreground">{detail.followUp || "Not scheduled"}</strong></span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px]">
                <span className="rounded-full border border-surface-border px-2 py-0.5 font-medium">
                  Budget: {detail.budgetConfirmed === false ? "Exploring" : "Confirmed"}
                </span>
                <span className="rounded-full border border-surface-border px-2 py-0.5 font-medium">
                  {detail.decisionMaker === false ? "Influencer" : "Decision Maker"}
                </span>
                <span className="rounded-full border border-surface-border px-2 py-0.5 font-medium">
                  Preferred: {detail.preferredChannel ?? "WhatsApp"}
                </span>
                <span className="rounded-full border border-surface-border px-2 py-0.5 font-medium">
                  Welcome Msg: {detail.autoWelcomeMsg === false ? "Off" : "Auto"}
                </span>
                <span className="rounded-full border border-surface-border px-2 py-0.5 font-medium">
                  2d Follow-Up: {detail.autoFollowUp2d === false ? "Off" : "Auto"}
                </span>
              </div>
            </div>

            {/* Tags & Notes */}
            <div className="mt-3 space-y-2 rounded-xl border border-surface-border bg-background/60 p-4 text-xs">
              <p className="text-[10px] font-bold tracking-wider text-muted uppercase">
                Tags &amp; Internal Notes
              </p>
              <div className="flex flex-wrap gap-1.5">
                {detail.tags && detail.tags.length > 0 ? (
                  detail.tags.map((t) => (
                    <span key={t} className="rounded-full bg-brand-primary/15 px-2.5 py-0.5 text-[10px] font-semibold text-brand-primary">
                      {t}
                    </span>
                  ))
                ) : (
                  <span className="text-muted">No tags</span>
                )}
              </div>
              <p className="text-muted">{detail.notes || "No internal notes added."}</p>
            </div>

            {/* Supporting Documents */}
            <div className="mt-3 space-y-1.5 rounded-xl border border-surface-border bg-background/60 p-4 text-xs">
              <p className="text-[10px] font-bold tracking-wider text-muted uppercase">
                Supporting Documents ({detail.attachments?.length ?? 0})
              </p>
              {detail.attachments && detail.attachments.length > 0 ? (
                detail.attachments.map((f, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg bg-surface px-3 py-1.5">
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="ml-2 shrink-0 text-[10px] text-muted">
                      {f.category} · {f.size}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-muted">No documents attached.</p>
              )}
            </div>

            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold">Activity Timeline</p>
              <ol className="relative space-y-3 border-l border-surface-border pl-4 text-xs">
                {[
                  { t: "Lead captured from " + detail.source, w: "2d ago" },
                  { t: "Auto-assigned to Sales Executive", w: "2d ago" },
                  { t: "Intro email + WhatsApp sent", w: "1d ago" },
                  { t: `Moved to ${detail.stage}`, w: "4h ago" },
                ].map((a, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[18px] top-1 h-2 w-2 rounded-full border-2 border-surface bg-brand-primary" />
                    <p className="text-foreground">{a.t}</p>
                    <p className="text-[10px] text-muted/70">{a.w}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <button type="button" onClick={() => notify(`Calling ${detail.name}…`)} className="flex flex-col items-center gap-1 rounded-xl border border-surface-border py-2.5 text-[11px] font-semibold text-muted hover:border-brand-primary hover:text-brand-primary"><Phone className="h-4 w-4" /> Call</button>
              <button type="button" onClick={() => notify(`Email composer opened for ${detail.name}`)} className="flex flex-col items-center gap-1 rounded-xl border border-surface-border py-2.5 text-[11px] font-semibold text-muted hover:border-brand-primary hover:text-brand-primary"><Mail className="h-4 w-4" /> Email</button>
              <button type="button" onClick={() => notify(`WhatsApp queued for ${detail.name}`)} className="flex flex-col items-center gap-1 rounded-xl border border-surface-border py-2.5 text-[11px] font-semibold text-muted hover:border-brand-green hover:text-brand-green"><MessageCircle className="h-4 w-4" /> WhatsApp</button>
            </div>

            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => { advanceStage(detail.id); setDetail(null); notify(`${detail.name} advanced to next stage.`); }} className="flex-1 rounded-xl border border-surface-border px-4 py-2.5 text-xs font-semibold hover:border-brand-primary">
                Advance Stage
              </button>
              <button type="button" onClick={() => convertToClient(detail)} className="nova-gradient inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white">
                <UserPlus className="h-3.5 w-3.5" /> Convert to Client
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              {perm.edit && <button type="button" onClick={() => openEdit(detail)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted hover:border-brand-primary hover:text-brand-primary"><Pencil className="h-3.5 w-3.5" /> Edit</button>}
              {perm.del && <button type="button" onClick={() => deleteLead(detail.id)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-rose-500 hover:border-rose-400"><Trash2 className="h-3.5 w-3.5" /> Delete</button>}
            </div>
          </div>
        </div>
      )}

      {/* Source footer stat */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface p-5">
        <div className="flex items-center gap-3">
          <Users className="h-5 w-5 text-brand-primary" />
          <div>
            <p className="text-sm font-semibold">{leads.length} total leads · {stats.won} won this month</p>
            <p className="text-xs text-muted">Auto-assignment, duplicate detection &amp; follow-up engine active.</p>
          </div>
        </div>
        <span className="rounded-lg bg-brand-green/10 px-3 py-1.5 text-xs font-semibold text-brand-teal dark:text-brand-green">Win rate {stats.conv}%</span>
      </div>
    </div>
  );
}
