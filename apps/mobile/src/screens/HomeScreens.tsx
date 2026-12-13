import React from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowUpRight,
  Bell,
  Boxes,
  CheckCheck,
  ClipboardCheck,
  ExternalLink,
  ScanLine,
  Search,
  ShieldCheck,
} from 'lucide-react-native';
import { Button, Card, Row, Screen, useUI } from '../design-system/ui';
import { demoTasks, money } from '../data/demo';
import {
  core,
  errorText,
  existingAppUrl,
  scannedQuery,
} from '../services/native';
import { useApp } from '../state/AppContext';
import type { RootRoutes } from '../navigation/types';
import { ModuleDirectory } from './WorkspaceScreens';

export function HomeScreen() {
  const { s, c } = useUI();
  const { mode, user, preferences } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  async function scan() {
    try {
      const value = await core.scan();
      if (value)
        navigation.navigate('Tabs', {
          screen: 'Buscar',
          params: { query: scannedQuery(value) },
        });
    } catch (err) {
      Alert.alert('Escanear código', errorText(err));
    }
  }
  const name =
    mode === 'demo' ? 'Equipo SDigital' : user?.name?.split(' ')[0] || 'equipo';
  return (
    <Screen
      title={'Tu día,\nbajo control.'}
      eyebrow={`Hola, ${name}`}
      subtitle={
        mode === 'demo'
          ? 'Todo lo importante para empezar tu jornada.'
          : 'Conectado a tu cuenta de SDigitalCore.'
      }
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver notificaciones"
          onPress={() => navigation.navigate('Notifications')}
          style={[s.icon, { backgroundColor: c.surface }]}
        >
          <Bell color={c.text} size={22} />
        </Pressable>
      }
    >
      <View
        style={{
          borderRadius: 26,
          backgroundColor: '#4F46E5',
          padding: 24,
          gap: 16,
        }}
      >
        <View style={s.between}>
          <Text style={{ color: '#E0E7FF', fontWeight: '600', fontSize: 13 }}>
            {mode === 'demo' ? 'TU JORNADA · EJEMPLO' : 'TU CONEXIÓN'}
          </Text>
          <ShieldCheck color="#C7D2FE" size={22} />
        </View>
        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 28,
            fontWeight: '800',
            letterSpacing: -0.7,
          }}
        >
          {mode === 'demo'
            ? `${Math.max(
                0,
                3 - preferences.drafts.length,
              )} equipos por revisar`
            : 'Consulta tus equipos'}
        </Text>
        <Text style={{ color: '#E0E7FF', fontSize: 14, lineHeight: 21 }}>
          {mode === 'demo'
            ? 'Prueba una revisión y guarda su evidencia en este teléfono.'
            : 'Busca un IMEI y encuentra la información que tu cuenta puede consultar.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            navigation.navigate('Tabs', {
              screen: mode === 'demo' ? 'Trabajo' : 'Buscar',
            })
          }
          style={[s.row, { paddingTop: 6, minHeight: 44 }]}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
            {mode === 'demo' ? 'Ir a mi trabajo' : 'Buscar un IMEI'}
          </Text>
          <ArrowUpRight size={19} color="#FFFFFF" />
        </Pressable>
      </View>
      <View style={s.between}>
        <Text style={s.heading}>Accesos rápidos</Text>
        <Text style={s.small}>A un toque</Text>
      </View>
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => void scan()}
          style={[s.card, s.flex]}
        >
          <ScanLine color={c.primary} size={27} />
          <Text style={[s.body, { fontWeight: '700' }]}>Escanear</Text>
          <Text style={s.small}>Código IMEI</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Tabs', { screen: 'Buscar' })}
          style={[s.card, s.flex]}
        >
          <Search color={c.primary} size={27} />
          <Text style={[s.body, { fontWeight: '700' }]}>Consultar</Text>
          <Text style={s.small}>Buscar equipo</Text>
        </Pressable>
      </View>
      {mode === 'demo' ? (
        <>
          <View style={s.between}>
            <Text style={s.heading}>Mi actividad</Text>
            <View style={s.pill}>
              <Text style={[s.small, { color: c.primary }]}>DEMO</Text>
            </View>
          </View>
          <Card>
            <Row
              icon={ClipboardCheck}
              title="Borradores QC"
              subtitle={`${preferences.drafts.length} guardados en este teléfono`}
              trailing={
                <Text style={[s.heading, { color: c.primary }]}>
                  {preferences.drafts.length}
                </Text>
              }
            />
            <View style={s.divider} />
            <Row
              icon={CheckCheck}
              title="Saldo de ejemplo"
              subtitle="Sin movimientos reales"
              trailing={
                <Text style={[s.body, { fontWeight: '700' }]}>
                  {money(12450)}
                </Text>
              }
            />
          </Card>
        </>
      ) : (
        <Card>
          <Row
            icon={ShieldCheck}
            title="Consulta con tus permisos"
            subtitle="El servidor valida cada búsqueda con tu sesión actual."
          />
        </Card>
      )}
    </Screen>
  );
}

export function WorkScreen() {
  const { s, c } = useUI();
  const { mode, preferences } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  if (mode === 'live') return <Screen title="Mi trabajo" eyebrow="Tu jornada" subtitle="Tus módulos de trabajo, según los permisos de tu cuenta."><ModuleDirectory workOnly /></Screen>;
  return (
    <Screen
      title="Mi trabajo"
      eyebrow="Tu jornada"
      subtitle={
        mode === 'demo'
          ? 'Prueba el flujo de revisión con estos equipos ficticios.'
          : 'Las consultas ya están disponibles en la pestaña Buscar.'
      }
    >
      {mode === 'demo' ? (
        <>
          <Card>
            <Row
              icon={Boxes}
              title="Almacén & Inventario"
              subtitle="Conteo físico con escáner, recepción y transferencias"
              onPress={() => navigation.navigate('Warehouse')}
            />
          </Card>
          <View style={s.divider} />
          {demoTasks.map(task => {
            const draft = preferences.drafts.find(item => item.id === task.id);
            return (
              <Pressable
                key={task.id}
                accessibilityRole="button"
                onPress={() =>
                  navigation.navigate('Review', { taskId: task.id })
                }
                style={s.card}
              >
                <View style={s.between}>
                  <View
                    style={[
                      s.pill,
                      { backgroundColor: draft ? c.soft : c.background },
                    ]}
                  >
                    <Text
                      style={[
                        s.small,
                        {
                          color: draft ? c.success : task.color,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {draft ? 'Borrador guardado' : task.priority}
                    </Text>
                  </View>
                  <ClipboardCheck color={c.primary} size={21} />
                </View>
                <Text style={s.heading}>{task.title}</Text>
                <Text style={s.subtitle}>{task.subtitle}</Text>
                <View style={s.between}>
                  <Text style={[s.small, { fontFamily: 'monospace' }]}>
                    {task.imei}
                  </Text>
                  <ArrowUpRight color={c.primary} size={20} />
                </View>
              </Pressable>
            );
          })}
          <Text style={s.small}>
            Los borradores demo se conservan al cerrar la aplicación y puedes
            reiniciarlos desde Más.
          </Text>
        </>
      ) : (
        <Card>
          <ClipboardCheck color={c.primary} size={30} />
          <Text style={s.heading}>Tus operaciones siguen disponibles</Text>
          <Text style={s.subtitle}>
            Los formularios de trabajo se están incorporando a esta versión de
            prueba. Puedes seguir trabajando en SDigitalCore actual.
          </Text>
          <Button
            label="Abrir centro de trabajo actual"
            icon={ExternalLink}
            secondary
            onPress={() => {
              void Linking.openURL(existingAppUrl('/centro-trabajo')).catch(
                () =>
                  Alert.alert(
                    'No se pudo abrir',
                    'Revisa el navegador de tu teléfono.',
                  ),
              );
            }}
          />
        </Card>
      )}
    </Screen>
  );
}
