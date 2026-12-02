export type UserStatus = "Active" | "Invited" | "Suspended";
export type SocialLink = { platform: string; url: string };

export type AdminUserRecord = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  department?: string;
  manager?: string;
  accessScope?: string;
  emergencyContactName?: string;
  emergencyContactNumber?: string;
  socialLinks?: SocialLink[];
  status: UserStatus;
  mfa: boolean;
  lastActive: string;
  isProtected?: boolean;
};

export function rowToAdminUser(r: Record<string, unknown>): AdminUserRecord {
  return {
    id: String(r.id),
    name: String(r.name ?? ""),
    email: String(r.email ?? ""),
    phone: String(r.phone ?? ""),
    role: String(r.role ?? "Employee"),
    department: String(r.department ?? ""),
    manager: String(r.manager ?? ""),
    accessScope: String(r.access_scope ?? "Assigned Clients Only"),
    emergencyContactName: String(r.emergency_contact_name ?? ""),
    emergencyContactNumber: String(r.emergency_contact_number ?? ""),
    socialLinks: Array.isArray(r.social_links) ? (r.social_links as SocialLink[]) : [],
    status: (String(r.status ?? "Active") as UserStatus) || "Active",
    mfa: r.mfa !== false,
    lastActive: String(r.last_active ?? "Account created"),
    isProtected: Boolean(r.is_protected),
  };
}

export function adminUserToRow(u: Partial<AdminUserRecord>) {
  const row: Record<string, unknown> = {};
  if (u.id !== undefined) row.id = u.id;
  if (u.name !== undefined) row.name = u.name;
  if (u.email !== undefined) row.email = u.email;
  if (u.phone !== undefined) row.phone = u.phone;
  if (u.role !== undefined) row.role = u.role;
  if (u.department !== undefined) row.department = u.department;
  if (u.manager !== undefined) row.manager = u.manager;
  if (u.accessScope !== undefined) row.access_scope = u.accessScope;
  if (u.emergencyContactName !== undefined) row.emergency_contact_name = u.emergencyContactName;
  if (u.emergencyContactNumber !== undefined) row.emergency_contact_number = u.emergencyContactNumber;
  if (u.socialLinks !== undefined) row.social_links = u.socialLinks;
  if (u.status !== undefined) row.status = u.status;
  if (u.mfa !== undefined) row.mfa = u.mfa;
  if (u.lastActive !== undefined) row.last_active = u.lastActive;
  if (u.isProtected !== undefined) row.is_protected = u.isProtected;
  return row;
}
