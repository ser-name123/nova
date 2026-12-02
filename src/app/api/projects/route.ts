import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/rbac";
import { requirePermission } from "@/lib/api-guard";
import { projectToRow, rowToProject, SEED_PROJECTS, type ProjectRecord } from "@/lib/projects";

export async function GET() {
  const auth = await requirePermission("Projects & Tasks", "view");
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();
    const { data: existing, error } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if ((existing?.length ?? 0) === 0) {
      await supabase
        .from("projects")
        .upsert(SEED_PROJECTS.map((p) => projectToRow(p)), { onConflict: "id" });

      const { data: seeded } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });

      return NextResponse.json({
        projects: (seeded ?? []).map((r) => rowToProject(r as Record<string, unknown>)),
      });
    }

    return NextResponse.json({
      projects: (existing ?? []).map((r) => rowToProject(r as Record<string, unknown>)),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch projects";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requirePermission("Projects & Tasks", "create");
  if (auth instanceof NextResponse) return auth;
  try {
    const body = (await req.json()) as Partial<ProjectRecord>;
    if (!body.title?.trim() || !body.client?.trim()) {
      return NextResponse.json(
        { error: "Project title and client are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const row = projectToRow({
      ...body,
      id: body.id || `PRJ-${Date.now().toString().slice(-4)}`,
    });

    const { data, error } = await supabase
      .from("projects")
      .insert(row)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      project: rowToProject(data as Record<string, unknown>),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create project";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
