/** The API's rules, checked here so the message is in Indonesian. */
export function passwordError(current: string, next: string, confirm: string) {
  if (next.length < 8 || !/[A-Z]/.test(next) || !/[a-z]/.test(next) || !/\d/.test(next)) {
    return 'Kata sandi minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.';
  }
  if (next === current) return 'Kata sandi baru harus berbeda dari kata sandi saat ini.';
  if (next !== confirm) return 'Konfirmasi kata sandi tidak cocok.';
  return '';
}

export function pinError(pin: string, confirm: string) {
  if (!/^\d{6}$/.test(pin)) return 'PIN harus 6 digit angka.';
  if (pin !== confirm) return 'Konfirmasi PIN tidak cocok.';
  return '';
}
