import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { buildDefaultPermissions, getSupabaseAdminClient, mapDbPermRow, PERM_SELECT } from "@/lib/rbac";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({
        authenticated: false,
        user: null,
        permissions: [],
      });
    }

    const supabase = getSupabaseAdminClient();
    const { data: userRow } = await supabase
      .from("admin_users")
      .select(
        "id, name, email, phone, role, department, manager, access_scope, emergency_contact_name, emergency_contact_number, social_links, mfa, status"
      )
      .eq("id", session.userId)
      .single();

    if (!userRow || userRow.status === "Suspended") {
      return NextResponse.json({
        authenticated: false,
        user: null,
        permissions: [],
      });
    }

    let permissions = buildDefaultPermissions(userRow.role);
    const { data: roleRow } = await supabase
      .from("roles")
      .select("id")
      .eq("name", userRow.role)
      .single();

    if (roleRow?.id) {
      const { data: perms } = await supabase
        .from("role_permissions")
        .select(PERM_SELECT)
        .eq("role_id", roleRow.id);
      if (perms && perms.length > 0) {
        permissions = perms.map((p) => mapDbPermRow(p as Record<string, unknown>));
      }
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        phone: userRow.phone ?? "",
        role: userRow.role,
        department: userRow.department ?? "",
        manager: userRow.manager ?? "",
        accessScope: userRow.access_scope ?? "Assigned Clients Only",
        emergencyContactName: userRow.emergency_contact_name ?? "",
        emergencyContactNumber: userRow.emergency_contact_number ?? "",
        socialLinks: Array.isArray(userRow.social_links) ? userRow.social_links : [],
        mfa: Boolean(userRow.mfa),
      },
      permissions,
    });
  } catch {
    return NextResponse.json({
      authenticated: false,
      user: null,
      permissions: [],
    });
  }
}
