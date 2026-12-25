import React, { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Button, Card, Screen, useUI } from '../design-system/ui';
import { Chip, ErrorBox } from '../components/common';
import { native } from '../native';
import { errorText } from '../services/native';
import { useApp, type Theme } from '../state/AppContext';

const THEMES: [Theme, string][] = [
  ['system', 'Del teléfono'],
  ['light', 'Claro'],
  ['dark', 'Oscuro'],
];

export function AccountScreen() {
  const { s } = useUI();
  const app = useApp();
  const navigation = useNavigation();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function check() {
    setBusy(true);
    setError('');
    const found = await app.checkUpdate();
    setNotice(found ? '' : 'No encontramos una versión más nueva.');
    setBusy(false);
  }

  async function install() {
    if (!app.update) return;
    setBusy(true);
    setError('');
    try {
      await native.installUpdate(app.update.url, app.update.sha256);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen bar="Mi perfil" title="Mi cuenta" back={() => navigation.goBack()}>
      <Card>
        <Text style={s.heading}>{app.user?.name || app.user?.email}</Text>
        <Text style={s.subtitle}>{app.user?.roleCode}</Text>
      </Card>
      <Card>
        <Text style={s.heading}>Apariencia</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {THEMES.map(([value, label]) => (
            <Chip
              key={value}
              label={label}
              active={app.theme === value}
              onPress={() => app.setTheme(value)}
            />
          ))}
        </View>
      </Card>
      <Card>
        <Text style={s.heading}>Avisos</Text>
        <Text style={s.body}>
          {app.instantPush
            ? 'Te avisamos al momento de cada pendiente.'
            : 'El teléfono revisa tus pendientes cada 15 minutos aproximadamente.'}
        </Text>
        <Button
          label="Ajustes de notificaciones"
          secondary
          onPress={() => void Linking.openSettings()}
        />
      </Card>
      <Card>
        <Text style={s.heading}>Versión {app.version?.versionName}</Text>
        {app.update ? (
          <>
            <Text style={s.body}>Disponible: {app.update.versionName}</Text>
            {app.update.notes ? (
              <Text style={s.small}>{app.update.notes}</Text>
            ) : null}
            <Button
              label="Descargar e instalar"
              loading={busy}
              onPress={() => void install()}
            />
          </>
        ) : (
          <Button
            label="Buscar actualización"
            secondary
            loading={busy}
            onPress={() => void check()}
          />
        )}
        {notice ? <Text style={s.small}>{notice}</Text> : null}
        <ErrorBox message={error} />
      </Card>
      <Button
        label="Cerrar sesión"
        secondary
        danger
        onPress={() =>
          Alert.alert('Cerrar sesión', 'Dejarás de recibir avisos aquí.', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Cerrar sesión', onPress: () => void app.leave() },
          ])
        }
      />
    </Screen>
  );
}
