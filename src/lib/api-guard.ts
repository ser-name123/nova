/**
 * Server-side API authorization guards.
 *
 * Every API route (except public auth endpoints) must call one of these at the
 * top of each handler. They enforce:
 *   1. A valid, unexpired, HMAC-signed session cookie (401 otherwise).
 *   2. Role-based permission for the requested module + action (403 otherwise).
 *
 * This closes the critical hole where data routes were reachable anonymously.
 */
import { NextResponse } from "next/server";
import { getServerSession, type SessionPayload } from "@/lib/auth";
import { buildDefaultPermissions, getSupabaseAdminClient, mapDbPermRow, PERM_SELECT, type PermKey } from "@/lib/rbac";

const PRIVILEGED_ROLES = new Set(["Super Admin", "Director"]);

/** Returns the session, or a 401 NextResponse the handler must return as-is. */
export async function requireSession(): Promise<SessionPayload | NextResponse> {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  return session;
}

async function permissionsForRole(role: string) {
  let perms = buildDefaultPermissions(role);
  try {
    const sb = getSupabaseAdminClient();
    const { data: roleRow } = await sb.from("roles").select("id").eq("name", role).single();
    if (roleRow?.id) {
      const { data } = await sb
        .from("role_permissions")
        .select(PERM_SELECT)
        .eq("role_id", roleRow.id);
      if (data && data.length) perms = data.map((p) => mapDbPermRow(p as Record<string, unknown>));
    }
  } catch {
    // On any DB error fall back to deterministic default permissions (fail-closed
    // for unknown roles, since buildDefaultPermissions grants nothing by default).
  }
  return perms;
}

/**
 * Returns the session when the role may perform `action` on `module`,
 * otherwise a 401/403 NextResponse the handler must return as-is.
 */
export async function requirePermission(
  module: string,
  action: PermKey
): Promise<SessionPayload | NextResponse> {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (PRIVILEGED_ROLES.has(session.role)) return session;

  const perms = await permissionsForRole(session.role);
  const allowed = Boolean(perms.find((p) => p.module === module)?.[action]);
  if (!allowed) {
    return NextResponse.json(
      { error: "You do not have permission to perform this action." },
      { status: 403 }
    );
  }
  return session;
}

/** Admin-only gate for /api/admin/* routes. */
export async function requireAdmin(): Promise<SessionPayload | NextResponse> {
  return requirePermission("Administration & RBAC", "view");
}

/** Narrowing helper: true when a guard returned a failure response. */
export function isFailure(result: SessionPayload | NextResponse): result is NextResponse {
  return result instanceof NextResponse;
}
