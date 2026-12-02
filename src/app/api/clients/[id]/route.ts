import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { clientToRow, isMissingPortalPermsColumn, rowToClient, type ClientRecord } from "@/lib/clients";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("Client Portal & Profiles", "edit");
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await context.params;
    const body = (await req.json()) as Partial<ClientRecord>;
    const updates = clientToRow(body);
    delete updates.id;

    const supabase = getSupabaseAdminClient();
    let { data, error } = await supabase
      .from("clients")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    // Retry without portal_permissions if migration 008 isn't applied yet.
    if (error && isMissingPortalPermsColumn(error)) {
      delete updates.portal_permissions;
      ({ data, error } = await supabase
        .from("clients")
        .update(updates)
        .eq("id", id)
        .select("*")
        .single());
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      client: rowToClient(data as Record<string, unknown>),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update client";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("Client Portal & Profiles", "del");
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from("clients").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to delete client";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
