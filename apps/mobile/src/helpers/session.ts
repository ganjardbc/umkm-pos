// Pure login/permission rules; no React Native imports so session.check.ts can run in Node.
export type Outlet = { id: string; name: string; role: string; permissions: string[] };

export type RbacEntry = {
  outlet: { id: string; name: string };
  role: { name: string; permissions?: { code: string }[] };
};

/** A row of GET /rbac/users/:userId/roles, which names things differently from the login response. */
export type UserRoleRow = {
  outlets: { id: string; name: string };
  roles: { name: string; role_permissions?: { permissions: { code: string } }[] };
};

export const fromUserRole = ({ outlets, roles }: UserRoleRow): RbacEntry => ({
  outlet: { id: outlets.id, name: outlets.name },
  role: { name: roles.name, permissions: (roles.role_permissions ?? []).map((rp) => rp.permissions) },
});

/** One entry per outlet: several roles at the same outlet add up. */
export function toOutlets(rbac: RbacEntry[]): Outlet[] {
  const byId = new Map<string, Outlet>();
  for (const { outlet, role } of rbac) {
    const codes = (role.permissions ?? []).map((p) => p.code);
    const seen = byId.get(outlet.id);
    byId.set(outlet.id, {
      id: outlet.id,
      name: outlet.name,
      role: seen ? `${seen.role}, ${role.name}` : role.name,
      permissions: [...new Set([...(seen?.permissions ?? []), ...codes])],
    });
  }
  return [...byId.values()];
}

export function isOlder(current: string, minimum: string): boolean {
  const a = current.split('.').map(Number);
  const b = minimum.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff) return diff < 0;
  }
  return false;
}
