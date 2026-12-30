import { router } from 'expo-router';
import { useState } from 'react';

import { showAlert } from '../../../components/ConfirmDialog';
import { useAuth } from '../../../helpers/auth';
import { READ } from '../../transaction/services/rbac';
import * as cart from '../helpers/cart';
import { useCart } from '../stores/cart-context';

/** Sending the cart, shared by the cart and payment screens. */
export function useCheckout() {
  const { outlet } = useAuth();
  const { checkout, addToOrder } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (send: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await send();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const openOrder = (id: string) => {
    router.dismissTo('/cashier');
    if (outlet?.permissions.includes(READ)) router.push(`/transaction/${id}`);
    else showAlert({ title: 'Pesanan tersimpan', tone: 'success' });
  };

  const pay = (how: cart.PaymentMethod | 'pending', received = 0) =>
    run(async () => {
      const sale = await checkout(how, received);
      if (!sale) return;
      // A retried order comes back through here too, so look at what was recorded.
      if (sale.payment_method === 'pending') openOrder(sale.id);
      else {
        router.dismissTo('/cashier');
        router.push('/receipt');
      }
    });

  const add = () =>
    run(async () => {
      const id = await addToOrder();
      if (id) openOrder(id);
    });

  return { busy, error, pay, add };
}
