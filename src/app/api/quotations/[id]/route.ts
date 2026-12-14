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
    let { data, error } = await supabase
      .from("quotations")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error && /template_option|corporate_meta/i.test(error.message)) {
      const fallbackUpdates = { ...updates };
      const templateOption = fallbackUpdates.template_option;
      const corporateMeta = fallbackUpdates.corporate_meta;
      delete fallbackUpdates.template_option;
      delete fallbackUpdates.corporate_meta;

      if (Object.keys(fallbackUpdates).length > 0) {
        const retry = await supabase
          .from("quotations")
          .update(fallbackUpdates)
          .eq("id", id)
          .select("*")
          .single();
        data = retry.data;
        error = retry.error;
      } else {
        const fetchRes = await supabase
          .from("quotations")
          .select("*")
          .eq("id", id)
          .single();
        data = fetchRes.data;
        error = fetchRes.error;
      }

      if (!error) {
        const key = `quote_meta:${id}`;
        await supabase.from("custom_options").delete().eq("field_key", key);
        await supabase.from("custom_options").insert({
          field_key: key,
          value: JSON.stringify({ templateOption, corporateMeta }),
        });
      }
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const updated = rowToQuote(data as Record<string, unknown>);
    if (body.templateOption !== undefined) updated.templateOption = body.templateOption;
    if (body.corporateMeta !== undefined) updated.corporateMeta = body.corporateMeta;
    return NextResponse.json({ quotation: updated });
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
