import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { getServerSession } from "@/lib/auth";
import { clientToRow, isMissingPortalPermsColumn, rowToClient, type ClientRecord } from "@/lib/clients";

export async function GET() {
  // A client-portal user may always see their OWN record without needing the
  // module permission; staff need "Client Portal & Profiles" view.
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const isClient = session.role === "Client Portal" || session.role === "Client";
  if (!isClient) {
    const auth = await requirePermission("Client Portal & Profiles", "view");
    if (auth instanceof NextResponse) return auth;
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let clients = (data ?? []).map((r) => rowToClient(r as Record<string, unknown>));
    // Scope: a client only ever receives their own record (prevents leaking the
    // full directory to a portal login).
    if (isClient) {
      const email = session.email.toLowerCase();
      clients = clients.filter((c) => c.email.toLowerCase() === email);
    }

    return NextResponse.json({ clients });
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

    let { data, error } = await supabase
      .from("clients")
      .insert(row)
      .select("*")
      .single();

    // If migration 008 (portal_permissions) hasn't been applied yet, retry
    // without that field so the client still saves.
    if (error && isMissingPortalPermsColumn(error)) {
      delete row.portal_permissions;
      ({ data, error } = await supabase.from("clients").insert(row).select("*").single());
    }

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
