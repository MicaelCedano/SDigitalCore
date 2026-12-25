import React, { useCallback, useRef, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, useUI } from '../design-system/ui';
import { errorText } from '../services/native';

/** Carga al entrar en la pantalla y conserva los datos mientras actualiza. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const reload = useCallback(async () => {
    const id = ++generation.current;
    setBusy(true);
    setError('');
    try {
      const value = await load();
      if (generation.current === id) setData(value);
    } catch (err) {
      if (generation.current === id) setError(errorText(err));
    } finally {
      if (generation.current === id) setBusy(false);
    }
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return { data, busy, error, reload };
}

export function ErrorBox({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  const { s } = useUI();
  if (!message) return null;
  return (
    <>
      <Text accessibilityRole="alert" style={s.error}>
        {message}
      </Text>
      {retry ? <Button label="Reintentar" secondary onPress={retry} /> : null}
    </>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { s, c } = useUI();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        minHeight: 40,
        justifyContent: 'center',
        paddingHorizontal: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: active ? c.primary : c.border,
        backgroundColor: active ? c.soft : c.surface,
      }}>
      <Text style={[s.label, active ? { color: c.primary } : null]}>
        {label}
      </Text>
    </Pressable>
  );
}
