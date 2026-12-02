import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requireAdmin } from "@/lib/api-guard";

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json();
    const service_id = String(body.service_id ?? "").trim();
    const name = String(body.name ?? "").trim();

    if (!service_id || !name) {
      return NextResponse.json(
        { error: "service_id and sub-service name are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("sub_services")
      .insert({
        service_id,
        name,
        description: String(body.description ?? "").trim(),
        default_price: Number(body.default_price) || 0,
        is_active: body.is_active !== false,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      sub_service: { ...data, default_price: Number(data.default_price) || 0 },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create sub-service";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
