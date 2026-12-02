import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { leadToRow, rowToLead, type LeadRecord } from "@/lib/crm-leads";

export async function GET() {
  const auth = await requirePermission("CRM & Sales", "view");
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      leads: (data ?? []).map((r) => rowToLead(r as Record<string, unknown>)),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch leads";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requirePermission("CRM & Sales", "create");
  if (auth instanceof NextResponse) return auth;
  try {
    const body = (await req.json()) as Partial<LeadRecord> & { seed?: LeadRecord[] };
    const supabase = getSupabaseAdminClient();

    // Optional initial seed if DB is empty
    if (Array.isArray(body.seed) && body.seed.length > 0) {
      const { data: existing } = await supabase.from("leads").select("id").limit(1);
      if ((existing?.length ?? 0) === 0) {
        const rows = body.seed.map((l) => leadToRow(l));
        await supabase.from("leads").upsert(rows, { onConflict: "id" });
      }
      const { data: all } = await supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false });
      return NextResponse.json({
        leads: (all ?? []).map((r) => rowToLead(r as Record<string, unknown>)),
      });
    }

    if (!body.name?.trim() || !body.company?.trim()) {
      return NextResponse.json(
        { error: "Contact name and company are required" },
        { status: 400 }
      );
    }

    const row = leadToRow({
      ...body,
      id: body.id || `LD-${Date.now().toString().slice(-5)}`,
    });

    const { data, error } = await supabase
      .from("leads")
      .insert(row)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ lead: rowToLead(data as Record<string, unknown>) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create lead";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
