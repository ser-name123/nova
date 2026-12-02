import { NextResponse } from "next/server";
import {
  buildDefaultPermissions,
  buildFallbackRoles,
  getSupabaseAdminClient,
  RBAC_MODULES,
  SEED_ROLES,
  type DataScope,
  type PermRow,
  type RoleRecord,
} from "@/lib/rbac";
import { requireAdmin } from "@/lib/api-guard";

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();

    const { data: rolesRows, error: rolesErr } = await supabase
      .from("roles")
      .select("*")
      .order("is_system", { ascending: false })
      .order("created_at", { ascending: true });

    if (rolesErr) {
      if (rolesErr.code === "PGRST205" || rolesErr.code === "42P01") {
        return NextResponse.json({
          needsMigration: true,
          roles: buildFallbackRoles(),
          auditLogs: [],
        });
      }
      return NextResponse.json({ error: rolesErr.message }, { status: 500 });
    }

    // Auto-seed 11 built-in roles on first run if table is empty
    let activeRoles = rolesRows ?? [];
    if (activeRoles.length === 0) {
      const { data: insertedRoles, error: seedErr } = await supabase
        .from("roles")
        .insert(SEED_ROLES)
        .select("*");

      if (seedErr) {
        return NextResponse.json({ error: seedErr.message }, { status: 500 });
      }
      activeRoles = insertedRoles ?? [];

      const permInserts = activeRoles.flatMap((r) =>
        buildDefaultPermissions(r.name).map((p) => ({
          role_id: r.id,
          module: p.module,
          can_view: p.view,
          can_create: p.create,
          can_edit: p.edit,
          can_approve: p.approve,
          can_delete: p.del,
          can_export: p.exp,
        }))
      );
      if (permInserts.length > 0) {
        await supabase.from("role_permissions").insert(permInserts);
      }
      await supabase.from("rbac_audit_logs").insert({
        action: "SYSTEM_SEEDED",
        role_name: "All 11 System Roles",
        actor: "System",
        details: { modules: RBAC_MODULES.length },
      });
    }

    const { data: permsRows } = await supabase.from("role_permissions").select("*");
    const { data: logsRows } = await supabase
      .from("rbac_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(15);

    const permsByRole = new Map<string, PermRow[]>();
    for (const p of permsRows ?? []) {
      const list = permsByRole.get(p.role_id) ?? [];
      list.push({
        module: p.module,
        view: p.can_view,
        create: p.can_create,
        edit: p.can_edit,
        approve: p.can_approve,
        del: p.can_delete,
        exp: p.can_export,
      });
      permsByRole.set(p.role_id, list);
    }

    const roles: RoleRecord[] = activeRoles.map((r) => {
      const existing = permsByRole.get(r.id) ?? [];
      const ordered = RBAC_MODULES.map(
        (m) =>
          existing.find((x) => x.module === m) ?? {
            module: m,
            view: false,
            create: false,
            edit: false,
            approve: false,
            del: false,
            exp: false,
          }
      );
      return {
        id: r.id,
        name: r.name,
        description: r.description,
        is_system: r.is_system,
        data_scope: r.data_scope as DataScope,
        assigned_clients: Array.isArray(r.assigned_clients) ? r.assigned_clients : [],
        can_reveal_secrets: r.can_reveal_secrets,
        is_temporary: r.is_temporary,
        expires_at: r.expires_at,
        permissions: ordered,
      };
    });

    return NextResponse.json({
      needsMigration: false,
      roles,
      auditLogs: logsRows ?? [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const supabase = getSupabaseAdminClient();
    const body = (await req.json()) as {
      name?: string;
      description?: string;
      data_scope?: DataScope;
      assigned_clients?: string[];
      can_reveal_secrets?: boolean;
      is_temporary?: boolean;
      expires_at?: string | null;
      cloneFromRoleId?: string;
    };

    const name = body.name?.trim();
    if (!name) {
      return NextResponse.json({ error: "Role name is required." }, { status: 400 });
    }

    const { data: inserted, error: insertErr } = await supabase
      .from("roles")
      .insert({
        name,
        description: body.description?.trim() || "Custom organization role",
        is_system: false,
        data_scope: body.data_scope ?? "assigned",
        assigned_clients: body.data_scope === "assigned" ? (body.assigned_clients ?? []) : [],
        can_reveal_secrets: Boolean(body.can_reveal_secrets),
        is_temporary: Boolean(body.is_temporary),
        expires_at: body.expires_at || null,
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      return NextResponse.json(
        { error: insertErr?.message || "Failed to create role." },
        { status: 500 }
      );
    }

    let sourcePerms: PermRow[] = RBAC_MODULES.map((m) => ({
      module: m,
      view: false,
      create: false,
      edit: false,
      approve: false,
      del: false,
      exp: false,
    }));

    if (body.cloneFromRoleId) {
      const { data: cloneRows } = await supabase
        .from("role_permissions")
        .select("*")
        .eq("role_id", body.cloneFromRoleId);

      if (cloneRows && cloneRows.length > 0) {
        sourcePerms = RBAC_MODULES.map((m) => {
          const match = cloneRows.find((x) => x.module === m);
          return match
            ? {
                module: m,
                view: match.can_view,
                create: match.can_create,
                edit: match.can_edit,
                approve: match.can_approve,
                del: match.can_delete,
                exp: match.can_export,
              }
            : { module: m, view: false, create: false, edit: false, approve: false, del: false, exp: false };
        });
      }
    }

    await supabase.from("role_permissions").insert(
      sourcePerms.map((p) => ({
        role_id: inserted.id,
        module: p.module,
        can_view: p.view,
        can_create: p.create,
        can_edit: p.edit,
        can_approve: p.approve,
        can_delete: p.del,
        can_export: p.exp,
      }))
    );

    await supabase.from("rbac_audit_logs").insert({
      action: "ROLE_CREATED",
      role_name: name,
      actor: "Super Admin",
      details: { data_scope: body.data_scope ?? "assigned", cloned: Boolean(body.cloneFromRoleId) },
    });

    return NextResponse.json({ id: inserted.id, name }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create role";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
