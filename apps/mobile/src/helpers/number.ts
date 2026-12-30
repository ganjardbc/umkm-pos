/** Digits only, for rupiah and percent inputs. */
export const toNumber = (text: string) => Number(text.replace(/\D/g, '') || 0);
