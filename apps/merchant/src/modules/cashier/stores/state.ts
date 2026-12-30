import { getOutlet, getUser } from '@/helpers/auth.ts';
import {
  cartStorageKey,
  parseStoredCart,
  type CartItem,
  type CartOption,
  type PendingCheckoutPayload,
} from '../helpers/cart';

export type { CartItem, CartOption, PendingCheckoutPayload };

const readInitialCart = () => {
  const key = cartStorageKey(getUser()?.id, getOutlet()?.id);
  if (!key) {
    return { storageKey: null, items: [] as CartItem[], pendingCheckout: null as PendingCheckoutPayload | null };
  }
  try {
    const stored = parseStoredCart(localStorage.getItem(key));
    return { storageKey: key, items: stored.items, pendingCheckout: stored.pendingCheckout };
  } catch {
    return { storageKey: key, items: [] as CartItem[], pendingCheckout: null as PendingCheckoutPayload | null };
  }
};

export function state() {
  const initial = readInitialCart();
  return {
    storageKey: initial.storageKey as string | null,
    cartItems: initial.items as CartItem[],
    pendingCheckout: initial.pendingCheckout as PendingCheckoutPayload | null,
  };
}
