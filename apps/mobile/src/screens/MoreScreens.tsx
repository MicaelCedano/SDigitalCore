import React, { useEffect, useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bell, LogOut, Moon, RotateCcw, ShieldCheck, Smartphone, Sun } from 'lucide-react-native';
import {
  Button,
  Card,
  Row,
  Screen,
  Skeleton,
  useUI,
} from '../design-system/ui';
import { ModuleDirectory } from './WorkspaceScreens';
import { core, errorText, existingAppUrl } from '../services/native';
import { useApp } from '../state/AppContext';
import type { RootRoutes } from '../navigation/types';

function openExisting(path: string) {
  void Linking.openURL(existingAppUrl(path)).catch(() =>
    Alert.alert('No se pudo abrir', 'Revisa el navegador de tu teléfono.'),
  );
}

export function MoreScreen() {
  const { s, c } = useUI();
  const { mode, user, preferences, setTheme, leave, resetDemo } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const [busy, setBusy] = useState(false);
  async function exit() {
    setBusy(true);
    try {
      await leave();
    } catch (err) {
      Alert.alert('Cerrar sesión', errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen
      title="Tu espacio"
      eyebrow="Más opciones"
      subtitle="Módulos, apariencia y tu cuenta."
    >
      <Card>
        <Row
          icon={mode === 'demo' ? Smartphone : ShieldCheck}
          title={user?.name || 'Mi cuenta'}
          subtitle={
            mode === 'demo' ? 'Explorando con datos de ejemplo' : user?.email
          }
        />
        <View style={s.divider} />
        <Row
          icon={Bell}
          title="Notificaciones"
          subtitle="Avisos y actividad reciente"
          onPress={() => navigation.navigate('Notifications')}
        />
      </Card>
      <Text style={s.heading}>A tu manera</Text>
      <Card>
        <Row
          icon={preferences.theme === 'dark' ? Moon : Sun}
          title="Apariencia"
          subtitle="Elige cómo quieres ver la aplicación"
        />
        <View style={s.row}>
          {(
            [
              { key: 'light', label: 'Claro' },
              { key: 'dark', label: 'Oscuro' },
              { key: 'system', label: 'Sistema' },
            ] as const
          ).map(theme => (
            <View key={theme.key} style={s.flex}>
              <Button
                label={theme.label}
                secondary={preferences.theme !== theme.key}
                onPress={() => {
                  void setTheme(theme.key).catch(err =>
                    Alert.alert('Apariencia', errorText(err)),
                  );
                }}
              />
            </View>
          ))}
        </View>
      </Card>
      <View style={s.between}>
        <Text style={s.heading}>Módulos del sistema</Text>
        <Text style={s.small}>SDigitalCore</Text>
      </View>
      <ModuleDirectory />
      {mode === 'demo' ? (
        <Button
          label="Reiniciar borradores demo"
          icon={RotateCcw}
          secondary
          onPress={() =>
            Alert.alert(
              'Reiniciar demo',
              'Se quitarán los borradores de ejemplo de este teléfono. No afecta datos reales.',
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Reiniciar',
                  style: 'destructive',
                  onPress: () => {
                    void resetDemo().catch(err =>
                      Alert.alert('No se pudo reiniciar', errorText(err)),
                    );
                  },
                },
              ],
            )
          }
        />
      ) : null}
      <Button
        label={mode === 'demo' ? 'Salir del modo demo' : 'Cerrar sesión'}
        secondary
        icon={LogOut}
        loading={busy}
        onPress={() => void exit()}
      />
      <Text style={[s.small, { textAlign: 'center', color: c.muted }]}>
        SDigitalCore V2 · 2.0.0-preview.8
        {mode === 'live' ? '\nConexión: sdigitalcore.vercel.app' : ''}
      </Text>
    </Screen>
  );
}

type Notification = {
  id: string;
  title: string;
  description: string;
  href: string;
};
export function NotificationsScreen() {
  const { s, c } = useUI();
  const { mode } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const [items, setItems] = useState<Notification[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setBusy(true);
    setError('');
    const request =
      mode === 'demo'
        ? Promise.resolve({
            notifications: [
              {
                id: 'demo-qc',
                title: 'Tienes equipos por revisar',
                description:
                  'Aviso de ejemplo · Abre Mi trabajo para probar una revisión.',
                href: '/qc',
              },
            ],
          })
        : core
            .notifications()
            .then(raw => JSON.parse(raw) as { notifications: Notification[] });
    void request
      .then(data => {
        if (!Array.isArray(data.notifications))
          throw new Error('No se pudieron interpretar los avisos.');
        if (current)
          setItems(
            data.notifications.filter(
              item =>
                typeof item.id === 'string' &&
                typeof item.title === 'string' &&
                typeof item.description === 'string' &&
                typeof item.href === 'string',
            ),
          );
      })
      .catch(err => {
        if (current) setError(errorText(err));
      })
      .finally(() => {
        if (current) setBusy(false);
      });
    return () => {
      current = false;
    };
  }, [mode, attempt]);
  return (
    <Screen
      title="Notificaciones"
      eyebrow="Tu actividad"
      back={() => navigation.goBack()}
    >
      {busy ? <Skeleton /> : null}
      {error ? (
        <>
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
          <Button
            label="Reintentar"
            secondary
            onPress={() => setAttempt(value => value + 1)}
          />
        </>
      ) : null}
      {!busy && !error && !items.length ? (
        <Card>
          <Bell color={c.primary} size={30} />
          <Text style={s.heading}>Todo al día</Text>
          <Text style={s.subtitle}>
            No hay avisos disponibles para tu cuenta en esta consulta.
          </Text>
        </Card>
      ) : (
        items.map(item => (
          <Card key={item.id}>
            <Row icon={Bell} title={item.title} subtitle={item.description} />
            <Button
              label={
                mode === 'demo'
                  ? 'Ver mi trabajo demo'
                  : 'Abrir en SDigitalCore actual'
              }
              secondary
              onPress={() =>
                mode === 'demo'
                  ? navigation.navigate('Tabs', { screen: 'Trabajo' })
                  : openExisting(item.href)
              }
            />
          </Card>
        ))
      )}
    </Screen>
  );
}
