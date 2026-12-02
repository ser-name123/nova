import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requireAdmin, requireSession } from "@/lib/api-guard";
import { SEED_SERVICES, type ServiceRecord, type SubServiceRecord } from "@/lib/services";

async function ensureSeeded(supabase: ReturnType<typeof getSupabaseAdminClient>) {
  const { data: existing, error } = await supabase
    .from("services")
    .select("id")
    .limit(1);
  if (error) throw error;
  if ((existing?.length ?? 0) > 0) return;

  for (let i = 0; i < SEED_SERVICES.length; i++) {
    const seed = SEED_SERVICES[i];
    const { data: inserted, error: insErr } = await supabase
      .from("services")
      .insert({
        name: seed.name,
        description: seed.description,
        base_price: seed.base_price,
        billing_cycle: seed.billing_cycle,
        sort_order: i + 1,
      })
      .select("id")
      .single();

    if (insErr || !inserted) continue;

    if (seed.sub_services.length > 0) {
      await supabase.from("sub_services").insert(
        seed.sub_services.map((sub) => ({
          service_id: inserted.id,
          name: sub.name,
          description: sub.description,
          default_price: sub.default_price,
        }))
      );
    }
  }
}

export async function GET() {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();
    await ensureSeeded(supabase);

    const { data: services, error: svcErr } = await supabase
      .from("services")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (svcErr) throw svcErr;

    const { data: subs, error: subErr } = await supabase
      .from("sub_services")
      .select("*")
      .order("created_at", { ascending: true });

    if (subErr) throw subErr;

    const subsByService = new Map<string, SubServiceRecord[]>();
    for (const s of (subs ?? []) as SubServiceRecord[]) {
      const list = subsByService.get(s.service_id) ?? [];
      list.push({ ...s, default_price: Number(s.default_price) || 0 });
      subsByService.set(s.service_id, list);
    }

    const combined: ServiceRecord[] = (services ?? []).map((svc) => ({
      ...svc,
      base_price: Number(svc.base_price) || 0,
      sub_services: subsByService.get(svc.id) ?? [],
    }));

    return NextResponse.json({ services: combined });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message
        ? err.message
        : typeof err === "object" && err !== null && "message" in err && (err as { message: unknown }).message
        ? String((err as { message: unknown }).message)
        : JSON.stringify(err);
    return NextResponse.json({ error: msg || "Unknown error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ error: "Service name is required" }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("services")
      .insert({
        name,
        description: String(body.description ?? "").trim(),
        base_price: Number(body.base_price) || 0,
        billing_cycle: String(body.billing_cycle ?? "Monthly"),
        is_active: body.is_active !== false,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      service: { ...data, base_price: Number(data.base_price) || 0, sub_services: [] },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create service";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
