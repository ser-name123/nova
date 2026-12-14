import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { quoteToRow, rowToQuote, type QuoteRecord } from "@/lib/quotations";

export async function GET() {
  const auth = await requirePermission("CRM & Sales", "view");
  if (auth instanceof NextResponse) return auth;

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("quotations")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const quotes = (data ?? []).map((r) => rowToQuote(r as Record<string, unknown>));

    // Merge any fallback metadata stored in custom_options (for pre-migration DBs)
    const { data: metaRows } = await supabase
      .from("custom_options")
      .select("field_key, value")
      .like("field_key", "quote_meta:%");

    if (metaRows?.length) {
      const metaMap = new Map<string, Record<string, unknown>>();
      for (const m of metaRows) {
        try {
          const qId = String(m.field_key).replace("quote_meta:", "");
          metaMap.set(qId, JSON.parse(String(m.value)));
        } catch {}
      }
      for (const q of quotes) {
        const fb = metaMap.get(q.id);
        if (fb) {
          if (!q.templateOption || q.templateOption === "inherit") {
            if (fb.templateOption === "option1" || fb.templateOption === "option2") {
              q.templateOption = fb.templateOption;
            }
          }
          if (!q.corporateMeta && fb.corporateMeta) {
            q.corporateMeta = fb.corporateMeta as QuoteRecord["corporateMeta"];
          }
        }
      }
    }

    return NextResponse.json({ quotations: quotes });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch quotations";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requirePermission("CRM & Sales", "create");
  if (auth instanceof NextResponse) return auth;

  try {
    const body = (await req.json()) as Partial<QuoteRecord>;
    if (!body.client?.trim()) {
      return NextResponse.json({ error: "Client name is required" }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const row = quoteToRow({
      ...body,
      id: body.id || `QT-2026-${Date.now().toString().slice(-3)}`,
    });

    let { data, error } = await supabase
      .from("quotations")
      .insert(row)
      .select("*")
      .single();

    if (error && /template_option|corporate_meta/i.test(error.message)) {
      const fallbackRow = { ...row };
      const templateOption = fallbackRow.template_option;
      const corporateMeta = fallbackRow.corporate_meta;
      delete fallbackRow.template_option;
      delete fallbackRow.corporate_meta;
      const retry = await supabase
        .from("quotations")
        .insert(fallbackRow)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
      if (!error && data?.id) {
        const key = `quote_meta:${data.id}`;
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

    const saved = rowToQuote(data as Record<string, unknown>);
    if (body.templateOption) saved.templateOption = body.templateOption;
    if (body.corporateMeta) saved.corporateMeta = body.corporateMeta;
    return NextResponse.json({ quotation: saved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create quotation";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
