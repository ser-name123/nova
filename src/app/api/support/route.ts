import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { getServerSession } from "@/lib/auth";
import { SEED_TICKETS, type TicketRecord } from "@/lib/support";

const PREFIX = "support_ticket:";

export async function GET() {
  const auth = await requirePermission("Client Portal & Profiles", "view");
  if (auth instanceof NextResponse) return auth;
  const session = await getServerSession();
  const isClient =
    session?.role === "Client Portal" || session?.role === "Client";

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
      await supabase.from("custom_options").insert(
        SEED_TICKETS.map((t) => ({
          field_key: `${PREFIX}${t.id}`,
          value: JSON.stringify(t),
        }))
      );
      const { data: seeded } = await supabase
        .from("custom_options")
        .select("field_key, value")
        .like("field_key", `${PREFIX}%`)
        .order("created_at", { ascending: false });
      rows = seeded ?? [];
    }

    let tickets: TicketRecord[] = [];
    for (const r of rows) {
      try {
        const parsed = JSON.parse(String(r.value)) as TicketRecord;
        if (parsed && parsed.id) tickets.push(parsed);
      } catch {
        // Skip malformed rows
      }
    }

    if (isClient && session) {
      const email = session.email.toLowerCase();
      const { data: mine } = await supabase
        .from("clients")
        .select("name")
        .ilike("email", email)
        .maybeSingle();
      const clientName = String(mine?.name ?? "").toLowerCase();
      tickets = tickets.filter((t) => t.client.toLowerCase() === clientName);
    }

    return NextResponse.json({ tickets });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to fetch tickets";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requirePermission("Client Portal & Profiles", "create");
  if (auth instanceof NextResponse) return auth;
  try {
    const body = (await req.json()) as Partial<TicketRecord>;
    if (!body.subject?.trim() || !body.client?.trim()) {
      return NextResponse.json(
        { error: "Subject and client are required" },
        { status: 400 }
      );
    }

    const id = body.id?.trim() || `TKT-${Date.now().toString().slice(-4)}`;
    const ticket: TicketRecord = {
      id,
      subject: body.subject.trim(),
      client: body.client.trim(),
      category: body.category ?? "General",
      channel: body.channel ?? "Portal",
      priority: body.priority ?? "Normal",
      status: body.status ?? "Open",
      assignee: body.assignee?.trim() || "Unassigned",
      sla: body.sla?.trim() || "4h left",
      csat: body.csat ?? null,
      createdAt:
        body.createdAt ||
        new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      thread:
        Array.isArray(body.thread) && body.thread.length > 0
          ? body.thread
          : [
              {
                from: "client",
                author: body.client.trim(),
                text: body.subject.trim(),
                time: "Just now",
              },
            ],
    };

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from("custom_options").insert({
      field_key: `${PREFIX}${id}`,
      value: JSON.stringify(ticket),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ticket });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to create ticket";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
