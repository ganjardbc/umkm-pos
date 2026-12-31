/** A rupiah input back to whole rupiah, null when empty. The cents of a prefilled amount are dropped, not read as digits. */
export const parseRupiah = (text: string) => {
  const digits = text.split(',')[0].replace(/\D/g, '');
  return digits ? Number(digits) : null;
};

/** Digits only, for rupiah and percent inputs. */
export const toNumber = (text: string) => Number(text.replace(/\D/g, '') || 0);
