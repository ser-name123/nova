import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { clientToRow, rowToClient, type ClientRecord } from "@/lib/clients";

export async function GET() {
  const auth = await requirePermission("Client Portal & Profiles", "view");
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      clients: (data ?? []).map((r) => rowToClient(r as Record<string, unknown>)),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch clients";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requirePermission("Client Portal & Profiles", "create");
  if (auth instanceof NextResponse) return auth;
  try {
    const body = (await req.json()) as Partial<ClientRecord>;
    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Client name is required" }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const row = clientToRow({
      ...body,
      id: body.id || `CL-${Date.now().toString().slice(-5)}`,
    });

    const { data, error } = await supabase
      .from("clients")
      .insert(row)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      client: rowToClient(data as Record<string, unknown>),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save client";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
