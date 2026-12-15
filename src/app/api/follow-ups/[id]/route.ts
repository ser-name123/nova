import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import type { FollowUpRecord } from "@/lib/follow-ups";

const PREFIX = "follow_up:";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("Projects & Tasks", "edit");
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await context.params;
    const fieldKey = `${PREFIX}${id}`;
    const body = (await req.json()) as Partial<FollowUpRecord>;

    const supabase = getSupabaseAdminClient();
    const { data: existing, error: fetchErr } = await supabase
      .from("custom_options")
      .select("value")
      .eq("field_key", fieldKey)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 400 });
    }
    if (!existing) {
      return NextResponse.json(
        { error: "Follow-up not found" },
        { status: 404 }
      );
    }

    const current = JSON.parse(String(existing.value)) as FollowUpRecord;
    const updated: FollowUpRecord = {
      ...current,
      ...body,
      id: current.id,
    };

    const { error: updErr } = await supabase
      .from("custom_options")
      .update({ value: JSON.stringify(updated) })
      .eq("field_key", fieldKey);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    return NextResponse.json({ followUp: updated });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to update follow-up";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("Projects & Tasks", "del");
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from("custom_options")
      .delete()
      .eq("field_key", `${PREFIX}${id}`);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to delete follow-up";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
