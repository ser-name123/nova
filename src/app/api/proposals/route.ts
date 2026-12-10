import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { isMissingCurrencyColumn, proposalToRow, rowToProposal, type ProposalRecord } from "@/lib/proposals";

export async function GET() {
  const auth = await requirePermission("CRM & Sales", "view");
  if (auth instanceof NextResponse) return auth;

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("proposals")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      proposals: (data ?? []).map((r) => rowToProposal(r as Record<string, unknown>)),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch proposals";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requirePermission("CRM & Sales", "create");
  if (auth instanceof NextResponse) return auth;

  try {
    const body = (await req.json()) as Partial<ProposalRecord>;
    if (!body.title?.trim() || !body.client?.trim()) {
      return NextResponse.json(
        { error: "Proposal title and client are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const row = proposalToRow({
      ...body,
      id: body.id || `PR-2026-${Date.now().toString().slice(-3)}`,
      preparedBy: body.preparedBy || auth.name,
    });

    let { data, error } = await supabase
      .from("proposals")
      .insert(row)
      .select("*")
      .single();

    // Retry without currency if migration 011 isn't applied yet.
    if (error && isMissingCurrencyColumn(error)) {
      delete row.currency;
      ({ data, error } = await supabase.from("proposals").insert(row).select("*").single());
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      proposal: rowToProposal(data as Record<string, unknown>),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create proposal";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
