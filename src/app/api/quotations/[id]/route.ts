import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { quoteToRow, rowToQuote, type QuoteRecord } from "@/lib/quotations";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("CRM & Sales", "edit");
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    const body = (await req.json()) as Partial<QuoteRecord>;
    const updates = quoteToRow(body);
    delete updates.id;

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("quotations")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      quotation: rowToQuote(data as Record<string, unknown>),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update quotation";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("CRM & Sales", "del");
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from("quotations").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to delete quotation";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
