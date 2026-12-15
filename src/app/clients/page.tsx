"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  KeyRound,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  User,
  Users,
  X,
} from "lucide-react";
import { MiniSparkline } from "@/components/charts/MiniCharts";
import { OptionSelect } from "@/components/ui/OptionSelect";
import { downloadPdf } from "@/lib/pdf";
import { usePermissions } from "@/lib/permissions";
import type { ServiceRecord } from "@/lib/services";
import type { LeadRecord } from "@/lib/crm-leads";
import type { ProjectRecord } from "@/lib/projects";
import {
  PORTAL_MODULES,
  PORTAL_PRESETS,
  ALL_PORTAL_CAPS,
  DEFAULT_PORTAL_PERMISSIONS,
  normalizePortalPerms,
  type ClientStaffContact,
} from "@/lib/clients";

type ClientHealth = "Healthy" | "Watch" | "At Risk";
type PortalStatus = "Active" | "Invited" | "Disabled";
type BillingCycle = "Monthly" | "Quarterly" | "Annual" | "One-Time";

type Client = {
  id: string;
  name: string;
  industry: string;
  website: string;
  gstin: string;
  companySize: string;
  contactName: string;
  contactRole: string;
  email: string;
  phone: string;
  altPhone: string;
  address: string;
  manager: string;
  servicesList: string[];
  subServicesList?: string[];
  services: string;
  mrrNum: number;
  billingCycle: BillingCycle;
  contractStart: string;
  renewalDate: string;
  portal: PortalStatus;
  margin: number;
  projects: number;
  completedProjects?: number;
  openInvoices: number;
  credentials: number;
  health: ClientHealth;
  notes: string;
  staffContacts?: ClientStaffContact[];
  portalPermissions?: string[];
};

const PORTAL_MODULE_ICONS: Record<string, typeof ShieldCheck> = {
  projects: FolderKanban,
  invoices: Receipt,
  files: FileText,
  seo: TrendingUp,
  ads: Globe,
  credentials: KeyRound,
  support: Mail,
};

const SERVICE_OPTIONS = [
  "SEO",
  "Google Ads",
  "Meta Ads",
  "Website Dev",
  "Branding",
  "Social Media",
  "Hosting & M365",
  "Content & Email",
  "LinkedIn Ads",
];

const INDUSTRIES = [
  "Real Estate & Infra",
  "Healthcare & Clinics",
  "E-Commerce & Retail",
  "Finance & Advisory",
  "Interior & Architecture",
  "SaaS & Technology",
  "Education & EdTech",
  "Hospitality & Travel",
  "Manufacturing & B2B",
  "Other",
];

const MANAGERS = [
  "Aarav Sharma",
  "Neha Kapoor",
  "Vikram Patel",
  "Sana Qureshi",
  "Ishita Rao",
];

const COMPANY_SIZES = ["Startup (1-15)", "SME (15-100)", "Mid-Market (100-500)", "Enterprise (500+)"];

const INITIAL: Client[] = [
  {
    id: "CL-101",
    name: "Apex Infra Pvt Ltd",
    industry: "Real Estate & Infra",
    website: "https://apexinfra.in",
    gstin: "27AAACA8421M1Z5",
    companySize: "Mid-Market (100-500)",
    contactName: "Rohan Mehta",
    contactRole: "Managing Director",
    email: "rohan@apexinfra.in",
    phone: "+91 98100 11223",
    altPhone: "+91 22 4001 8899",
    address: "Bandra Kurla Complex, Mumbai, Maharashtra",
    manager: "Aarav Sharma",
    servicesList: ["Website Dev", "SEO", "Hosting & M365"],
    services: "Website Dev, SEO, Hosting & M365",
    mrrNum: 65000,
    billingCycle: "Monthly",
    contractStart: "2026-01-10",
    renewalDate: "2027-01-09",
    portal: "Active",
    margin: 44,
    projects: 2,
    openInvoices: 1,
    credentials: 6,
    health: "Healthy",
    notes: "Priority enterprise real estate account. Monthly board reporting on 5th.",
  },
  {
    id: "CL-102",
    name: "Verve Healthcare",
    industry: "Healthcare & Clinics",
    website: "https://vervehealthcare.co.in",
    gstin: "07AABCV3910K1Z2",
    companySize: "SME (15-100)",
    contactName: "Dr. Ananya Verma",
    contactRole: "Co-Founder",
    email: "ananya@vervehealthcare.co.in",
    phone: "+91 98111 44556",
    altPhone: "",
    address: "Hauz Khas, New Delhi",
    manager: "Neha Kapoor",
    servicesList: ["SEO", "Google Ads", "Hosting & M365"],
    services: "SEO, Google Ads, Hosting & M365",
    mrrNum: 82000,
    billingCycle: "Monthly",
    contractStart: "2026-03-01",
    renewalDate: "2027-02-28",
    portal: "Active",
    margin: 51,
    projects: 1,
    openInvoices: 2,
    credentials: 4,
    health: "Healthy",
    notes: "Multi-city clinic lead gen campaigns across Delhi NCR & Gurugram.",
  },
  {
    id: "CL-103",
    name: "Kroma Apparel",
    industry: "E-Commerce & Retail",
    website: "https://kromaapparel.com",
    gstin: "24AAACK7721R1Z9",
    companySize: "SME (15-100)",
    contactName: "Kabir Desai",
    contactRole: "Head of Growth",
    email: "kabir@kromaapparel.com",
    phone: "+91 98250 77881",
    altPhone: "",
    address: "CG Road, Ahmedabad, Gujarat",
    manager: "Vikram Patel",
    servicesList: ["Meta Ads", "Content & Email"],
    services: "Meta Ads, Content & Email",
    mrrNum: 110000,
    billingCycle: "Monthly",
    contractStart: "2025-11-15",
    renewalDate: "2026-11-14",
    portal: "Active",
    margin: 39,
    projects: 2,
    openInvoices: 0,
    credentials: 5,
    health: "Watch",
    notes: "ROAS dipped slightly in Q3; creative refresh scheduled this week.",
  },
  {
    id: "CL-104",
    name: "FinEdge Advisory",
    industry: "Finance & Advisory",
    website: "https://finedgeadvisory.in",
    gstin: "29AAACF1902L1Z4",
    companySize: "Startup (1-15)",
    contactName: "Siddharth Rao",
    contactRole: "Principal Partner",
    email: "siddharth@finedgeadvisory.in",
    phone: "+91 98450 22334",
    altPhone: "",
    address: "Indiranagar, Bengaluru, Karnataka",
    manager: "Aarav Sharma",
    servicesList: ["LinkedIn Ads", "SEO"],
    services: "LinkedIn Ads, SEO",
    mrrNum: 55000,
    billingCycle: "Quarterly",
    contractStart: "2026-06-01",
    renewalDate: "2026-12-01",
    portal: "Invited",
    margin: 48,
    projects: 1,
    openInvoices: 1,
    credentials: 3,
    health: "At Risk",
    notes: "Portal invite pending acceptance; follow up on renewal terms.",
  },
  {
    id: "CL-105",
    name: "Bloom Interiors",
    industry: "Interior & Architecture",
    website: "https://bloominteriors.in",
    gstin: "27AAACB6540P1Z8",
    companySize: "Startup (1-15)",
    contactName: "Meera Nair",
    contactRole: "Creative Director",
    email: "meera@bloominteriors.in",
    phone: "+91 98201 66778",
    altPhone: "",
    address: "Koregaon Park, Pune, Maharashtra",
    manager: "Sana Qureshi",
    servicesList: ["Branding", "Website Dev", "SEO"],
    services: "Branding, Website Dev, SEO",
    mrrNum: 48000,
    billingCycle: "Monthly",
    contractStart: "2026-04-12",
    renewalDate: "2027-04-11",
    portal: "Active",
    margin: 46,
    projects: 1,
    openInvoices: 1,
    credentials: 2,
    health: "Healthy",
    notes: "Portfolio showcase website launched; ongoing local SEO & Pinterest.",
  },
];

const healthTone: Record<ClientHealth, string> = {
  Healthy: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
  Watch: "bg-amber-500/10 text-amber-500",
  "At Risk": "bg-rose-500/10 text-rose-500",
};

const portalTone: Record<PortalStatus, string> = {
  Active: "bg-brand-green/15 text-brand-teal dark:text-brand-green",
  Invited: "bg-amber-500/10 text-amber-500",
  Disabled: "bg-muted/20 text-muted",
};

export default function ClientsPage() {
  const router = useRouter();
  const { can, user: authUser } = usePermissions();
  const perm = {
    create: can("Client Portal & Profiles", "create"),
    edit: can("Client Portal & Profiles", "edit"),
    del: can("Client Portal & Profiles", "del"),
  };
  const [clients, setClients] = useState<Client[]>([]);
  const [crmLeads, setCrmLeads] = useState<LeadRecord[]>([]);
  const [dbProjects, setDbProjects] = useState<ProjectRecord[]>([]);
  const [view, setView] = useState<"card" | "list">("card");
  const [search, setSearch] = useState("");
  const [managerFilter, setManagerFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Client | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Form states
  const [industries, setIndustries] = useState<string[]>(INDUSTRIES);
  const [addingIndustry, setAddingIndustry] = useState(false);
  const [newIndustry, setNewIndustry] = useState("");
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [website, setWebsite] = useState("");
  const [gstin, setGstin] = useState("");
  const [companySize, setCompanySize] = useState(COMPANY_SIZES[1]);

  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [altPhone, setAltPhone] = useState("");
  const [address, setAddress] = useState("");
  const [staffContacts, setStaffContacts] = useState<ClientStaffContact[]>([]);
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState("");
  const [staffPhone, setStaffPhone] = useState("");

  const [manager, setManager] = useState(MANAGERS[0]);
  const [servicesCatalog, setServicesCatalog] = useState<ServiceRecord[]>([]);
  const [servicesList, setServicesList] = useState<string[]>(["SEO", "Website Dev"]);
  const [subServicesList, setSubServicesList] = useState<string[]>([]);
  const [mrr, setMrr] = useState("50000");

  useEffect(() => {
    fetch("/api/admin/services", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.services)) {
          setServicesCatalog(d.services);
        }
      })
      .catch(() => {});

    fetch("/api/custom-options", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const savedIndustries = d?.options?.industry;
        if (Array.isArray(savedIndustries) && savedIndustries.length > 0) {
          setIndustries(savedIndustries);
        }
      })
      .catch(() => {});
    fetch("/api/clients", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.clients)) {
          setClients(d.clients);
        }
      })
      .catch(() => {});

    fetch("/api/crm/leads", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.leads)) {
          setCrmLeads(d.leads);
        }
      })
      .catch(() => {});

    fetch("/api/projects", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.projects)) {
          setDbProjects(d.projects);
        }
      })
      .catch(() => {});
  }, []);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("Monthly");
  const [contractStart, setContractStart] = useState("2026-12-01");
  const [renewalDate, setRenewalDate] = useState("2027-11-30");
  const [health, setHealth] = useState<ClientHealth>("Healthy");
  const [portal, setPortal] = useState<PortalStatus>("Active");
  const [notes, setNotes] = useState("");
  const [sendWelcome, setSendWelcome] = useState(true);
  const [createChecklist, setCreateChecklist] = useState(true);
  // Portal login provisioning (admin_users account for the client)
  const [portalPassword, setPortalPassword] = useState("");
  const [portalShowPass, setPortalShowPass] = useState(false);
  const [portalAccount, setPortalAccount] = useState<{ exists: boolean; status?: string; lastActive?: string } | null>(null);
  const [portalBusy, setPortalBusy] = useState(false);
  const [portalPerms, setPortalPerms] = useState<string[]>(DEFAULT_PORTAL_PERMISSIONS);
  const [portalModuleOpen, setPortalModuleOpen] = useState<string | null>(null);

  function togglePortalPerm(key: string) {
    setPortalPerms((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }
  function togglePortalModule(moduleKey: string) {
    const caps = PORTAL_MODULES.find((m) => m.key === moduleKey)?.capabilities.map((c) => c.key) ?? [];
    setPortalPerms((prev) => {
      const allOn = caps.every((k) => prev.includes(k));
      return allOn ? prev.filter((k) => !caps.includes(k)) : Array.from(new Set([...prev, ...caps]));
    });
  }
  function applyPortalPreset(caps: string[]) {
    setPortalPerms([...caps]);
  }
  function portalModuleState(moduleKey: string): "all" | "some" | "none" {
    const caps = PORTAL_MODULES.find((m) => m.key === moduleKey)?.capabilities.map((c) => c.key) ?? [];
    const on = caps.filter((k) => portalPerms.includes(k)).length;
    return on === 0 ? "none" : on === caps.length ? "all" : "some";
  }
  const activePortalModules = PORTAL_MODULES.filter((m) =>
    m.capabilities.some((c) => portalPerms.includes(c.key))
  ).length;

  function genPortalPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!";
    let p = "";
    for (let i = 0; i < 12; i++) p += chars[Math.floor(Math.random() * chars.length)];
    setPortalPassword(p);
    setPortalShowPass(true);
  }

  async function provisionPortalLogin(opts: { email: string; name: string; password?: string; enabled?: boolean; silent?: boolean }) {
    const email = opts.email.trim().toLowerCase();
    if (!email) {
      if (!opts.silent) notify("Client email is required to create portal login.");
      return false;
    }
    setPortalBusy(true);
    try {
      const res = await fetch("/api/clients/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name: opts.name, password: opts.password, enabled: opts.enabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (!opts.silent) notify(data?.error || "Could not provision portal login.");
        return false;
      }
      setPortalAccount({ exists: true, status: opts.enabled === false ? "Suspended" : "Active" });
      setPortalPassword("");
      setPortalShowPass(false);
      if (!opts.silent) {
        notify(
          data.created
            ? `Portal login created for ${email}. Client can now sign in.`
            : data.passwordSet
              ? `Portal password updated for ${email}.`
              : `Portal access updated for ${email}.`
        );
      }
      return true;
    } catch {
      if (!opts.silent) notify("Network error while provisioning portal login.");
      return false;
    } finally {
      setPortalBusy(false);
    }
  }

  async function setPortalEnabled(email: string, name: string, enabled: boolean) {
    setPortalBusy(true);
    try {
      const res = await fetch("/api/clients/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), name, enabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data?.error || "Could not update account status.");
        return;
      }
      setPortalAccount((prev) => ({ exists: true, status: enabled ? "Active" : "Suspended", lastActive: prev?.lastActive }));
      notify(enabled ? `Portal account re-activated for ${email}.` : `Portal account suspended — ${email} can no longer sign in.`);
    } catch {
      notify("Network error while updating account status.");
    } finally {
      setPortalBusy(false);
    }
  }

  async function loadPortalStatus(email: string) {
    setPortalAccount(null);
    const e = email.trim().toLowerCase();
    if (!e) return;
    try {
      const res = await fetch(`/api/clients/portal?email=${encodeURIComponent(e)}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (data?.exists) setPortalAccount({ exists: true, status: data.account?.status, lastActive: data.account?.lastActive });
      else setPortalAccount({ exists: false });
    } catch {
      setPortalAccount(null);
    }
  }

  function notify(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  function getDiscussions(clientName: string) {
    const key = clientName.trim().toLowerCase();
    return crmLeads.filter(
      (l) =>
        l.stage !== "Won" &&
        l.stage !== "Lost" &&
        l.company.trim().toLowerCase() === key
    );
  }

  function getClientProjects(c: Client) {
    const key = c.name.trim().toLowerCase();
    const list = dbProjects.filter((p) => p.client.trim().toLowerCase() === key);
    if (dbProjects.length > 0) {
      return {
        running: list.filter((p) => p.status !== "Completed"),
        done: list.filter((p) => p.status === "Completed"),
        runningCount: list.filter((p) => p.status !== "Completed").length,
        doneCount: list.filter((p) => p.status === "Completed").length,
      };
    }
    return {
      running: [] as ProjectRecord[],
      done: [] as ProjectRecord[],
      runningCount: c.projects,
      doneCount: c.completedProjects ?? 0,
    };
  }

  // Jump to the Projects module pre-filtered to this client (optionally only
  // running or only completed). Used by the clickable Running/Done counters.
  function goToClientProjects(clientName: string, view?: "running" | "done") {
    const params = new URLSearchParams({ client: clientName });
    if (view) params.set("view", view);
    router.push(`/projects?${params.toString()}`);
  }

  const managers = useMemo(
    () => ["All", ...Array.from(new Set(clients.map((c) => c.manager)))],
    [clients]
  );

  const isClientPortal =
    authUser?.role === "Client Portal" || authUser?.role === "Client";

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (isClientPortal && authUser) {
        const em = authUser.email.trim().toLowerCase();
        const nm = authUser.name.trim().toLowerCase();
        const matchEmail = em && c.email.trim().toLowerCase() === em;
        const matchName = nm && c.contactName.trim().toLowerCase() === nm;
        if (!matchEmail && !matchName) return false;
      }
      const mM = managerFilter === "All" || c.manager === managerFilter;
      const mQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.services.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q);
      return mM && mQ;
    });
  }, [clients, search, managerFilter, isClientPortal, authUser]);

  const scopedClients = isClientPortal ? visible : clients;

  const stats = useMemo(() => {
    const mrrTotal = scopedClients.reduce((s, c) => s + c.mrrNum, 0);
    const avgMargin = Math.round(
      scopedClients.reduce((s, c) => s + c.margin, 0) / Math.max(1, scopedClients.length)
    );
    const active = scopedClients.filter((c) => c.portal === "Active").length;
    return { mrr: mrrTotal, avgMargin, active };
  }, [scopedClients]);

  const KPIS = [
    {
      label: "Active Clients",
      value: `${clients.length}`,
      delta: `${stats.active} portals live`,
      color: "#0f67a6",
      spark: [34, 38, 41, 44, 46, clients.length + 43],
    },
    {
      label: "Monthly Recurring",
      value: `₹${(stats.mrr / 100000).toFixed(2)}L`,
      delta: "+12.4%",
      color: "#0eb57d",
      spark: [2.4, 2.8, 3.1, 3.3, 3.5, stats.mrr / 100000],
    },
    {
      label: "Avg Margin",
      value: `${stats.avgMargin}%`,
      delta: "healthy",
      color: "#1677e8",
      spark: [40, 42, 44, 45, 46, stats.avgMargin],
    },
    {
      label: "At-Risk Accounts",
      value: `${clients.filter((c) => c.health === "At Risk").length}`,
      delta: "needs attention",
      color: "#d97706",
      spark: [2, 1, 2, 1, 1, clients.filter((c) => c.health === "At Risk").length + 1],
    },
  ];

  function toggleService(service: string) {
    setServicesList((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service]
    );
  }

  function toggleSubService(subName: string) {
    setSubServicesList((prev) =>
      prev.includes(subName) ? prev.filter((s) => s !== subName) : [...prev, subName]
    );
  }

  function addStaffContact() {
    if (!staffName.trim() || !staffPhone.trim()) return;
    setStaffContacts((prev) => [
      ...prev,
      {
        name: staffName.trim(),
        role: staffRole.trim() || "Staff / Backup Contact",
        phone: staffPhone.trim(),
      },
    ]);
    setStaffName("");
    setStaffRole("");
    setStaffPhone("");
  }

  function removeStaffContact(idx: number) {
    setStaffContacts((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleAddIndustry() {
    const trimmed = newIndustry.trim();
    if (!trimmed) return;
    if (!industries.some((i) => i.toLowerCase() === trimmed.toLowerCase())) {
      setIndustries((prev) => [...prev, trimmed]);
    }
    fetch("/api/custom-options", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ field_key: "industry", value: trimmed }),
    }).catch(() => {});
    setIndustry(trimmed);
    setNewIndustry("");
    setAddingIndustry(false);
  }

  function handleRemoveIndustry(target: string) {
    if (industries.length <= 1) return;
    const next = industries.filter((i) => i !== target);
    setIndustries(next);
    if (industry === target) setIndustry(next[0]);
    fetch(
      `/api/custom-options?field_key=industry&value=${encodeURIComponent(target)}`,
      { method: "DELETE" }
    ).catch(() => {});
  }

  function openCreate() {
    setEditingId(null);
    setName("");
    setIndustry(INDUSTRIES[0]);
    setWebsite("");
    setGstin("");
    setCompanySize(COMPANY_SIZES[1]);
    setContactName("");
    setContactRole("");
    setEmail("");
    setPhone("");
    setAltPhone("");
    setAddress("");
    setStaffContacts([]);
    setStaffName("");
    setStaffRole("");
    setStaffPhone("");
    setManager(MANAGERS[0]);
    setServicesList(["SEO", "Website Dev"]);
    setSubServicesList([]);
    setMrr("50000");
    setBillingCycle("Monthly");
    setContractStart("2026-12-01");
    setRenewalDate("2027-11-30");
    setHealth("Healthy");
    setPortal("Active");
    setNotes("");
    setSendWelcome(true);
    setCreateChecklist(true);
    setPortalPassword("");
    setPortalShowPass(false);
    setPortalAccount({ exists: false });
    setPortalPerms(DEFAULT_PORTAL_PERMISSIONS);
    setPortalModuleOpen(null);
    setModalOpen(true);
  }

  function openEdit(c: Client) {
    setEditingId(c.id);
    setPortalPassword("");
    setPortalShowPass(false);
    setPortalPerms(normalizePortalPerms(c.portalPermissions));
    setPortalModuleOpen(null);
    loadPortalStatus(c.email);
    setName(c.name);
    if (c.industry && !industries.includes(c.industry)) {
      setIndustries((prev) => [...prev, c.industry]);
    }
    setIndustry(c.industry);
    setAddingIndustry(false);
    setNewIndustry("");
    setWebsite(c.website);
    setGstin(c.gstin);
    setCompanySize(c.companySize);
    setContactName(c.contactName);
    setContactRole(c.contactRole);
    setEmail(c.email);
    setPhone(c.phone);
    setAltPhone(c.altPhone);
    setAddress(c.address);
    setStaffContacts(c.staffContacts ?? []);
    setStaffName("");
    setStaffRole("");
    setStaffPhone("");
    setManager(c.manager);
    setServicesList(c.servicesList.length ? c.servicesList : ["SEO"]);
    setSubServicesList(c.subServicesList ?? []);
    setMrr(String(c.mrrNum));
    setBillingCycle(c.billingCycle);
    setContractStart(c.contractStart);
    setRenewalDate(c.renewalDate);
    setHealth(c.health);
    setPortal(c.portal);
    setNotes(c.notes);
    setSendWelcome(false);
    setCreateChecklist(false);
    setDetail(null);
    setModalOpen(true);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !contactName.trim() || !email.trim()) return;

    const allSelected = [...servicesList, ...subServicesList];
    const servicesJoined = allSelected.length ? allSelected.join(", ") : "Retainer Services";
    const mrrValue = parseInt(mrr, 10) || 50000;

    if (editingId) {
      const existing = clients.find((c) => c.id === editingId);
      const updatedClient: Client = {
        id: editingId,
        name: name.trim(),
        industry,
        website: website.trim(),
        gstin: gstin.trim().toUpperCase(),
        companySize,
        contactName: contactName.trim(),
        contactRole: contactRole.trim(),
        email: email.trim(),
        phone: phone.trim(),
        altPhone: altPhone.trim(),
        address: address.trim(),
        manager,
        servicesList,
        subServicesList,
        services: servicesJoined,
        mrrNum: mrrValue,
        billingCycle,
        contractStart,
        renewalDate,
        portal,
        margin: existing?.margin ?? 45,
        projects: existing?.projects ?? 0,
        completedProjects: existing?.completedProjects ?? 0,
        openInvoices: existing?.openInvoices ?? 0,
        credentials: existing?.credentials ?? 0,
        health,
        notes: notes.trim(),
        staffContacts,
        portalPermissions: portalPerms,
      };
      const editPortalPw = portalPassword.trim();
      const shouldProvision = portal !== "Disabled" && editPortalPw.length > 0;
      setClients((prev) => prev.map((c) => (c.id === editingId ? updatedClient : c)));
      await fetch(`/api/clients/${encodeURIComponent(editingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedClient),
      }).catch(() => {});
      // If a portal password was entered on the main form, create/update the
      // login too — so "Save Changes" alone is enough to give the client access.
      if (shouldProvision) {
        const ok = await provisionPortalLogin({
          email: updatedClient.email,
          name: updatedClient.contactName,
          password: editPortalPw,
          enabled: true,
          silent: true,
        });
        setModalOpen(false);
        notify(
          ok
            ? `Client "${name.trim()}" updated · portal login saved. Client can now sign in with ${updatedClient.email}.`
            : `Client "${name.trim()}" updated, but portal login could not be saved. Try the "Create Portal Login" button.`
        );
      } else {
        setModalOpen(false);
        notify(`Client "${name.trim()}" updated & saved to database.`);
      }
      return;
    }

    const maxNum = clients.reduce((mx, c) => {
      const m = /^CL-(\d+)$/.exec(c.id);
      return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
    }, 100);

    const newClient: Client = {
      id: `CL-${maxNum + 1}`,
      name: name.trim(),
      industry,
      website: website.trim(),
      gstin: gstin.trim().toUpperCase(),
      companySize,
      contactName: contactName.trim(),
      contactRole: contactRole.trim() || "Primary Contact",
      email: email.trim(),
      phone: phone.trim(),
      altPhone: altPhone.trim(),
      address: address.trim(),
      manager,
      servicesList,
      subServicesList,
      services: servicesJoined,
      mrrNum: mrrValue,
      billingCycle,
      contractStart,
      renewalDate,
      portal,
      margin: 45,
      projects: createChecklist ? 1 : 0,
      completedProjects: 0,
      openInvoices: 0,
      credentials: 0,
      health,
      notes: notes.trim(),
      staffContacts,
      portalPermissions: portalPerms,
    };

    const provisionPortal = portal !== "Disabled" && portalPassword.trim().length > 0;
    const portalPw = portalPassword.trim();
    setClients((prev) => [newClient, ...prev]);
    setModalOpen(false);
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newClient),
    }).catch(() => null);
    if (res && !res.ok) {
      notify(`Client "${newClient.name}" saved locally (DB sync failed).`);
      return;
    }
    // Auto-create the client's portal login so they immediately get a panel.
    if (provisionPortal) {
      await provisionPortalLogin({
        email: newClient.email,
        name: newClient.contactName,
        password: portalPw,
        enabled: true,
        silent: true,
      });
    }
    notify(
      `Client "${newClient.name}" saved to database${provisionPortal ? " · portal login created" : ""}${createChecklist ? " · onboarding checklist created" : ""}.`
    );
  }

  function deleteClient(cid: string, cname: string) {
    setClients((prev) => prev.filter((c) => c.id !== cid));
    setDetail(null);
    fetch(`/api/clients/${encodeURIComponent(cid)}`, { method: "DELETE" }).catch(() => {});
    notify(`Client "${cname}" removed.`);
  }

  function downloadClientReport(c: Client) {
    const month = new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    downloadPdf(`${c.name.replace(/\s+/g, "-")}-Report`, {
      docType: "Client Report",
      title: c.name,
      subtitle: `Monthly performance summary — ${month}`,
      meta: [
        ["Account Manager", c.manager],
        ["Primary Contact", `${c.contactName} (${c.phone || c.email})`],
        ["Industry", c.industry],
        ["Services", c.services],
        ["Health", c.health],
        ["Portal", c.portal],
      ],
      columns: ["Metric", "Value"],
      alignRight: [1],
      rows: [
        ["Active Projects", String(c.projects)],
        ["Open Invoices", String(c.openInvoices)],
        ["Stored Credentials", String(c.credentials)],
        ["Monthly Retainer", `Rs.${c.mrrNum.toLocaleString("en-IN")} (${c.billingCycle})`],
        ["Profit Margin", `${c.margin}%`],
      ],
      note:
        c.notes ||
        "This report summarizes account activity for the period. Full dashboards available in the client portal.",
    });
    notify(`Monthly report for ${c.name} downloaded.`);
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
            {isClientPortal ? "Client Portal · My Account" : "Module 02 · Client Management & Portal"}
          </span>
          <h1 className="mt-1 text-2xl font-bold">
            {isClientPortal ? visible[0]?.name || "My Client Portal" : "360° Client Directory"}
          </h1>
          <p className="text-sm text-muted">
            {isClientPortal
              ? "Your active projects, retainers, invoices, reports & dedicated account team."
              : "One client, one complete record — projects, invoices, credentials, marketing & portal access."}
          </p>
        </div>
        {!isClientPortal && perm.create && (
          <button
            type="button"
            onClick={openCreate}
            className="nova-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Register Client
          </button>
        )}
      </div>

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

      {!isClientPortal && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client, contact, industry..."
              className="w-full rounded-lg border border-surface-border bg-surface py-1.5 pr-3 pl-8 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>
          <div className="inline-flex rounded-xl border border-surface-border bg-surface p-1 text-xs">
            <button
              type="button"
              onClick={() => setView("card")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition-colors ${
                view === "card"
                  ? "nova-gradient text-white"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition-colors ${
                view === "list"
                  ? "nova-gradient text-white"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
        <select
          value={managerFilter}
          onChange={(e) => setManagerFilter(e.target.value)}
          className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs font-medium text-muted focus:border-brand-primary focus:outline-none"
        >
          {managers.map((m) => (
            <option key={m} value={m}>
              {m === "All" ? "All Managers" : m}
            </option>
          ))}
        </select>
      </div>
      )}

      {view === "card" ? (
      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((c) => {
          const discussions = getDiscussions(c.name);
          const projStats = getClientProjects(c);
          return (
          <div
            key={c.id}
            className="rounded-2xl border border-surface-border bg-surface p-5 transition-colors hover:border-brand-primary/40"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-brand-primary/10 p-2.5 text-brand-primary">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setDetail(c)}
                    className="text-left text-base font-semibold hover:text-brand-primary"
                  >
                    {c.name}
                  </button>
                  <p className="text-xs text-muted">
                    {c.industry} · Mgr: {c.manager}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${healthTone[c.health]}`}>
                  {c.health}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${portalTone[c.portal]}`}
                >
                  <ShieldCheck className="h-2.5 w-2.5" />
                  {c.portal}
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3 text-brand-primary" />
                {c.contactName}
              </span>
              {c.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3 text-brand-primary" />
                  {c.phone}
                </span>
              )}
              {c.website && (
                <span className="inline-flex items-center gap-1 truncate">
                  <Globe className="h-3 w-3 text-brand-primary" />
                  {c.website.replace(/^https?:\/\//, "")}
                </span>
              )}
            </div>

            <p className="mt-2 text-xs text-muted">{c.services}</p>

            <div className="mt-3 grid grid-cols-4 gap-2 text-center">
              <button
                type="button"
                onClick={() => goToClientProjects(c.name, "running")}
                title={`View ${projStats.runningCount} running project(s) for ${c.name}`}
                className="rounded-lg border border-surface-border bg-background/50 py-1.5 transition-colors hover:border-brand-primary/50 hover:bg-brand-primary/5"
              >
                <p className="text-sm font-bold text-brand-primary">{projStats.runningCount}</p>
                <p className="text-[10px] text-muted">Running</p>
              </button>
              <button
                type="button"
                onClick={() => goToClientProjects(c.name, "done")}
                title={`View ${projStats.doneCount} completed project(s) for ${c.name}`}
                className="rounded-lg border border-surface-border bg-background/50 py-1.5 transition-colors hover:border-brand-green/50 hover:bg-brand-green/5"
              >
                <p className="text-sm font-bold text-brand-teal dark:text-brand-green">{projStats.doneCount}</p>
                <p className="text-[10px] text-muted">Done</p>
              </button>
              <div
                className={`rounded-lg border py-1.5 ${
                  discussions.length > 0
                    ? "border-amber-500/30 bg-amber-500/10"
                    : "border-surface-border bg-background/50"
                }`}
                title={
                  discussions.length > 0
                    ? discussions.map((d) => `${d.service} (${d.stage})`).join(", ")
                    : "No active new project discussion"
                }
              >
                <p
                  className={`text-sm font-bold ${
                    discussions.length > 0 ? "text-amber-500" : "text-muted"
                  }`}
                >
                  {discussions.length > 0 ? `${discussions.length} Yes` : "No"}
                </p>
                <p className="text-[10px] text-muted">Discussion</p>
              </div>
              <div className="rounded-lg border border-surface-border bg-background/50 py-1.5">
                <p className="text-sm font-bold">{c.openInvoices} / {c.credentials}</p>
                <p className="text-[10px] text-muted">Inv / Keys</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-surface-border pt-3 text-xs">
              <div>
                <span className="text-muted">Retainer: </span>
                <span className="font-bold text-foreground">₹{c.mrrNum.toLocaleString("en-IN")}</span>
                <span className="ml-1 text-[11px] text-muted">/ {c.billingCycle}</span>
                <span className="ml-2 text-brand-teal dark:text-brand-green">({c.margin}% margin)</span>
              </div>
              <div className="flex items-center gap-1.5">
                {!isClientPortal && perm.edit && (
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    title="Edit"
                    className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                {!isClientPortal && perm.del && (
                  <button
                    type="button"
                    onClick={() => deleteClient(c.id, c.name)}
                    title="Delete"
                    className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetail(c)}
                  className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
                >
                  <Globe className="h-3.5 w-3.5" /> 360° View <ExternalLink className="h-3 w-3" />
                </button>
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
                  <th className="px-4 py-3">Client / Industry</th>
                  <th className="px-4 py-3">Primary Contact</th>
                  <th className="px-4 py-3">Manager</th>
                  <th className="px-4 py-3">Projects (Run / Done / Disc.)</th>
                  <th className="px-4 py-3">Services</th>
                  <th className="px-4 py-3">Retainer</th>
                  <th className="px-4 py-3">Health / Portal</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {visible.map((c) => {
                  const discussions = getDiscussions(c.name);
                  const projStats = getClientProjects(c);
                  return (
                  <tr key={c.id} className="transition-colors hover:bg-background/40">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDetail(c)}
                        className="text-left font-semibold text-foreground hover:text-brand-primary"
                      >
                        {c.name}
                      </button>
                      <p className="text-[11px] text-muted">{c.industry}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{c.contactName}</p>
                      <p className="text-[11px] text-muted">{c.phone || c.email}</p>
                    </td>
                    <td className="px-4 py-3 text-muted">{c.manager}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => goToClientProjects(c.name, "running")}
                          title={`View running projects for ${c.name}`}
                          className="rounded bg-brand-primary/10 px-1.5 py-0.5 font-semibold text-brand-primary hover:bg-brand-primary/20"
                        >
                          {projStats.runningCount} Run
                        </button>
                        <button
                          type="button"
                          onClick={() => goToClientProjects(c.name, "done")}
                          title={`View completed projects for ${c.name}`}
                          className="rounded bg-brand-green/15 px-1.5 py-0.5 font-semibold text-brand-teal hover:bg-brand-green/25 dark:text-brand-green"
                        >
                          {projStats.doneCount} Done
                        </button>
                        {discussions.length > 0 ? (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-500">
                            {discussions.length} Disc.
                          </span>
                        ) : (
                          <span className="text-[10px] text-muted">0 Disc.</span>
                        )}
                      </div>
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-3 text-muted" title={c.services}>
                      {c.services}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold tabular-nums text-foreground">
                        ₹{c.mrrNum.toLocaleString("en-IN")}
                      </p>
                      <p className="text-[10px] text-brand-teal dark:text-brand-green">
                        {c.billingCycle} · {c.margin}% margin
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${healthTone[c.health]}`}>
                          {c.health}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${portalTone[c.portal]}`}>
                          {c.portal}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {perm.edit && (
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          title="Edit"
                          className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-brand-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        )}
                        {perm.del && (
                        <button
                          type="button"
                          onClick={() => deleteClient(c.id, c.name)}
                          title="Delete"
                          className="rounded-lg border border-surface-border p-1.5 text-muted hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetail(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-surface-border px-2.5 py-1 text-[11px] font-semibold text-brand-primary hover:border-brand-primary"
                        >
                          360°
                        </button>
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

      {/* Register / Edit Client Slide-Over Drawer */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
        >
          <form
            onSubmit={handleRegister}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col border-l border-surface-border bg-surface shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-surface-border px-6 py-4">
              <div>
                <span className="text-[10px] font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
                  Client Onboarding · 360° Record
                </span>
                <h2 className="text-base font-bold">
                  {editingId ? "Edit Client Profile" : "Register New Client"}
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

            {/* Scrollable Form Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* 1. Company & Business Identity */}
              <div className="space-y-3">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  1. Company &amp; Business Identity
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Company / Brand Name *
                  </label>
                  <input
                    autoFocus
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Nova Realty Pvt Ltd"
                    className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-muted">Industry</label>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingIndustry((v) => !v);
                          setNewIndustry("");
                        }}
                        className="text-[11px] font-semibold text-brand-primary hover:underline"
                      >
                        {addingIndustry ? "Cancel" : "+ Add New"}
                      </button>
                    </div>
                    {addingIndustry ? (
                      <div className="flex gap-1.5">
                        <input
                          value={newIndustry}
                          onChange={(e) => setNewIndustry(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddIndustry();
                            }
                          }}
                          placeholder="Enter industry name..."
                          className="w-full rounded-xl border border-brand-primary/60 bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleAddIndustry}
                          className="nova-gradient shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <OptionSelect
                        value={industry}
                        options={industries}
                        onChange={setIndustry}
                        onRemove={handleRemoveIndustry}
                      />
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Company Size</label>
                    <select
                      value={companySize}
                      onChange={(e) => setCompanySize(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      {COMPANY_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Website URL</label>
                    <input
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://company.com"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      GSTIN / Tax ID
                    </label>
                    <input
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value)}
                      placeholder="e.g. 27AAACA8421M1Z5"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs uppercase focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Primary Contact & Location */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  2. Primary Contact &amp; Billing Address
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Contact Person Name *
                    </label>
                    <input
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g. Rohan Mehta"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Designation</label>
                    <input
                      value={contactRole}
                      onChange={(e) => setContactRole(e.target.value)}
                      placeholder="e.g. Founder / Marketing Head"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Work Email *
                    </label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rohan@company.com"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Phone / WhatsApp *
                    </label>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98100 11223"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Alternate / Billing Phone
                    </label>
                    <input
                      value={altPhone}
                      onChange={(e) => setAltPhone(e.target.value)}
                      placeholder="+91 22 4001 8899"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      City / Billing Address
                    </label>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g. BKC, Mumbai, Maharashtra"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>

                {/* Client Staff / Backup Contacts */}
                <div className="rounded-xl border border-surface-border bg-background/50 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-muted">
                      Client Staff / Backup Contacts ({staffContacts.length})
                    </label>
                    <span className="text-[10px] text-muted">
                      Alternate contacts if primary doesn&apos;t pick up
                    </span>
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder="Staff Name"
                      className="col-span-4 rounded-lg border border-surface-border bg-surface px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                    />
                    <input
                      value={staffRole}
                      onChange={(e) => setStaffRole(e.target.value)}
                      placeholder="Role (e.g. Manager)"
                      className="col-span-3 rounded-lg border border-surface-border bg-surface px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                    />
                    <input
                      value={staffPhone}
                      onChange={(e) => setStaffPhone(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addStaffContact();
                        }
                      }}
                      placeholder="Phone / WhatsApp"
                      className="col-span-3 rounded-lg border border-surface-border bg-surface px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addStaffContact}
                      className="nova-gradient col-span-2 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-white"
                    >
                      + Add
                    </button>
                  </div>
                  {staffContacts.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {staffContacts.map((st, idx) => (
                        <div
                          key={`${st.name}-${idx}`}
                          className="flex items-center justify-between rounded-lg border border-surface-border bg-surface px-2.5 py-1.5 text-[11px]"
                        >
                          <div className="truncate">
                            <span className="font-semibold text-foreground">{st.name}</span>
                            <span className="ml-1.5 text-muted">({st.role})</span>
                            <span className="ml-2 text-brand-primary">{st.phone}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeStaffContact(idx)}
                            className="ml-2 rounded p-0.5 text-muted hover:text-rose-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Services, Retainer & Contract */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  3. Services, Retainer &amp; Contract
                </p>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted">
                      Subscribed Services ({servicesList.length} main
                      {subServicesList.length > 0 ? ` · ${subServicesList.length} sub` : ""})
                    </label>
                    <Link
                      href="/admin/services"
                      className="text-[11px] font-semibold text-brand-primary hover:underline"
                    >
                      Manage in Admin →
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(servicesCatalog.length > 0
                      ? servicesCatalog.filter((s) => s.is_active).map((s) => s.name)
                      : SERVICE_OPTIONS
                    ).map((srv) => {
                      const active = servicesList.includes(srv);
                      return (
                        <button
                          key={srv}
                          type="button"
                          onClick={() => toggleService(srv)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "bg-brand-green/15 text-brand-teal ring-1 ring-brand-green/40 dark:text-brand-green"
                              : "border border-surface-border bg-background text-muted hover:text-foreground"
                          }`}
                        >
                          {srv}
                        </button>
                      );
                    })}
                  </div>

                  {/* Sub-Services for selected Main Services */}
                  {servicesCatalog
                    .filter(
                      (svc) =>
                        svc.is_active &&
                        servicesList.includes(svc.name) &&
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
                            .map((sub) => {
                              const subActive = subServicesList.includes(sub.name);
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
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    ))}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Account Manager
                    </label>
                    <select
                      value={manager}
                      onChange={(e) => setManager(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      {MANAGERS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Retainer Amount (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={mrr}
                      onChange={(e) => setMrr(e.target.value)}
                      placeholder="50000"
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Billing Cycle
                    </label>
                    <select
                      value={billingCycle}
                      onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                      className="w-full rounded-xl border border-surface-border bg-background px-2.5 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option value="Monthly">Monthly</option>
                      <option value="Quarterly">Quarterly</option>
                      <option value="Annual">Annual</option>
                      <option value="One-Time">One-Time</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Contract Start Date
                    </label>
                    <input
                      type="date"
                      value={contractStart}
                      onChange={(e) => setContractStart(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Renewal Date
                    </label>
                    <input
                      type="date"
                      value={renewalDate}
                      onChange={(e) => setRenewalDate(e.target.value)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Portal Access & Onboarding Notes */}
              <div className="space-y-3 border-t border-surface-border pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  4. Client Portal &amp; Onboarding Brief
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Portal Access
                    </label>
                    <select
                      value={portal}
                      onChange={(e) => setPortal(e.target.value as PortalStatus)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option value="Active">Active (Immediate Access)</option>
                      <option value="Invited">Invited (Pending Setup)</option>
                      <option value="Disabled">Disabled</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Account Health
                    </label>
                    <select
                      value={health}
                      onChange={(e) => setHealth(e.target.value as ClientHealth)}
                      className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                    >
                      <option value="Healthy">Healthy</option>
                      <option value="Watch">Watch</option>
                      <option value="At Risk">At Risk</option>
                    </select>
                  </div>
                </div>

                {/* Portal Login & Password — provisions the client's admin_users account */}
                <div className="rounded-xl border border-surface-border bg-background/40 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <KeyRound className="h-3.5 w-3.5 text-brand-primary" />
                      Portal Login &amp; Password
                    </p>
                    {portalAccount?.exists ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-green/15 px-2 py-0.5 text-[10px] font-semibold text-brand-teal dark:text-brand-green">
                        <CheckCircle2 className="h-3 w-3" /> Login active
                        {portalAccount.status ? ` · ${portalAccount.status}` : ""}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-500">
                        No login yet
                      </span>
                    )}
                  </div>
                  <p className="mb-2 text-[10px] text-muted">
                    Sign-in email: <span className="font-medium text-foreground">{email.trim() || "set contact email above"}</span>.
                    The client uses this to log in and track their own projects.
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type={portalShowPass ? "text" : "password"}
                        value={portalPassword}
                        onChange={(e) => setPortalPassword(e.target.value)}
                        placeholder={portalAccount?.exists ? "Enter new password to reset…" : "Set portal password…"}
                        className="w-full rounded-xl border border-surface-border bg-background py-2 pr-9 pl-3 font-mono text-xs focus:border-brand-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setPortalShowPass((v) => !v)}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted hover:text-foreground"
                      >
                        {portalShowPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={genPortalPassword}
                      className="inline-flex items-center gap-1 rounded-xl border border-surface-border px-2.5 py-2 text-[10px] font-semibold text-brand-primary hover:bg-brand-primary/5"
                    >
                      <KeyRound className="h-3 w-3" /> Generate
                    </button>
                  </div>
                  {editingId && (
                    <button
                      type="button"
                      disabled={portalBusy || !email.trim() || !portalPassword.trim()}
                      onClick={() =>
                        provisionPortalLogin({
                          email,
                          name: contactName,
                          password: portalPassword.trim(),
                          enabled: portal !== "Disabled",
                        })
                      }
                      className="mt-2 w-full rounded-xl bg-brand-primary/10 px-3 py-2 text-[11px] font-semibold text-brand-primary hover:bg-brand-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {portalBusy
                        ? "Saving…"
                        : portalAccount?.exists
                          ? "Reset Portal Password"
                          : "Create Portal Login"}
                    </button>
                  )}
                  {!editingId && (
                    <p className="mt-2 text-[10px] text-muted">
                      Set a password here and the portal login is created automatically when you register the client.
                    </p>
                  )}

                  {/* Suspend / Activate — enforced on the login account */}
                  {editingId && portalAccount?.exists && (
                    <div className="mt-3 flex items-center justify-between rounded-lg border border-surface-border bg-background px-3 py-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground">Account Status</p>
                        <p className="text-[10px] text-muted">
                          {portalAccount.status === "Suspended"
                            ? "Suspended — client is blocked from signing in."
                            : "Active — client can sign in to their portal."}
                        </p>
                      </div>
                      {portalAccount.status === "Suspended" ? (
                        <button
                          type="button"
                          disabled={portalBusy}
                          onClick={() => setPortalEnabled(email, contactName, true)}
                          className="rounded-lg bg-brand-green/15 px-3 py-1.5 text-[11px] font-semibold text-brand-teal hover:bg-brand-green/25 disabled:opacity-50 dark:text-brand-green"
                        >
                          Re-activate
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={portalBusy}
                          onClick={() => setPortalEnabled(email, contactName, false)}
                          className="rounded-lg bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/20 disabled:opacity-50"
                        >
                          Suspend Account
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Portal Permissions — granular, per-module access control */}
                <div className="rounded-xl border border-surface-border bg-background/40 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <ShieldCheck className="h-3.5 w-3.5 text-brand-primary" />
                      Portal Permissions
                    </p>
                    <span className="rounded-full bg-brand-primary/10 px-2 py-0.5 text-[10px] font-semibold text-brand-primary">
                      {activePortalModules} modules · {portalPerms.length}/{ALL_PORTAL_CAPS.length} capabilities
                    </span>
                  </div>

                  {/* One-click access presets */}
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {PORTAL_PRESETS.map((preset) => {
                      const isActive =
                        preset.caps.length === portalPerms.length &&
                        preset.caps.every((k) => portalPerms.includes(k));
                      return (
                        <button
                          key={preset.key}
                          type="button"
                          title={preset.desc}
                          onClick={() => applyPortalPreset(preset.caps)}
                          className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                            isActive
                              ? "border-brand-primary bg-brand-primary/15 text-brand-primary"
                              : "border-surface-border text-muted hover:border-brand-primary/40 hover:text-foreground"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Per-module granular capabilities */}
                  <div className="space-y-1.5">
                    {PORTAL_MODULES.map((m) => {
                      const Icon = PORTAL_MODULE_ICONS[m.icon] ?? ShieldCheck;
                      const state = portalModuleState(m.key);
                      const open = portalModuleOpen === m.key;
                      const onCount = m.capabilities.filter((c) => portalPerms.includes(c.key)).length;
                      return (
                        <div
                          key={m.key}
                          className={`rounded-lg border transition ${
                            state === "none" ? "border-surface-border" : "border-brand-primary/30 bg-brand-primary/[0.04]"
                          }`}
                        >
                          <div className="flex items-center gap-2 px-2.5 py-2">
                            {/* Module master toggle */}
                            <button
                              type="button"
                              onClick={() => togglePortalModule(m.key)}
                              className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                                state === "all"
                                  ? "border-brand-primary bg-brand-primary text-white"
                                  : state === "some"
                                    ? "border-brand-primary bg-brand-primary/30 text-brand-primary"
                                    : "border-surface-border"
                              }`}
                              title={state === "none" ? "Enable module" : "Disable module"}
                            >
                              {state === "all" && <CheckCircle2 className="h-3 w-3" />}
                              {state === "some" && <span className="h-0.5 w-2 rounded bg-brand-primary" />}
                            </button>
                            <Icon className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                            <button
                              type="button"
                              onClick={() => setPortalModuleOpen(open ? null : m.key)}
                              className="flex flex-1 items-center justify-between text-left"
                            >
                              <span>
                                <span className="block text-[11px] font-semibold text-foreground">{m.label}</span>
                                <span className="block text-[9px] text-muted">{m.desc}</span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                <span className="text-[9px] text-muted">{onCount}/{m.capabilities.length}</span>
                                <ChevronDown className={`h-3.5 w-3.5 text-muted transition ${open ? "rotate-180" : ""}`} />
                              </span>
                            </button>
                          </div>
                          {open && (
                            <div className="space-y-1 border-t border-surface-border/60 px-2.5 py-2 pl-9">
                              {m.capabilities.map((c) => {
                                const on = portalPerms.includes(c.key);
                                return (
                                  <button
                                    key={c.key}
                                    type="button"
                                    onClick={() => togglePortalPerm(c.key)}
                                    className="flex w-full items-center gap-2 text-left"
                                  >
                                    <span
                                      className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded border ${
                                        on ? "border-brand-primary bg-brand-primary text-white" : "border-surface-border"
                                      }`}
                                    >
                                      {on && <CheckCircle2 className="h-2.5 w-2.5" />}
                                    </span>
                                    <span className="text-[10px] text-foreground">{c.label}</span>
                                    {c.sensitive && (
                                      <span className="ml-auto rounded bg-amber-500/10 px-1.5 py-0.5 text-[8px] font-semibold text-amber-500">
                                        Sensitive
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Kickoff &amp; Onboarding Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Key goals, deliverables, reporting cadence, or special instructions..."
                    className="w-full rounded-xl border border-surface-border bg-background px-3 py-2 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>

                {!editingId && (
                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={sendWelcome}
                        onChange={(e) => setSendWelcome(e.target.checked)}
                        className="rounded border-surface-border accent-brand-primary"
                      />
                      Send Client Portal welcome invite email
                    </label>
                    <label className="flex items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={createChecklist}
                        onChange={(e) => setCreateChecklist(e.target.checked)}
                        className="rounded border-surface-border accent-brand-primary"
                      />
                      Auto-create onboarding checklist &amp; kickoff project
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-surface-border px-6 py-4">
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
                {editingId ? "Save Changes" : "Register Client"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 360 detail drawer */}
      {detail && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
        >
          <div
            className="h-full w-full max-w-md overflow-y-auto border-l border-surface-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-semibold tracking-wider text-brand-teal uppercase dark:text-brand-green">
                  {detail.id} · {detail.industry}
                </span>
                <h2 className="text-lg font-bold">{detail.name}</h2>
                <p className="text-xs text-muted">
                  Manager: {detail.manager} · {detail.companySize}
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

            <div className="mt-4 flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${healthTone[detail.health]}`}>
                {detail.health}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${portalTone[detail.portal]}`}>
                Portal {detail.portal}
              </span>
              {detail.gstin && (
                <span className="rounded-full border border-surface-border px-2.5 py-0.5 text-[10px] font-medium text-muted">
                  GSTIN: {detail.gstin}
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-surface-border bg-background/60 p-3">
                <p className="text-[10px] text-muted">Retainer ({detail.billingCycle})</p>
                <p className="text-sm font-bold">₹{detail.mrrNum.toLocaleString("en-IN")}/mo</p>
              </div>
              <div className="rounded-xl border border-surface-border bg-background/60 p-3">
                <p className="text-[10px] text-muted">Margin</p>
                <p className="text-sm font-bold text-brand-teal dark:text-brand-green">{detail.margin}%</p>
              </div>
            </div>

            {/* Contact & Contract Info */}
            <div className="mt-4 space-y-2 rounded-xl border border-surface-border bg-background/50 p-3.5 text-xs">
              <p className="font-semibold text-foreground">Primary Contact &amp; Contract</p>
              <div className="flex items-center gap-2 text-muted">
                <User className="h-3.5 w-3.5 text-brand-primary" />
                <span>
                  {detail.contactName}
                  {detail.contactRole ? ` (${detail.contactRole})` : ""}
                </span>
              </div>
              <div className="flex items-center gap-2 text-muted">
                <Mail className="h-3.5 w-3.5 text-brand-primary" />
                <span>{detail.email}</span>
              </div>
              {detail.phone && (
                <div className="flex items-center gap-2 text-muted">
                  <Phone className="h-3.5 w-3.5 text-brand-primary" />
                  <span>
                    {detail.phone}
                    {detail.altPhone ? ` · ${detail.altPhone}` : ""}
                  </span>
                </div>
              )}
              {detail.address && (
                <div className="flex items-center gap-2 text-muted">
                  <MapPin className="h-3.5 w-3.5 text-brand-primary" />
                  <span>{detail.address}</span>
                </div>
              )}
              {detail.website && (
                <div className="flex items-center gap-2 text-muted">
                  <Globe className="h-3.5 w-3.5 text-brand-primary" />
                  <span>{detail.website}</span>
                </div>
              )}
              {(detail.contractStart || detail.renewalDate) && (
                <div className="flex items-center gap-2 text-muted">
                  <Calendar className="h-3.5 w-3.5 text-brand-primary" />
                  <span>
                    Contract: {detail.contractStart || "—"} → {detail.renewalDate || "—"}
                  </span>
                </div>
              )}
              {detail.notes && (
                <p className="mt-2 border-t border-surface-border pt-2 text-[11px] text-muted">
                  {detail.notes}
                </p>
              )}
              {detail.staffContacts && detail.staffContacts.length > 0 && (
                <div className="mt-2 space-y-1 border-t border-surface-border pt-2">
                  <p className="text-[11px] font-semibold text-foreground">
                    Client Staff / Backup Contacts
                  </p>
                  {detail.staffContacts.map((st, idx) => (
                    <div
                      key={`${st.name}-${idx}`}
                      className="flex items-center justify-between text-[11px] text-muted"
                    >
                      <span>
                        {st.name} <span className="text-[10px]">({st.role})</span>
                      </span>
                      <span className="font-medium text-brand-primary">{st.phone}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <p className="mt-5 mb-2 text-xs font-semibold">Projects &amp; Linked Records</p>
            <div className="space-y-2">
              {[
                { icon: FolderKanban, label: "Running Projects", n: getClientProjects(detail).runningCount, go: () => goToClientProjects(detail.name, "running") },
                { icon: CheckCircle2, label: "Completed Projects (Done)", n: getClientProjects(detail).doneCount, go: () => goToClientProjects(detail.name, "done") },
                { icon: TrendingUp, label: "New Projects in Discussion", n: getDiscussions(detail.name).length },
                { icon: Receipt, label: "Open Invoices", n: detail.openInvoices },
                { icon: KeyRound, label: "Stored Credentials", n: detail.credentials },
                { icon: FileText, label: "Proposals & Quotations", n: 3 },
              ].map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.label}
                    type="button"
                    onClick={() => (r.go ? r.go() : notify(`Opening ${r.label} for ${detail.name}…`))}
                    className="flex w-full items-center justify-between rounded-xl border border-surface-border bg-background/50 px-3.5 py-2.5 text-left hover:border-brand-primary/40"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-medium">
                      <Icon className="h-4 w-4 text-brand-primary" /> {r.label}
                    </span>
                    <span className="rounded-full bg-brand-primary/10 px-2 py-0.5 text-[11px] font-semibold text-brand-primary">
                      {r.n}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-xl border border-surface-border bg-background/50 p-4">
              <p className="mb-1 text-xs font-semibold">New Project Discussions (CRM)</p>
              {getDiscussions(detail.name).length > 0 ? (
                <div className="space-y-1.5 mt-2">
                  {getDiscussions(detail.name).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-medium text-foreground truncate">{d.service}</span>
                      <span className="shrink-0 font-semibold text-amber-500">
                        {d.stage} · {d.value}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-muted">
                  No active new project discussion in CRM pipeline.
                </p>
              )}
            </div>

            <div className="mt-3 rounded-xl border border-surface-border bg-background/50 p-4">
              <p className="mb-1 text-xs font-semibold">Client Portal Access</p>
              <p className="text-[11px] text-muted">
                Can view: Projects &amp; Milestones · Approved Quotations · GST Invoices · SEO/Ads Reports · Support Tickets.
              </p>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => notify(`Portal preview opened for ${detail.name}.`)}
                className="flex-1 rounded-xl border border-surface-border px-4 py-2.5 text-xs font-semibold hover:border-brand-primary"
              >
                Preview Portal
              </button>
              <button
                type="button"
                onClick={() => downloadClientReport(detail)}
                className="nova-gradient inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white"
              >
                <TrendingUp className="h-3.5 w-3.5" /> Download Report
              </button>
            </div>
            {!isClientPortal && (perm.edit || perm.del) && (
            <div className="mt-2 flex gap-2">
              {perm.edit && (
              <button
                type="button"
                onClick={() => openEdit(detail)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-muted hover:border-brand-primary hover:text-brand-primary"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
              )}
              {perm.del && (
              <button
                type="button"
                onClick={() => deleteClient(detail.id, detail.name)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-rose-500 hover:border-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
              )}
            </div>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 rounded-2xl border border-surface-border bg-surface p-5">
        <Users className="h-5 w-5 text-brand-primary" />
        <p className="text-xs text-muted">
          {clients.length} clients · ₹{(stats.mrr / 100000).toFixed(2)}L total MRR · every record links to projects, finance, vault &amp; marketing.
        </p>
      </div>
    </div>
  );
}
