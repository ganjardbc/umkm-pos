export type UserValues = { username: string; name: string; email: string; password: string; is_active: boolean };

/** The API's rules, checked here so the message is in Indonesian. Username and password are set on create only. */
export function userError(v: UserValues, editing: boolean) {
  if (!editing && !/^[a-zA-Z0-9_]+$/.test(v.username)) return 'Username hanya boleh huruf, angka, dan _.';
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) return 'Format email tidak valid.';
  if (!editing && v.password.length < 6) return 'Password minimal 6 karakter.';
  return '';
}

/** The platform's role: tenants never hand it out. */
export const assignable = <T extends { name: string }>(roles: T[]) => roles.filter((r) => r.name !== 'admin');
