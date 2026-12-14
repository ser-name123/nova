import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import {
  DEFAULT_QUOTATION_TEMPLATE_SETTINGS,
  normalizeQuotationTemplateSettings,
} from "@/lib/quotation-settings";

const SETTING_KEY = "quotation_template_config";
const FALLBACK_FIELD_KEY = `app_setting:${SETTING_KEY}`;

export async function GET() {
  const auth = await requirePermission("CRM & Sales", "view");
  if (auth instanceof NextResponse) return auth;

  try {
    const supabase = getSupabaseAdminClient();

    // Try app_settings table first
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", SETTING_KEY)
      .maybeSingle();

    if (!error && data?.value) {
      return NextResponse.json({
        settings: normalizeQuotationTemplateSettings(data.value),
      });
    }

    // Fallback to custom_options if app_settings doesn't exist yet
    const { data: fb } = await supabase
      .from("custom_options")
      .select("value")
      .eq("field_key", FALLBACK_FIELD_KEY)
      .maybeSingle();

    if (fb?.value) {
      try {
        return NextResponse.json({
          settings: normalizeQuotationTemplateSettings(JSON.parse(fb.value)),
        });
      } catch {
        // ignore parse error and return defaults
      }
    }

    return NextResponse.json({ settings: DEFAULT_QUOTATION_TEMPLATE_SETTINGS });
  } catch {
    return NextResponse.json({ settings: DEFAULT_QUOTATION_TEMPLATE_SETTINGS });
  }
}

export async function PUT(req: Request) {
  const auth = await requirePermission("Administration & RBAC", "edit");
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();
    const nextSettings = normalizeQuotationTemplateSettings(body);
    const supabase = getSupabaseAdminClient();

    const { error } = await supabase.from("app_settings").upsert(
      {
        key: SETTING_KEY,
        value: nextSettings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

    if (error) {
      // Fallback to custom_options if app_settings table is not yet migrated
      await supabase
        .from("custom_options")
        .delete()
        .eq("field_key", FALLBACK_FIELD_KEY);
      const { error: fbErr } = await supabase.from("custom_options").insert({
        field_key: FALLBACK_FIELD_KEY,
        value: JSON.stringify(nextSettings),
      });
      if (fbErr) {
        return NextResponse.json({ error: fbErr.message }, { status: 400 });
      }
    }

    return NextResponse.json({ settings: nextSettings });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save quotation settings";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
