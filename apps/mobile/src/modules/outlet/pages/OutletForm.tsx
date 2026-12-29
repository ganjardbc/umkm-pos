import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '../../../components/Button';
import { ChoiceRow } from '../../../components/ChoiceRow';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { lostAnswer } from '../../../services/api';
import { slugify } from '../../products/helpers/form';
import { outletBody, outletError, type OutletValues } from '../helpers/form';

type Detail = Partial<Record<'location' | 'guest_session_secret' | 'auto_close_time', string | null>> & {
  name: string;
  is_active: boolean;
  shift_required?: boolean;
  cash_out_daily_limit?: string | number | null;
};

const EMPTY: OutletValues = { name: '', location: '', guest_session_secret: '', is_active: true, shift_required: true, cash_out_daily_limit: null, auto_close_time: '' };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** /outlet/new and /outlet/edit/[id]. The logo is changed on the detail page. */
export default function OutletForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { request, refreshOutlets } = useAuth();
  const [values, setValues] = useState<OutletValues | null>(id ? null : EMPTY);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (!id) return;
    setLoadError('');
    request<Detail>(`/outlets/${id}`)
      .then((o) =>
        setValues({
          name: o.name,
          location: o.location ?? '',
          guest_session_secret: o.guest_session_secret ?? '',
          is_active: o.is_active,
          shift_required: o.shift_required !== false,
          cash_out_daily_limit: o.cash_out_daily_limit == null ? null : Number(o.cash_out_daily_limit),
          auto_close_time: o.auto_close_time ?? '',
        }),
      )
      .catch((e) => setLoadError(message(e)));
  };

  useEffect(load, [id]);

  const set = (change: Partial<OutletValues>) => setValues((v) => v && { ...v, ...change });
  const ready = !!values?.name.trim() && !!values.location.trim();

  const save = async () => {
    if (!values) return;
    const slug = slugify(values.name);
    if (!id && !slug) return setError('Nama outlet harus berisi huruf atau angka.');
    const invalid = outletError(values);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError('');
    try {
      if (id) {
        await request(`/outlets/${id}`, { method: 'PATCH', body: outletBody(values, true) });
        // The switcher keeps outlet names; a failure only leaves the old name until next launch.
        await refreshOutlets().catch(() => {});
        router.back();
      } else {
        const created = await request<{ id: string }>('/outlets', { method: 'POST', body: { ...outletBody(values, false), slug } });
        router.replace(`/outlet/${created.id}`);
      }
    } catch (e) {
      // A repeated name is refused by the API, so trying again is safe.
      setError(!id && lostAnswer(e) ? 'Jawaban server tidak diterima. Cek daftar outlet: outlet mungkin sudah tersimpan.' : message(e));
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen title={id ? 'Ubah Outlet' : 'Tambah Outlet'} footer={values && <Button title="Simpan" disabled={busy || !ready} onPress={save} />}>
        {!!loadError && <ErrorRetry message={`Gagal memuat. ${loadError}`} onRetry={load} />}
        {!values && !loadError && <Loading />}
        {values && (
          <>
            <Field label="Nama outlet" autoCorrect={false} maxLength={150} value={values.name} onChangeText={(name) => set({ name })} />
            <Field label="Lokasi" autoCorrect={false} multiline value={values.location} onChangeText={(location) => set({ location })} />
            <Field label="Kode rahasia pelanggan (menu QR)" autoCapitalize="characters" autoCorrect={false} maxLength={50} value={values.guest_session_secret} onChangeText={(guest_session_secret) => set({ guest_session_secret })} />
            <ChoiceRow multiple checked={values.is_active} onPress={() => set({ is_active: !values.is_active })} hint="Outlet nonaktif tidak bisa dipakai berjualan.">Outlet aktif</ChoiceRow>
            <ChoiceRow multiple checked={values.shift_required} onPress={() => set({ shift_required: !values.shift_required })} hint="Bila dimatikan, kasir langsung berjualan dan kas tidak dicatat.">Wajibkan buka/tutup kasir</ChoiceRow>
            <Field
              label="Batas kas keluar harian (kosong = tanpa batas)"
              keyboardType="number-pad"
              maxLength={18}
              placeholder="Rp0"
              value={values.cash_out_daily_limit === null ? '' : rupiah(values.cash_out_daily_limit)}
              onChangeText={(text) => {
                const d = text.replace(/\D/g, '');
                set({ cash_out_daily_limit: d ? Number(d) : null });
              }}
            />
            <Field label="Tutup kasir otomatis (HH:mm, kosong = mati)" keyboardType="numbers-and-punctuation" maxLength={5} placeholder="mis. 23:00" value={values.auto_close_time} onChangeText={(auto_close_time) => set({ auto_close_time })} />
            {!!error && <ErrorText assertive>{error}</ErrorText>}
          </>
        )}
      </Screen>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
    </View>
  );
}
