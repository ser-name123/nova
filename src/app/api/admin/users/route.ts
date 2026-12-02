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

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("admin_users")
      .select("*")
      .order("is_protected", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      users: (data ?? []).map((r) => rowToAdminUser(r as Record<string, unknown>)),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch users";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = (await req.json()) as Partial<AdminUserRecord> & { password?: string };
    if (!body.name?.trim() || !body.email?.trim()) {
      return NextResponse.json(
        { error: "Name and email are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const row = adminUserToRow({
      ...body,
      id: body.id || `U-${Date.now().toString().slice(-4)}`,
      isProtected: body.isProtected === true || body.role === "Super Admin",
    });
    if (body.password?.trim()) {
      row.password_hash = hashPassword(body.password.trim());
    }

    const { data, error } = await supabase
      .from("admin_users")
      .insert(row)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      user: rowToAdminUser(data as Record<string, unknown>),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create user";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
