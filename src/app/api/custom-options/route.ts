import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requireAdmin, requireSession } from "@/lib/api-guard";

const DEFAULT_OPTIONS: Record<string, string[]> = {
  country: [
    "India",
    "United Arab Emirates",
    "United States",
    "United Kingdom",
    "Canada",
    "Australia",
    "Singapore",
    "Germany",
  ],
  industry: [
    "Real Estate & Infra",
    "Healthcare & Clinics",
    "E-Commerce & Retail",
    "SaaS & IT Services",
    "Finance & Advisory",
    "Logistics & Manufacturing",
    "Interior & Architecture",
    "Education & EdTech",
    "Hospitality & Travel",
    "Other",
  ],
  billing: ["One-Time Project", "Monthly Retainer", "Hybrid (Setup + MRR)"],
  currency: ["INR", "USD", "AED", "GBP", "EUR"],
  source: [
    "Manual Entry",
    "Website Form",
    "Meta Lead Form",
    "Google Ads",
    "WhatsApp Bot",
    "LinkedIn Lead Gen",
    "Referral",
  ],
  timeline: ["Immediate (<15d)", "This Month", "Next Quarter"],
  stage: [
    "New",
    "Contacted",
    "Interested",
    "Meeting Scheduled",
    "Proposal Sent",
    "Negotiation",
    "Won",
    "Lost",
  ],
  priority: ["Hot", "Warm", "Cold"],
  tag: ["High Budget", "Retainer", "Urgent", "SEO", "Paid Ads", "Enterprise"],
};

export async function GET() {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("custom_options")
      .select("field_key, value")
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const grouped: Record<string, string[]> = {};
    for (const row of data ?? []) {
      const key = String(row.field_key);
      const val = String(row.value);
      if (!grouped[key]) grouped[key] = [];
      if (!grouped[key].includes(val)) grouped[key].push(val);
    }

    // Seed any uninitialized field_key once so defaults + removals persist in PostgreSQL
    const missingRows: { field_key: string; value: string }[] = [];
    for (const [key, defaults] of Object.entries(DEFAULT_OPTIONS)) {
      if (!grouped[key] || grouped[key].length === 0) {
        grouped[key] = [...defaults];
        for (const val of defaults) {
          missingRows.push({ field_key: key, value: val });
        }
      }
    }

    if (missingRows.length > 0) {
      await supabase
        .from("custom_options")
        .upsert(missingRows, { onConflict: "field_key,value" });
    }

    return NextResponse.json({ options: grouped });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch custom options";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await req.json();
    const field_key = String(body.field_key ?? "").trim();
    const value = String(body.value ?? "").trim();

    if (!field_key || !value) {
      return NextResponse.json(
        { error: "field_key and value are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from("custom_options")
      .upsert({ field_key, value }, { onConflict: "field_key,value" });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, field_key, value });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save custom option";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const { searchParams } = new URL(req.url);
    const field_key = String(searchParams.get("field_key") ?? "").trim();
    const value = String(searchParams.get("value") ?? "").trim();

    if (!field_key || !value) {
      return NextResponse.json(
        { error: "field_key and value are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from("custom_options")
      .delete()
      .eq("field_key", field_key)
      .eq("value", value);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, field_key, value });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to delete custom option";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
