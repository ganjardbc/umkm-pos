import { useState } from 'react';

import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import type { Product } from '../../cashier/helpers/cart';
import { AdjustSheet } from '../components/AdjustSheet';

/** The adjust sheet and its recovery, for any list of products. Render `sheet` once on the page. */
export function useStockAdjust(setStock: (id: string, stock: number) => void, reload: () => void) {
  const { outlet, request } = useAuth();
  const [notice, setNotice] = useState('');
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const [checking, setChecking] = useState(false);

  // Show what the server really holds before the user can try again.
  const recheck = async (product: Product) => {
    setAdjusting(null);
    const lost = 'Jawaban server tidak diterima.';
    setChecking(true);
    try {
      const { stock_qty } = await request<Product>(`/products/${product.id}?outlet_id=${outlet?.id}`);
      setStock(product.id, stock_qty);
      setNotice(`${lost} Stok ${product.name} sekarang ${stock_qty}. Cek dulu sebelum mengulang.`);
    } catch {
      setNotice(`${lost} Cek stok ${product.name} dulu sebelum mengulang.`);
      reload();
    }
    setChecking(false);
  };

  const adjust = (product: Product) => {
    setNotice('');
    setAdjusting(product);
  };

  const sheet = (
    <>
      <LoadingOverlay visible={checking} label="Memeriksa stok..." />
      {adjusting && (
        <AdjustSheet
          product={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={(stock) => {
            setStock(adjusting.id, stock);
            setAdjusting(null);
          }}
          onUnknown={() => recheck(adjusting)}
        />
      )}
    </>
  );

  return { adjust, notice, sheet };
}
