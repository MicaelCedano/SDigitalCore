import React, { useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LucideIcon } from 'lucide-react-native';
import { ACCENT, Button, IconBox, MONO, useUI } from '../design-system/ui';

export type DialogOptions = {
  icon: LucideIcon;
  tone?: 'primary' | 'success' | 'danger' | 'warning';
  title: string;
  message?: string;
  /** Datos que se confirman; los vacíos no se muestran. */
  rows?: { label: string; value?: string | null }[];
  /** Importe, destacado encima de los datos. */
  amount?: string;
  confirm: { label: string; onPress?: () => void };
  /** Sin este texto solo hay un botón. */
  cancel?: string;
};

const COLOR = {
  primary: ACCENT.indigo,
  success: ACCENT.emerald,
  danger: ACCENT.rose,
  warning: ACCENT.amber,
};

let current: DialogOptions | null = null;
const listeners = new Set<() => void>();
const set = (next: DialogOptions | null) => {
  current = next;
  listeners.forEach(listener => listener());
};

/** Mensajes de la app; sustituye a la alerta gris de Android. */
export const dialog = {
  show: (options: DialogOptions) => set(options),
  close: () => set(null),
  get: () => current,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** Se monta una sola vez, en App.tsx. Mismo diseño que ConfirmDialog de la web. */
export function DialogHost() {
  const { s, c, tone: accent } = useUI();
  const insets = useSafeAreaInsets();
  const open = useSyncExternalStore(dialog.subscribe, dialog.get);
  if (!open) return null;
  const tone = open.tone ?? 'primary';
  const rows = (open.rows ?? []).filter(row => row.value);

  function confirm() {
    // Un segundo toque sobre el mismo cuadro no repite la acción.
    if (dialog.get() !== open) return;
    dialog.close();
    open?.confirm.onPress?.();
  }

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={dialog.close}>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 20,
          backgroundColor: 'rgba(2,6,24,0.65)',
        }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar mensaje"
          onPress={dialog.close}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
        />
        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 420,
            maxHeight: '100%',
            borderRadius: 24,
            overflow: 'hidden',
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            elevation: 16,
          }}>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 22, gap: 14 }}>
            <IconBox icon={open.icon} color={COLOR[tone]} size={48} />
            <View style={{ gap: 6 }}>
              <Text accessibilityRole="header" style={[s.title, { fontSize: 19, lineHeight: 25 }]}>
                {open.title}
              </Text>
              {open.message ? <Text style={[s.body, { color: c.muted }]}>{open.message}</Text> : null}
            </View>
            {open.amount || rows.length ? (
              <View style={{ borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.subtle, paddingHorizontal: 14 }}>
                {open.amount ? (
                  <View style={{ paddingVertical: 12, gap: 2 }}>
                    <Text style={s.label}>Monto</Text>
                    <Text style={{ fontFamily: MONO, fontSize: 24, fontWeight: '700', color: accent(COLOR[tone]) }}>{open.amount}</Text>
                  </View>
                ) : null}
                {rows.map((row, index) => (
                  <View
                    key={row.label}
                    style={[
                      s.between,
                      { alignItems: 'flex-start', paddingVertical: 10, borderTopWidth: index || open.amount ? 1 : 0, borderColor: c.border },
                    ]}>
                    <Text style={[s.subtitle, { flexShrink: 0 }]}>{row.label}</Text>
                    <Text style={[s.body, { flexShrink: 1, textAlign: 'right', fontWeight: '600' }]}>{row.value}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap-reverse',
              gap: 10,
              padding: 16,
              borderTopWidth: 1,
              borderColor: c.border,
              backgroundColor: c.subtle,
            }}>
            {open.cancel ? (
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Button label={open.cancel} secondary onPress={dialog.close} />
              </View>
            ) : null}
            <View style={{ flexGrow: 1, flexBasis: 120 }}>
              <Button label={open.confirm.label} danger={tone === 'danger'} success={tone === 'success'} onPress={confirm} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
