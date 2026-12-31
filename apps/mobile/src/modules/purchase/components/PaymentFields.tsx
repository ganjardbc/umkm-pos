import { AlertInfo } from '../../../components/AlertInfo';
import { DateField } from '../../../components/DateField';
import { SelectField } from '../../../components/SelectField';
import { rupiah } from '../../../helpers/format';
import type { Wallet } from '../../wallet/services/api';

/** Which drawer or account pays, and when. */
export function PaymentFields(props: {
  wallets: Wallet[];
  walletId: string;
  onWallet: (id: string) => void;
  date: Date;
  onDate: (date: Date) => void;
  amount: number;
}) {
  const wallet = props.wallets.find((w) => w.id === props.walletId);
  return (
    <>
      <SelectField
        title="Dibayar dari"
        placeholder="Pilih laci atau rekening"
        items={props.wallets.map((w) => ({ id: w.id, label: w.name, hint: rupiah(w.balance) }))}
        value={props.walletId}
        onChange={props.onWallet}
      />
      {/* The API refuses to backdate a cash drawer. */}
      {!!wallet && wallet.type !== 'cash' && <DateField showLabel title="Tanggal bayar" value={props.date} onChange={props.onDate} />}
      {!!wallet && props.amount > wallet.balance && (
        <AlertInfo severity="warn" icon="warning" description={`Saldo ${wallet.name} akan minus. Laci kasir bisa menolak pembayaran ini.`} />
      )}
    </>
  );
}
