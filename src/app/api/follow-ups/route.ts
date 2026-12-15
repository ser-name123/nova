import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { SEED_FOLLOW_UPS, type FollowUpRecord } from "@/lib/follow-ups";

const PREFIX = "follow_up:";

export async function GET() {
  const auth = await requirePermission("Projects & Tasks", "view");
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("custom_options")
      .select("field_key, value")
      .like("field_key", `${PREFIX}%`)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let rows = data ?? [];
    if (rows.length === 0) {
      const seedPayload = SEED_FOLLOW_UPS.map((item) => ({
        field_key: `${PREFIX}${item.id}`,
        value: JSON.stringify(item),
      }));
      await supabase.from("custom_options").insert(seedPayload);
      const { data: seeded } = await supabase
        .from("custom_options")
        .select("field_key, value")
        .like("field_key", `${PREFIX}%`)
        .order("created_at", { ascending: false });
      rows = seeded ?? [];
    }

    const followUps: FollowUpRecord[] = [];
    for (const r of rows) {
      try {
        const parsed = JSON.parse(String(r.value)) as FollowUpRecord;
        if (parsed && parsed.id) followUps.push(parsed);
      } catch {
        // Skip malformed rows
      }
    }

    return NextResponse.json({ followUps });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to fetch follow-ups";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requirePermission("Projects & Tasks", "create");
  if (auth instanceof NextResponse) return auth;
  try {
    const body = (await req.json()) as Partial<FollowUpRecord>;
    if (!body.title?.trim() || !body.entityName?.trim()) {
      return NextResponse.json(
        { error: "Title and client/entity name are required" },
        { status: 400 }
      );
    }

    const id = body.id?.trim() || `FU-${Date.now().toString().slice(-4)}`;
    const record: FollowUpRecord = {
      id,
      title: body.title.trim(),
      entityType: body.entityType ?? "Client",
      entityName: body.entityName.trim(),
      contactName: body.contactName?.trim() || "",
      phone: body.phone?.trim() || "",
      email: body.email?.trim() || "",
      channel: body.channel ?? "Call",
      priority: body.priority ?? "Medium",
      status: body.status ?? "Pending",
      dueDate: body.dueDate || new Date().toISOString().slice(0, 10),
      dueTime: body.dueTime || "",
      owner: body.owner?.trim() || "Unassigned",
      estValue: Number(body.estValue) || 0,
      notes: body.notes?.trim() || "",
      autoRule: body.autoRule || "Manual",
      touchpoints: Array.isArray(body.touchpoints) ? body.touchpoints : [],
      createdAt: body.createdAt || new Date().toISOString().slice(0, 10),
    };

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from("custom_options").insert({
      field_key: `${PREFIX}${id}`,
      value: JSON.stringify(record),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ followUp: record });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to create follow-up";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
