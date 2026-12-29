import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../../../components/Button';
import { ErrorText } from '../../../components/ErrorText';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { toNumber } from '../../../helpers/number';
import { lostAnswer } from '../../../services/api';
import { lastClosingCash } from '../services/api';
import { OpeningCashCard } from './OpeningCashCard';

/** `onDone` runs when the shift is open, or when it may be (lost answer). */
export function OpenShiftSheet(props: { onDone: () => void; onClose: () => void }) {
  const { outlet, request } = useAuth();
  const [cash, setCash] = useState('');
  const [suggested, setSuggested] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!outlet) return;
    lastClosingCash(request, outlet.id).then((last) => {
      if (last === null) return;
      setSuggested(last);
      setCash((typed) => typed || String(Math.round(last)));
    });
  }, []);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await request('/shifts', { method: 'POST', body: { outlet_id: outlet?.id, opening_cash: toNumber(cash) } });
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
          <Button title="Buka Kasir" disabled={busy || cash === ''} onPress={save} style={styles.flexBtn} />
        </View>
      }
    >
      <OpeningCashCard outletName={outlet?.name} value={cash} suggested={suggested} onChange={setCash} />
      {!!error && <ErrorText>{error}</ErrorText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
