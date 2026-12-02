export type ClientHealth = "Healthy" | "Watch" | "At Risk";
export type PortalStatus = "Active" | "Invited" | "Disabled";
export type BillingCycle = "Monthly" | "Quarterly" | "Annual" | "One-Time";
export type ClientStaffContact = { name: string; role: string; phone: string; email?: string };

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
  return row;
}
