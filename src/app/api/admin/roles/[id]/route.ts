import { NextResponse } from "next/server";
import { getSupabaseAdminClient, type DataScope, type PermRow } from "@/lib/rbac";
import { requireAdmin } from "@/lib/api-guard";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const supabase = getSupabaseAdminClient();
    const body = (await req.json()) as {
      description?: string;
      data_scope?: DataScope;
      assigned_clients?: string[];
      can_reveal_secrets?: boolean;
      is_temporary?: boolean;
      expires_at?: string | null;
      permissions: PermRow[];
    };

    const { data: updatedRole, error: roleErr } = await supabase
      .from("roles")
      .update({
        description: body.description,
        data_scope: body.data_scope,
        assigned_clients:
          body.data_scope === "assigned" ? (body.assigned_clients ?? []) : [],
        can_reveal_secrets: body.can_reveal_secrets,
        is_temporary: body.is_temporary,
        expires_at: body.expires_at ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("name")
      .single();

    if (roleErr || !updatedRole) {
      return NextResponse.json(
        { error: roleErr?.message || "Role not found." },
        { status: 404 }
      );
    }

    const permRows = (body.permissions ?? []).map((p) => ({
      role_id: id,
      module: p.module,
      can_view: p.view,
      can_create: p.create,
      can_edit: p.edit,
      can_approve: p.approve,
      can_delete: p.del,
      can_export: p.exp,
    }));

    const { error: permErr } = await supabase
      .from("role_permissions")
      .upsert(permRows, { onConflict: "role_id,module" });

    if (permErr) {
      return NextResponse.json({ error: permErr.message }, { status: 500 });
    }

    const grantTotal = (body.permissions ?? []).reduce(
      (sum, r) =>
        sum + [r.view, r.create, r.edit, r.approve, r.del, r.exp].filter(Boolean).length,
      0
    );

    await supabase.from("rbac_audit_logs").insert({
      action: "PERMISSIONS_UPDATED",
      role_name: updatedRole.name,
      actor: "Super Admin",
      details: { grants: grantTotal, data_scope: body.data_scope },
    });

    return NextResponse.json({ ok: true, roleName: updatedRole.name });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update role";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const { id } = await params;
    const supabase = getSupabaseAdminClient();

    const { data: role, error: fetchErr } = await supabase
      .from("roles")
      .select("name, is_system")
      .eq("id", id)
      .single();

    if (fetchErr || !role) {
      return NextResponse.json({ error: "Role not found." }, { status: 404 });
    }
    if (role.is_system) {
      return NextResponse.json(
        { error: `Built-in system role "${role.name}" cannot be deleted.` },
        { status: 403 }
      );
    }

    const { error: delErr } = await supabase.from("roles").delete().eq("id", id);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    await supabase.from("rbac_audit_logs").insert({
      action: "ROLE_DELETED",
      role_name: role.name,
      actor: "Super Admin",
      details: { id },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete role";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
