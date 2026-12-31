import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Loading } from '../../../components/Loading';
import { ErrorText } from '../../../components/ErrorText';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { toNumber } from '../../../helpers/number';
import { lostAnswer } from '../../../services/api';
import { useDrawer } from '../hooks/useDrawer';
import { DrawerSelect } from './DrawerSelect';
import { OpeningCashCard } from './OpeningCashCard';

/** `onDone` runs when the drawer is open, or when it may be (lost answer). */
export function OpenSessionSheet(props: { onDone: () => void; onClose: () => void }) {
  const { outlet, request } = useAuth();
  const { drawer, error: loadError, reload, choose } = useDrawer();
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const suggested = drawer?.suggested ?? null;

  useEffect(() => {
    // Each drawer has its own figure; a typed amount is not replaced.
    if (suggested !== null) setCash((typed) => typed || String(Math.max(0, Math.round(suggested))));
  }, [suggested]);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await request('/cash-sessions', {
        method: 'POST',
        body: { outlet_id: outlet?.id, opening_cash: toNumber(cash), ...(drawer?.drawerId && { wallet_id: drawer.drawerId }) },
      });
      props.onDone();
    } catch (e) {
      // It may be open after all: the page shows what the server holds.
      if (lostAnswer(e)) return props.onDone();
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Buka Kasir"
      subtitle={outlet?.name}
      busy={busy}
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={props.onClose} style={styles.flexBtn} />
          <Button title="Buka Kasir" disabled={busy || cash === '' || !drawer || drawer.needsDrawer || !!drawer.session} onPress={save} style={styles.flexBtn} />
        </View>
      }
    >
      {!!loadError && <ErrorRetry message={loadError} onRetry={reload} />}
      {!drawer && !loadError && <Loading />}
      {drawer && (
        <DrawerSelect
          drawer={drawer}
          onChange={(walletId) => {
            setCash('');
            choose(walletId);
          }}
        />
      )}
      {!!drawer?.session && <AlertInfo severity="info" icon="lockOpen" description="Kasir di laci ini sudah dibuka." />}
      {drawer?.previousUncounted && (
        <AlertInfo severity="warn" icon="warning" title="Sesi sebelumnya belum dihitung" description="Hitung uang di laci sebelum membuka kasir." />
      )}
      <OpeningCashCard outletName={outlet?.name} value={cash} suggested={suggested} onChange={setCash} />
      {!!error && <ErrorText>{error}</ErrorText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
