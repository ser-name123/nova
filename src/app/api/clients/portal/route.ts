import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { hashPassword } from "@/lib/auth";
import { requirePermission } from "@/lib/api-guard";

/**
 * Client Portal login provisioning.
 *
 * A client company record (table `clients`) is separate from a login account
 * (table `admin_users`). For a client to actually sign in and track their own
 * projects, they need a matching `admin_users` row with role "Client Portal"
 * whose email equals the client's contact email (the dashboard portal view
 * resolves the logged-in user to their client by email).
 *
 * GET  /api/clients/portal?email=...  -> whether a portal login exists + status
 * POST /api/clients/portal            -> create or update that login, set/reset password
 */

type PortalBody = {
  clientId?: string;
  name?: string;
  email?: string;
  password?: string;
  enabled?: boolean;
};

export async function GET(req: Request) {
  const auth = await requirePermission("Client Portal & Profiles", "view");
  if (auth instanceof NextResponse) return auth;
  try {
    const email = new URL(req.url).searchParams.get("email")?.trim().toLowerCase();
    if (!email) return NextResponse.json({ exists: false });

    const sb = getSupabaseAdminClient();
    const { data } = await sb
      .from("admin_users")
      .select("id, name, email, status, role, last_active, password_hash")
      .ilike("email", email)
      .maybeSingle();

    if (!data) return NextResponse.json({ exists: false });
    return NextResponse.json({
      exists: true,
      account: {
        id: data.id,
        name: data.name,
        email: data.email,
        status: data.status,
        role: data.role,
        hasPassword: Boolean(data.password_hash),
        lastActive: data.last_active,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to read portal account";
    return NextResponse.json({ exists: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  // Whoever may create/manage client profiles may provision their portal login.
  const auth = await requirePermission("Client Portal & Profiles", "create");
  if (auth instanceof NextResponse) return auth;
  try {
    const body = (await req.json()) as PortalBody;
    const email = String(body.email ?? "").trim().toLowerCase();
    const name = String(body.name ?? "").trim();
    const password = String(body.password ?? "");

    if (!email) {
      return NextResponse.json(
        { error: "Client email is required to create a portal login." },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdminClient();
    const { data: existing } = await sb
      .from("admin_users")
      .select("id, role")
      .ilike("email", email)
      .maybeSingle();

    // Never let this endpoint hijack a staff/admin account that happens to share
    // the email — only create or touch Client Portal accounts.
    if (existing && existing.role && existing.role !== "Client Portal" && existing.role !== "Client") {
      return NextResponse.json(
        { error: `This email already belongs to a "${existing.role}" account. Use a different email for the client portal.` },
        { status: 409 }
      );
    }

    const status = body.enabled === false ? "Suspended" : "Active";
    const fields: Record<string, unknown> = {
      name: name || email,
      email,
      role: "Client Portal",
      department: "Client Organization",
      status,
      mfa: true,
    };
    if (password) fields.password_hash = hashPassword(password);

    if (existing?.id) {
      const { error } = await sb.from("admin_users").update(fields).eq("id", existing.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({
        ok: true,
        created: false,
        passwordSet: Boolean(password),
        accountId: existing.id,
      });
    }

    // Creating a brand-new login requires an initial password.
    if (!password) {
      return NextResponse.json(
        { error: "A password is required to create a new portal login." },
        { status: 400 }
      );
    }

    const id = `CU-${Date.now().toString().slice(-6)}`;
    const { data, error } = await sb
      .from("admin_users")
      .insert({
        id,
        ...fields,
        last_active: "Portal account created",
        is_protected: false,
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, created: true, passwordSet: true, accountId: data.id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to provision portal login";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
