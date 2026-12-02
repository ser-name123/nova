import { createClient } from "@supabase/supabase-js";

export type PermKey = "view" | "create" | "edit" | "approve" | "del" | "exp";
export type DataScope = "all" | "assigned" | "own_portal";

export type PermRow = {
  module: string;
  view: boolean;
  create: boolean;
  edit: boolean;
  approve: boolean;
  del: boolean;
  exp: boolean;
};

export type RoleRecord = {
  id: string;
  name: string;
  description: string;
  is_system: boolean;
  data_scope: DataScope;
  assigned_clients: string[];
  can_reveal_secrets: boolean;
  is_temporary: boolean;
  expires_at: string | null;
  permissions: PermRow[];
};

export const AVAILABLE_CLIENTS = [
  "Apex Infra Pvt Ltd",
  "Verve Healthcare",
  "Kroma Apparel",
  "FinEdge Advisory",
  "Jain Logistics",
  "Bloom Interiors",
  "Nova Realty",
  "CureWell Clinic",
];

export type RbacAuditLog = {
  id: string;
  action: string;
  role_name: string;
  actor: string;
  details: Record<string, unknown>;
  created_at: string;
};

export const RBAC_MODULES = [
  "CRM & Sales",
  "Client Portal & Profiles",
  "Projects & Tasks",
  "SEO & Digital Ads",
  "Finance & Double-Entry",
  "AES-256 Credentials Vault",
  "HR & Payroll",
  "Administration & RBAC",
];

type RoleSeed = {
  name: string;
  description: string;
  is_system: boolean;
  data_scope: DataScope;
  can_reveal_secrets: boolean;
};

export const SEED_ROLES: RoleSeed[] = [
  { name: "Super Admin", description: "Complete system control across all tenants and modules", is_system: true, data_scope: "all", can_reveal_secrets: true },
  { name: "Director", description: "Business-wide overview, approvals, and executive BI", is_system: true, data_scope: "all", can_reveal_secrets: true },
  { name: "Finance Manager", description: "Double-entry accounting, GST invoices, banking & approvals", is_system: false, data_scope: "all", can_reveal_secrets: false },
  { name: "Sales Manager", description: "CRM pipeline, proposals, quotations & team targets", is_system: false, data_scope: "all", can_reveal_secrets: false },
  { name: "Sales Executive", description: "Assigned leads, follow-ups, proposals & quotations", is_system: false, data_scope: "assigned", can_reveal_secrets: false },
  { name: "Project Manager", description: "Projects, milestones, task approvals & delivery", is_system: false, data_scope: "assigned", can_reveal_secrets: true },
  { name: "SEO Manager", description: "SEO projects, technical audits, GA4/GSC & client reports", is_system: false, data_scope: "assigned", can_reveal_secrets: true },
  { name: "SEO Executive", description: "Assigned SEO tasks, audits & keyword tracking only", is_system: false, data_scope: "assigned", can_reveal_secrets: false },
  { name: "Ads Manager", description: "Google, Meta, TikTok & LinkedIn Ads management", is_system: false, data_scope: "assigned", can_reveal_secrets: false },
  { name: "HR Manager", description: "Employees, attendance, timesheets, leave & payroll", is_system: false, data_scope: "all", can_reveal_secrets: false },
  { name: "Employee", description: "Staff self-service for assigned tasks, attendance, timesheets & leave", is_system: false, data_scope: "assigned", can_reveal_secrets: false },
  { name: "Client Portal", description: "External client login scoped strictly to own records", is_system: true, data_scope: "own_portal", can_reveal_secrets: false },
];

export function buildDefaultPermissions(roleName: string): PermRow[] {
  const isGod = roleName === "Super Admin" || roleName === "Director";

  return RBAC_MODULES.map((mod) => {
    if (isGod) {
      return { module: mod, view: true, create: true, edit: true, approve: true, del: true, exp: true };
    }
    const row: PermRow = { module: mod, view: false, create: false, edit: false, approve: false, del: false, exp: false };

    if (roleName === "Finance Manager") {
      if (mod === "Finance & Double-Entry") return { module: mod, view: true, create: true, edit: true, approve: true, del: false, exp: true };
      if (mod === "CRM & Sales" || mod === "Client Portal & Profiles" || mod === "HR & Payroll") {
        row.view = true;
        row.exp = true;
      }
    } else if (roleName === "Sales Manager") {
      if (mod === "CRM & Sales") return { module: mod, view: true, create: true, edit: true, approve: true, del: false, exp: true };
      if (mod === "Client Portal & Profiles" || mod === "Projects & Tasks") {
        row.view = true;
        row.create = true;
      }
    } else if (roleName === "Sales Executive") {
      if (mod === "CRM & Sales") return { module: mod, view: true, create: true, edit: true, approve: false, del: false, exp: false };
      if (mod === "Client Portal & Profiles") row.view = true;
    } else if (roleName === "Project Manager") {
      if (mod === "Projects & Tasks") return { module: mod, view: true, create: true, edit: true, approve: true, del: false, exp: true };
      if (mod === "Client Portal & Profiles" || mod === "AES-256 Credentials Vault") row.view = true;
    } else if (roleName === "SEO Manager") {
      if (mod === "SEO & Digital Ads") return { module: mod, view: true, create: true, edit: true, approve: true, del: false, exp: true };
      if (mod === "Client Portal & Profiles" || mod === "Projects & Tasks" || mod === "AES-256 Credentials Vault") {
        row.view = true;
        row.edit = mod === "Projects & Tasks";
      }
    } else if (roleName === "SEO Executive") {
      if (mod === "SEO & Digital Ads" || mod === "Projects & Tasks") {
        row.view = true;
        row.edit = true;
      }
    } else if (roleName === "Ads Manager") {
      if (mod === "SEO & Digital Ads") return { module: mod, view: true, create: true, edit: true, approve: true, del: false, exp: true };
      if (mod === "CRM & Sales" || mod === "Client Portal & Profiles") row.view = true;
    } else if (roleName === "HR Manager") {
      if (mod === "HR & Payroll") return { module: mod, view: true, create: true, edit: true, approve: true, del: false, exp: true };
      if (mod === "Projects & Tasks") row.view = true;
    } else if (roleName === "Employee") {
      if (mod === "Projects & Tasks") return { module: mod, view: true, create: true, edit: true, approve: false, del: false, exp: false };
      if (mod === "HR & Payroll") return { module: mod, view: true, create: true, edit: false, approve: false, del: false, exp: false };
      if (mod === "Client Portal & Profiles") row.view = true;
    } else if (roleName === "Client Portal") {
      if (
        mod === "Client Portal & Profiles" ||
        mod === "Projects & Tasks" ||
        mod === "SEO & Digital Ads" ||
        mod === "Finance & Double-Entry"
      ) {
        row.view = true;
        row.exp = true;
      }
    }

    return row;
  });
}

/**
 * The DB `role_permissions` table stores columns as can_view / can_create /
 * can_edit / can_approve / can_delete / can_export. The app uses the short
 * PermRow shape (view/create/edit/approve/del/exp). Always read with
 * PERM_SELECT and map with mapDbPermRow so the two never drift apart.
 */
export const PERM_SELECT =
  "module, can_view, can_create, can_edit, can_approve, can_delete, can_export";

export function mapDbPermRow(r: Record<string, unknown>): PermRow {
  return {
    module: String(r.module ?? ""),
    view: Boolean(r.can_view),
    create: Boolean(r.can_create),
    edit: Boolean(r.can_edit),
    approve: Boolean(r.can_approve),
    del: Boolean(r.can_delete),
    exp: Boolean(r.can_export),
  };
}

export function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Prefer the server-only service-role key when configured: it bypasses RLS,
  // so Row Level Security can be locked DOWN for the public anon key without
  // breaking server routes. Falls back to the anon key for local/dev setups.
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Supabase URL or key missing in .env.local");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

export function buildFallbackRoles(): RoleRecord[] {
  return SEED_ROLES.map((r, i) => ({
    id: `seed-${i + 1}`,
    name: r.name,
    description: r.description,
    is_system: r.is_system,
    data_scope: r.data_scope,
    assigned_clients: [],
    can_reveal_secrets: r.can_reveal_secrets,
    is_temporary: false,
    expires_at: null,
    permissions: buildDefaultPermissions(r.name),
  }));
}
