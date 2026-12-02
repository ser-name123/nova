/**
 * Client-safe route-to-RBAC-module mapping.
 */
export function getRequiredModuleForPath(pathname: string): string | null {
  if (
    pathname.startsWith("/crm") ||
    pathname.startsWith("/proposals") ||
    pathname.startsWith("/quotations")
  ) {
    return "CRM & Sales";
  }
  if (pathname.startsWith("/clients") || pathname.startsWith("/support")) {
    return "Client Portal & Profiles";
  }
  if (pathname.startsWith("/projects") || pathname.startsWith("/follow-ups")) {
    return "Projects & Tasks";
  }
  if (pathname.startsWith("/marketing")) {
    return "SEO & Digital Ads";
  }
  if (pathname.startsWith("/finance")) {
    return "Finance & Double-Entry";
  }
  if (pathname.startsWith("/vault") || pathname.startsWith("/assets")) {
    return "AES-256 Credentials Vault";
  }
  if (pathname.startsWith("/hr")) {
    return "HR & Payroll";
  }
  if (pathname.startsWith("/admin") || pathname.startsWith("/settings")) {
    return "Administration & RBAC";
  }
  return null;
}
