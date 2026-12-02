"use client";

/**
 * Client-side RBAC: a context that carries the logged-in user + their
 * permission matrix, plus hooks/components to gate UI by module + action.
 *
 * The server API routes (src/lib/api-guard.ts) enforce the same rules, so this
 * is UX only — hiding a button is never the sole protection.
 */
import { createContext, useContext } from "react";
import type { PermRow } from "@/lib/rbac";
import { getRequiredModuleForPath } from "@/lib/rbac-routes";

export type PermAction = "view" | "create" | "edit" | "approve" | "del" | "exp";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
};

type PermissionsValue = {
  user: AuthUser | null;
  permissions: PermRow[];
  ready: boolean;
};

const PermissionsContext = createContext<PermissionsValue>({
  user: null,
  permissions: [],
  ready: false,
});

export const PermissionsProvider = PermissionsContext.Provider;

const SUPER_ROLES = new Set(["Super Admin", "Director"]);

export function usePermissions() {
  const { user, permissions, ready } = useContext(PermissionsContext);
  const isSuper = Boolean(user && SUPER_ROLES.has(user.role));

  function can(module: string | null, action: PermAction): boolean {
    if (!user) return false;
    if (isSuper) return true;
    if (!module) return true; // general pages (dashboard, calendar…) are open to all staff
    return Boolean(permissions.find((p) => p.module === module)?.[action]);
  }

  function canForPath(pathname: string, action: PermAction = "view"): boolean {
    return can(getRequiredModuleForPath(pathname), action);
  }

  return {
    user,
    role: user?.role ?? null,
    permissions,
    ready,
    isSuper,
    can,
    canForPath,
    /** Convenience flags scoped to a single module. */
    forModule(module: string | null) {
      return {
        view: can(module, "view"),
        create: can(module, "create"),
        edit: can(module, "edit"),
        approve: can(module, "approve"),
        del: can(module, "del"),
        exp: can(module, "exp"),
      };
    },
  };
}

/**
 * Renders children only when the current role may perform `action` on `module`.
 * Pass `module={null}` for staff-general areas. Optional `fallback`.
 */
export function Can({
  module,
  action = "view",
  children,
  fallback = null,
}: {
  module: string | null;
  action?: PermAction;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { can } = usePermissions();
  return <>{can(module, action) ? children : fallback}</>;
}
