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

    return NextResponse.json({
      quotations: (data ?? []).map((r) => rowToQuote(r as Record<string, unknown>)),
    });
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

    const { data, error } = await supabase
      .from("quotations")
      .insert(row)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      quotation: rowToQuote(data as Record<string, unknown>),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create quotation";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
