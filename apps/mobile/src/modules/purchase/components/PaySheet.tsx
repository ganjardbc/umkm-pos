import { useEffect, useState } from 'react';

import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { FormFooter } from '../../../components/FormFooter';
import { InfoRow } from '../../../components/InfoRow';
import { MoneyField } from '../../../components/MoneyField';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { retryMessage, useClientRef } from '../../../helpers/useClientRef';
import { common } from '../../../styles/common';
import { occurredAt } from '../../wallet/helpers/categories';
import { getBalances, type Wallet } from '../../wallet/services/api';
import type { PurchaseDetail } from '../services/api';
import { PaymentFields } from './PaymentFields';

type Paid = PurchaseDetail & { wallet_negative: boolean };

/** Pays off (part of) a debt. */
export function PaySheet(props: {
  purchase: PurchaseDetail;
  onSaved: (purchase: PurchaseDetail, notice: string) => void;
  onClose: () => void;
}) {
  const { outlet, request } = useAuth();
  const { purchase } = props;
  const clientRef = useClientRef();
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [walletId, setWalletId] = useState('');
  const [amount, setAmount] = useState<number | null>(purchase.debt);
  const [date, setDate] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [walletError, setWalletError] = useState('');

  const loadWallets = () => {
    setWalletError('');
    getBalances(request, outlet?.id ?? '').then(setWallets).catch((e) => setWalletError(e instanceof Error ? e.message : String(e)));
  };
  useEffect(loadWallets, []);

  const tooMuch = !!amount && amount > purchase.debt;

  const save = async () => {
    setBusy(true);
    setError('');
    const cash = wallets.find((w) => w.id === walletId)?.type === 'cash';
    const body = { wallet_id: walletId, amount, occurred_at: occurredAt(date, cash) };
    try {
      const paid = await request<Paid>(`/purchases/${purchase.id}/payments`, {
        method: 'POST',
        body: { ...body, client_ref: clientRef(body) },
      });
      props.onSaved(paid, paid.wallet_negative ? 'Pembayaran tersimpan. Saldonya sekarang minus.' : 'Pembayaran tersimpan.');
    } catch (e) {
      setError(retryMessage(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Bayar Utang"
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={<FormFooter title="Bayar" busy={busy} disabled={!amount || tooMuch || !walletId} onCancel={props.onClose} onSubmit={save} />}
    >
      <InfoRow label="Sisa utang" value={rupiah(purchase.debt)} valueStyle={common.bold} />
      <MoneyField label="Jumlah dibayar" value={amount} onChange={setAmount} error={tooMuch ? 'Melebihi sisa utang.' : undefined} />
      {!!walletError && <ErrorRetry message={`Laci dan rekening gagal dimuat. ${walletError}`} onRetry={loadWallets} />}
      <PaymentFields wallets={wallets} walletId={walletId} onWallet={setWalletId} date={date} onDate={setDate} amount={amount ?? 0} />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
