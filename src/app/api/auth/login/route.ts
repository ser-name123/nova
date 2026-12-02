import { NextResponse } from "next/server";
import { getSupabaseAdminClient, buildDefaultPermissions, mapDbPermRow, PERM_SELECT, type PermRow } from "@/lib/rbac";
import { hashPassword, SESSION_COOKIE, signSession, verifyPassword } from "@/lib/auth";

// ---- Simple in-memory brute-force throttle (per IP + email) ----
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; first: number }>();

function isRateLimited(key: string): boolean {
  const rec = attempts.get(key);
  if (!rec || Date.now() - rec.first > WINDOW_MS) return false;
  return rec.count >= MAX_ATTEMPTS;
}
function recordFailure(key: string) {
  const now = Date.now();
  const rec = attempts.get(key);
  if (!rec || now - rec.first > WINDOW_MS) attempts.set(key, { count: 1, first: now });
  else rec.count += 1;
}
function clearAttempts(key: string) {
  attempts.delete(key);
}

function getLandingPathForRole(role: string, permissions: PermRow[]): string {
  const canView = (mod: string) =>
    role === "Super Admin" || Boolean(permissions.find((p) => p.module === mod)?.view);

  if ((role === "Sales Manager" || role === "Sales Executive") && canView("CRM & Sales")) return "/crm";
  if (role === "Project Manager" && canView("Projects & Tasks")) return "/projects";
  if ((role === "SEO Manager" || role === "SEO Executive" || role === "Ads Manager") && canView("SEO & Digital Ads")) {
    return "/marketing/seo";
  }
  if ((role === "Finance Manager" || role === "Accountant") && canView("Finance & Double-Entry")) return "/finance/accounting";
  if ((role === "HR Manager" || role === "Employee") && canView("HR & Payroll")) return "/hr";
  // Client portal users always land on their dashboard, which auto-switches to
  // the scoped client-portal view.
  if (role === "Client" || role === "Client Portal") return "/";
  return "/";
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rlKey = `${ip}:${email}`;
    if (isRateLimited(rlKey)) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please try again in 15 minutes." },
        { status: 429 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const { data: userRow, error } = await supabase
      .from("admin_users")
      .select("*")
      .ilike("email", email)
      .single();

    if (error || !userRow) {
      recordFailure(rlKey);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (userRow.status === "Suspended") {
      return NextResponse.json(
        { error: "This account is suspended. Contact Super Admin." },
        { status: 403 }
      );
    }

    const storedHash = String(userRow.password_hash ?? "");
    let valid = false;
    if (storedHash) {
      valid = verifyPassword(password, storedHash);
    } else if (password === "Nova@2026") {
      // Backfill hash for seeded accounts that don't have a hash yet
      valid = true;
      await supabase
        .from("admin_users")
        .update({ password_hash: hashPassword("Nova@2026") })
        .eq("id", userRow.id);
    }

    if (!valid) {
      recordFailure(rlKey);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    clearAttempts(rlKey);

    await supabase
      .from("admin_users")
      .update({ last_active: "Active now", status: "Active" })
      .eq("id", userRow.id);

    // Fetch role permissions from DB
    let permissions = buildDefaultPermissions(userRow.role);
    const { data: roleRow } = await supabase
      .from("roles")
      .select("id")
      .eq("name", userRow.role)
      .single();

    if (roleRow?.id) {
      const { data: perms } = await supabase
        .from("role_permissions")
        .select(PERM_SELECT)
        .eq("role_id", roleRow.id);
      if (perms && perms.length > 0) {
        permissions = perms.map((p) => mapDbPermRow(p as Record<string, unknown>));
      }
    }

    const token = signSession({
      userId: userRow.id,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role,
      department: userRow.department ?? "",
    });

    const res = NextResponse.json({
      user: {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        role: userRow.role,
        department: userRow.department ?? "",
      },
      permissions,
      redirectTo: getLandingPathForRole(userRow.role, permissions),
    });

    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Authentication failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
