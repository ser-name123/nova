export type ClientHealth = "Healthy" | "Watch" | "At Risk";
export type PortalStatus = "Active" | "Invited" | "Disabled";
export type BillingCycle = "Monthly" | "Quarterly" | "Annual" | "One-Time";
export type ClientStaffContact = { name: string; role: string; phone: string; email?: string };

/**
 * Advanced per-client portal access model.
 *
 * Each portal MODULE exposes granular CAPABILITIES (view / download / export /
 * reveal / comment …). A client login is granted an explicit set of capability
 * keys ("projects.view", "invoices.download", …). This replaces the old flat
 * on/off section list while staying backward compatible: a legacy value that
 * only lists bare section keys ("projects", "invoices") is expanded to that
 * module's default capabilities by `normalizePortalPerms`.
 */
export type PortalCapability = {
  key: string;
  label: string;
  /** Part of the "Standard" preset (view + download, no secrets/exports). */
  standard?: boolean;
  /** Elevated/sensitive capability (exports, reveal secrets, uploads). */
  sensitive?: boolean;
};

export type PortalModule = {
  key: string;
  label: string;
  desc: string;
  icon: string;
  capabilities: PortalCapability[];
};

export const PORTAL_MODULES: PortalModule[] = [
  {
    key: "projects",
    label: "Projects & Progress",
    desc: "Delivery tracking & milestones",
    icon: "projects",
    capabilities: [
      { key: "projects.view", label: "View projects & live status", standard: true },
      { key: "projects.tasks", label: "See task breakdown & milestones", standard: true },
      { key: "projects.comment", label: "Comment & request changes" },
      { key: "projects.reports", label: "Download progress reports", standard: true },
    ],
  },
  {
    key: "invoices",
    label: "Invoices & Billing",
    desc: "Payments & statements",
    icon: "invoices",
    capabilities: [
      { key: "invoices.view", label: "View invoices & balance due", standard: true },
      { key: "invoices.download", label: "Download invoice & receipt PDFs", standard: true },
      { key: "invoices.history", label: "See full payment history" },
    ],
  },
  {
    key: "files",
    label: "Files & Deliverables",
    desc: "Shared documents & assets",
    icon: "files",
    capabilities: [
      { key: "files.view", label: "Browse shared files", standard: true },
      { key: "files.download", label: "Download deliverables", standard: true },
      { key: "files.upload", label: "Upload files & brand assets", sensitive: true },
    ],
  },
  {
    key: "seo",
    label: "SEO Reports",
    desc: "Organic & ranking performance",
    icon: "seo",
    capabilities: [
      { key: "seo.view", label: "View keyword & SEO dashboards", standard: true },
      { key: "seo.export", label: "Export SEO data (CSV/PDF)", sensitive: true },
    ],
  },
  {
    key: "ads",
    label: "Ad Campaign Reports",
    desc: "Google & Meta paid media",
    icon: "ads",
    capabilities: [
      { key: "ads.view", label: "View ad spend & performance" },
      { key: "ads.export", label: "Export campaign reports", sensitive: true },
    ],
  },
  {
    key: "credentials",
    label: "Shared Credentials",
    desc: "Vault items shared with them",
    icon: "credentials",
    capabilities: [
      { key: "credentials.view", label: "See credential list (masked)" },
      { key: "credentials.reveal", label: "Reveal secret values", sensitive: true },
    ],
  },
  {
    key: "support",
    label: "Support Tickets",
    desc: "Help desk & requests",
    icon: "support",
    capabilities: [
      { key: "support.view", label: "View ticket history", standard: true },
      { key: "support.create", label: "Raise new tickets", standard: true },
      { key: "support.comment", label: "Reply & add attachments", standard: true },
    ],
  },
];

/** Every capability key that exists. */
export const ALL_PORTAL_CAPS: string[] = PORTAL_MODULES.flatMap((m) =>
  m.capabilities.map((c) => c.key)
);

/** Standard preset: view + download across most modules, no secrets/exports. */
export const DEFAULT_PORTAL_PERMISSIONS: string[] = PORTAL_MODULES.flatMap((m) =>
  m.capabilities.filter((c) => c.standard).map((c) => c.key)
);

/** One-click access templates shown as chips in the UI. */
export const PORTAL_PRESETS: { key: string; label: string; desc: string; caps: string[] }[] = [
  { key: "full", label: "Full Access", desc: "Everything, incl. exports & reveal", caps: ALL_PORTAL_CAPS },
  { key: "standard", label: "Standard", desc: "View + download, no secrets", caps: DEFAULT_PORTAL_PERMISSIONS },
  {
    key: "viewer",
    label: "View Only",
    desc: "Read-only across modules",
    caps: ALL_PORTAL_CAPS.filter((k) => k.endsWith(".view")),
  },
  {
    key: "reports",
    label: "Reports Only",
    desc: "Projects, SEO & ad reports",
    caps: ["projects.view", "projects.reports", "seo.view", "ads.view", "files.view", "files.download"],
  },
  { key: "none", label: "Clear All", desc: "No portal access", caps: [] },
];

/**
 * Expand legacy/flat permission values to capability keys, and drop any keys
 * that no longer exist, so the editor always shows a valid state.
 */
export function normalizePortalPerms(perms: unknown): string[] {
  if (!Array.isArray(perms)) return DEFAULT_PORTAL_PERMISSIONS;
  const legacyMap: Record<string, string[]> = {
    projects: ["projects.view", "projects.tasks", "projects.reports"],
    invoices: ["invoices.view", "invoices.download"],
    documents: ["files.view", "files.download"],
    files: ["files.view", "files.download"],
    seo_reports: ["seo.view"],
    seo: ["seo.view"],
    ad_reports: ["ads.view"],
    ads: ["ads.view"],
    credentials: ["credentials.view"],
    support: ["support.view", "support.create", "support.comment"],
  };
  const out = new Set<string>();
  for (const raw of perms) {
    const key = String(raw);
    if (ALL_PORTAL_CAPS.includes(key)) out.add(key);
    else if (legacyMap[key]) legacyMap[key].forEach((k) => out.add(k));
  }
  return Array.from(out);
}

/**
 * True when a Supabase error is "the portal_permissions column does not exist"
 * (migration 008 not applied yet). Lets the API strip the field and retry so
 * saves never break before the column is added.
 */
export function isMissingPortalPermsColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    Boolean(error.message && error.message.toLowerCase().includes("portal_permissions"))
  );
}

export type ClientRecord = {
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

export function rowToClient(r: Record<string, unknown>): ClientRecord {
  return {
    id: String(r.id),
    name: String(r.name ?? ""),
    industry: String(r.industry ?? ""),
    website: String(r.website ?? ""),
    gstin: String(r.gstin ?? ""),
    companySize: String(r.company_size ?? ""),
    contactName: String(r.contact_name ?? ""),
    contactRole: String(r.contact_role ?? ""),
    email: String(r.email ?? ""),
    phone: String(r.phone ?? ""),
    altPhone: String(r.alt_phone ?? ""),
    address: String(r.address ?? ""),
    manager: String(r.manager ?? "Aarav Sharma"),
    servicesList: Array.isArray(r.services_list) ? (r.services_list as string[]) : [],
    subServicesList: Array.isArray(r.sub_services_list)
      ? (r.sub_services_list as string[])
      : [],
    services: String(r.services ?? ""),
    mrrNum: Number(r.mrr_num) || 0,
    billingCycle: (String(r.billing_cycle ?? "Monthly") as BillingCycle) || "Monthly",
    contractStart: String(r.contract_start ?? ""),
    renewalDate: String(r.renewal_date ?? ""),
    portal: (String(r.portal ?? "Active") as PortalStatus) || "Active",
    margin: Number(r.margin) || 45,
    projects: Number(r.projects) || 0,
    completedProjects: Number(r.completed_projects) || 0,
    openInvoices: Number(r.open_invoices) || 0,
    credentials: Number(r.credentials) || 0,
    health: (String(r.health ?? "Healthy") as ClientHealth) || "Healthy",
    notes: String(r.notes ?? ""),
    staffContacts: Array.isArray(r.staff_contacts)
      ? (r.staff_contacts as ClientStaffContact[])
      : [],
    portalPermissions: Array.isArray(r.portal_permissions)
      ? (r.portal_permissions as string[])
      : DEFAULT_PORTAL_PERMISSIONS,
  };
}

export function clientToRow(c: Partial<ClientRecord>) {
  const row: Record<string, unknown> = {};
  if (c.id !== undefined) row.id = c.id;
  if (c.name !== undefined) row.name = c.name;
  if (c.industry !== undefined) row.industry = c.industry;
  if (c.website !== undefined) row.website = c.website;
  if (c.gstin !== undefined) row.gstin = c.gstin;
  if (c.companySize !== undefined) row.company_size = c.companySize;
  if (c.contactName !== undefined) row.contact_name = c.contactName;
  if (c.contactRole !== undefined) row.contact_role = c.contactRole;
  if (c.email !== undefined) row.email = c.email;
  if (c.phone !== undefined) row.phone = c.phone;
  if (c.altPhone !== undefined) row.alt_phone = c.altPhone;
  if (c.address !== undefined) row.address = c.address;
  if (c.manager !== undefined) row.manager = c.manager;
  if (c.servicesList !== undefined) row.services_list = c.servicesList;
  if (c.subServicesList !== undefined) row.sub_services_list = c.subServicesList;
  if (c.services !== undefined) row.services = c.services;
  if (c.mrrNum !== undefined) row.mrr_num = c.mrrNum;
  if (c.billingCycle !== undefined) row.billing_cycle = c.billingCycle;
  if (c.contractStart !== undefined) row.contract_start = c.contractStart;
  if (c.renewalDate !== undefined) row.renewal_date = c.renewalDate;
  if (c.portal !== undefined) row.portal = c.portal;
  if (c.margin !== undefined) row.margin = c.margin;
  if (c.projects !== undefined) row.projects = c.projects;
  if (c.completedProjects !== undefined) row.completed_projects = c.completedProjects;
  if (c.openInvoices !== undefined) row.open_invoices = c.openInvoices;
  if (c.credentials !== undefined) row.credentials = c.credentials;
  if (c.health !== undefined) row.health = c.health;
  if (c.notes !== undefined) row.notes = c.notes;
  if (c.staffContacts !== undefined) row.staff_contacts = c.staffContacts;
  if (c.portalPermissions !== undefined) row.portal_permissions = c.portalPermissions;
  return row;
}
