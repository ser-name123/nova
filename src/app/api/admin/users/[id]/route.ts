import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requireAdmin } from "@/lib/api-guard";
import { adminUserToRow, rowToAdminUser, type AdminUserRecord } from "@/lib/admin-users";

function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await context.params;
    const body = (await req.json()) as Partial<AdminUserRecord> & { password?: string };
    const supabase = getSupabaseAdminClient();

    const { data: existing } = await supabase
      .from("admin_users")
      .select("is_protected, role")
      .eq("id", id)
      .single();

    if (existing?.is_protected) {
      if (body.role && body.role !== "Super Admin") {
        return NextResponse.json(
          { error: "Protected Super Admin role cannot be changed." },
          { status: 403 }
        );
      }
      if (body.status && body.status === "Suspended") {
        return NextResponse.json(
          { error: "Protected Super Admin cannot be suspended." },
          { status: 403 }
        );
      }
    }

    const updates = adminUserToRow(body);
    delete updates.id;
    if (body.password?.trim()) {
      updates.password_hash = hashPassword(body.password.trim());
    }

    const { data, error } = await supabase
      .from("admin_users")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      user: rowToAdminUser(data as Record<string, unknown>),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update user";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdminClient();

    const { data: existing } = await supabase
      .from("admin_users")
      .select("is_protected, role")
      .eq("id", id)
      .single();

    if (existing?.is_protected || existing?.role === "Super Admin") {
      return NextResponse.json(
        { error: "Protected Super Admin cannot be deleted." },
        { status: 403 }
      );
    }

    const { error } = await supabase.from("admin_users").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to delete user";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
