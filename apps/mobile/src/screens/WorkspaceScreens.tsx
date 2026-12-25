import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowUpRight,
  ClipboardList,
  ExternalLink,
  RefreshCw,
  ScanLine,
  Search,
  Wallet,
} from 'lucide-react-native';
import {
  WORKSPACE_MODULES,
  type WorkspaceKey,
  type WorkspacePage,
} from '../../../../lib/mobile/workspace-contract';
import {
  Button,
  Card,
  Row,
  Screen,
  Skeleton,
  useUI,
} from '../design-system/ui';
import { useApp } from '../state/AppContext';
import {
  core,
  errorText,
  existingAppUrl,
  scannedQuery,
} from '../services/native';
import { parseWorkspacePage } from '../services/workspace';
import { statusLabel } from '../services/status';
import { demoWorkspace } from '../data/workspace-demo';
import type { RootRoutes } from '../navigation/types';
import { QcListScreen } from './QcScreens';
import { WarehouseOperationalScreen } from './WarehouseScreens';

const displayDate = (date: string) =>
  new Intl.DateTimeFormat('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
function openWeb(path: string) {
  void Linking.openURL(existingAppUrl(path)).catch(() =>
    Alert.alert('No se pudo abrir', 'Revisa el navegador del teléfono.'),
  );
}

export function ModuleDirectory({ workOnly = false }: { workOnly?: boolean }) {
  const { modules, modulesLoading, modulesError, reloadModules } = useApp();
  const { s } = useUI();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const visible = workOnly
    ? modules.filter(module =>
        [
          'almacen',
          'recibos',
          'qc',
          'centro-trabajo',
          'reparaciones',
          'desbloqueos',
        ].includes(module.key),
      )
    : modules;
  return (
    <>
      {modulesLoading ? <Skeleton /> : null}
      {modulesError ? (
        <>
          <Text accessibilityRole="alert" style={s.error}>
            {modulesError}
          </Text>
          <Button
            label="Reintentar módulos"
            secondary
            onPress={reloadModules}
          />
        </>
      ) : null}
      {!modulesLoading && !modulesError && !visible.length ? (
        <Card>
          <Text style={s.subtitle}>
            Tu cuenta no tiene módulos de trabajo disponibles.
          </Text>
        </Card>
      ) : null}
      {visible.map(module => (
        <Card key={module.key}>
          <Row
            icon={module.key === 'wallet' ? Wallet : ClipboardList}
            title={module.name}
            subtitle={module.subtitle}
            onPress={() =>
              navigation.navigate('Module', {
                name: module.name,
                path: module.path,
              })
            }
          />
        </Card>
      ))}
      <Button
        label="Actualizar mis permisos"
        secondary
        icon={RefreshCw}
        onPress={reloadModules}
      />
    </>
  );
}

export function WorkspaceList({
  moduleKey,
  back,
}: {
  moduleKey: WorkspaceKey;
  back?: () => void;
}) {
  const { s, c } = useUI();
  const { mode, user } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const module = WORKSPACE_MODULES.find(item => item.key === moduleKey)!;
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<WorkspacePage | null>(null);
  const [busy, setBusy] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const moreLock = useRef(false);
  const retrieve = (page: number, value: string) =>
    mode === 'demo'
      ? Promise.resolve(demoWorkspace(moduleKey, value, page))
      : core.workspace(moduleKey, value, page).then(parseWorkspacePage);
  useEffect(() => {
    const id = ++generation.current;
    setSnapshot(null);
    setError('');
    setBusy(true);
    setMoreBusy(false);
    moreLock.current = false;
    const timer = setTimeout(
      () => {
        void retrieve(1, query.trim())
          .then(result => {
            if (result.module !== moduleKey)
              throw new Error('La respuesta corresponde a otro módulo.');
            if (generation.current === id) setSnapshot(result);
          })
          .catch(err => {
            if (generation.current === id) setError(errorText(err));
          })
          .finally(() => {
            if (generation.current === id) setBusy(false);
          });
      },
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      generation.current = id + 1;
    };
    // The request lifetime is tied to these primitives, never to a render-created callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleKey, query, mode, user?.id, attempt]);
  async function more() {
    if (!snapshot?.hasMore || moreLock.current) return;
    const id = generation.current;
    moreLock.current = true;
    setMoreBusy(true);
    setError('');
    try {
      const result = await retrieve(snapshot.page + 1, query.trim());
      if (result.module !== moduleKey)
        throw new Error('La respuesta corresponde a otro módulo.');
      if (generation.current === id)
        setSnapshot(previous =>
          previous
            ? {
                ...result,
                entries: [
                  ...previous.entries,
                  ...result.entries.filter(
                    item =>
                      !previous.entries.some(saved => saved.id === item.id),
                  ),
                ],
              }
            : result,
        );
    } catch (err) {
      if (generation.current === id) setError(errorText(err));
    } finally {
      if (generation.current === id) {
        moreLock.current = false;
        setMoreBusy(false);
      }
    }
  }
  async function scan() {
    try {
      const value = await core.scan();
      if (value) setQuery(scannedQuery(value).slice(0, 80));
    } catch (err) {
      Alert.alert('Escanear', errorText(err));
    }
  }
  return (
    <Screen
      title={module.name}
      eyebrow={mode === 'demo' ? 'Explora el módulo' : 'Tu sistema, conectado'}
      subtitle={module.subtitle}
      back={back}
      scroll={false}
    >
      <FlatList
        data={snapshot?.entries ?? []}
        keyExtractor={item => item.id}
        style={s.flex}
        contentContainerStyle={{ gap: 14, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
        refreshing={busy}
        onRefresh={() => setAttempt(value => value + 1)}
        ListHeaderComponent={
          <View style={{ gap: 15 }}>
            <View style={s.row}>
              <TextInput
                accessibilityLabel={`Buscar en ${module.name}`}
                placeholder="Nombre, código o IMEI…"
                placeholderTextColor={c.muted}
                value={query}
                onChangeText={setQuery}
                maxLength={80}
                autoCapitalize="none"
                style={[s.input, s.flex]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Escanear para buscar en el módulo"
                style={s.icon}
                onPress={() => void scan()}
              >
                <ScanLine color={c.primary} size={23} />
              </Pressable>
            </View>
            {snapshot?.metrics.map(metric => (
              <View key={metric.label} style={s.between}>
                <Text style={s.label}>{metric.label}</Text>
                <Text
                  selectable
                  style={[
                    s.heading,
                    { flexShrink: 1, textAlign: 'right', color: c.primary },
                  ]}
                >
                  {metric.value}
                </Text>
              </View>
            ))}
            {snapshot ? <Text style={s.small}>{snapshot.notice}</Text> : null}
            {busy ? <Skeleton /> : null}
            {error ? (
              <>
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
                <Button
                  label="Reintentar consulta"
                  secondary
                  onPress={() => setAttempt(value => value + 1)}
                />
              </>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !busy && !error ? (
            <Card>
              <Search color={c.primary} size={28} />
              <Text style={s.heading}>Sin resultados</Text>
              <Text style={s.subtitle}>
                {query
                  ? 'Prueba con otro nombre, código o IMEI.'
                  : 'No hay registros disponibles en esta consulta para tu cuenta.'}
              </Text>
            </Card>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver ${item.title}`}
            onPress={() =>
              navigation.navigate('WorkspaceDetail', {
                module: moduleKey,
                item,
              })
            }
            style={s.card}
          >
            <View style={s.between}>
              <Text style={[s.small, { color: c.primary, fontWeight: '700' }]}>
                {statusLabel(item.status)}
              </Text>
              <ArrowUpRight color={c.primary} size={19} />
            </View>
            <Text style={s.heading}>{item.title}</Text>
            <Text style={s.subtitle}>{item.subtitle}</Text>
            {item.imei ? (
              <Text selectable style={s.body}>
                IMEI {item.imei}
              </Text>
            ) : null}
            <View style={s.between}>
              <Text style={s.small}>{item.code}</Text>
              <Text style={s.small}>
                {item.date ? displayDate(item.date) : ''}
              </Text>
            </View>
          </Pressable>
        )}
        ListFooterComponent={
          <View style={{ gap: 16, paddingTop: 16 }}>
            {snapshot?.hasMore ? (
              <Button
                label="Cargar más registros"
                loading={moreBusy}
                secondary
                onPress={() => void more()}
              />
            ) : null}
            {snapshot ? (
              <Text style={s.small}>
                Consultado {displayDate(snapshot.fetchedAt)} · Desliza hacia
                abajo para actualizar.
              </Text>
            ) : null}
            <Button
              label="Operaciones en SDigitalCore Web"
              secondary
              icon={ExternalLink}
              onPress={() => openWeb(module.path)}
            />
            <Text style={s.small}>
              Los formularios y pagos que aún no tienen pantalla nativa se abren
              en el navegador, con su propia sesión.
            </Text>
          </View>
        }
      />
    </Screen>
  );
}

export function WorkspaceModuleScreen() {
  const { mode } = useApp();
  const { params } = useRoute<RouteProp<RootRoutes, 'Module'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const module = WORKSPACE_MODULES.find(item => item.path === params.path);
  if (module?.key === 'qc' && mode === 'live') return <QcListScreen back={() => navigation.goBack()} />;
  if (module?.key === 'almacen')
    return (
      <WarehouseOperationalScreen
        initialTab="count"
        back={() => navigation.goBack()}
      />
    );
  if (module?.key === 'recibos')
    return (
      <WarehouseOperationalScreen
        initialTab="receipt"
        back={() => navigation.goBack()}
      />
    );
  if (!module)
    return (
      <Screen title={params.name} back={() => navigation.goBack()}>
        <Text>Módulo no disponible.</Text>
      </Screen>
    );
  return (
    <WorkspaceList
      key={module.key}
      moduleKey={module.key}
      back={() => navigation.goBack()}
    />
  );
}

export function WorkspaceDetailScreen() {
  const { params } = useRoute<RouteProp<RootRoutes, 'WorkspaceDetail'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const { item } = params;
  const { s, c } = useUI();
  const module = WORKSPACE_MODULES.find(value => value.key === params.module)!;
  return (
    <Screen
      title={item.title}
      eyebrow={module.name}
      subtitle={item.code || item.subtitle}
      back={() => navigation.goBack()}
    >
      <View style={s.pill}>
        <Text style={[s.label, { color: c.primary }]}>
          {statusLabel(item.status)}
        </Text>
      </View>
      {item.subtitle ? <Text style={s.subtitle}>{item.subtitle}</Text> : null}
      {item.date ? <Text style={s.small}>{displayDate(item.date)}</Text> : null}
      <Card>
        {item.fields.map((value, index) => (
          <View key={`${value.label}-${index}`} style={{ gap: 7 }}>
            <Text style={s.label}>{value.label}</Text>
            <Text selectable style={s.body}>
              {value.value}
            </Text>
          </View>
        ))}
      </Card>
      {item.lines.length ? (
        <>
          <Text style={s.heading}>Detalle del registro</Text>
          {item.lines.map((line, index) => (
            <Card key={index}>
              <Text selectable style={s.heading}>
                {line.title}
              </Text>
              <Text selectable style={s.body}>
                {line.subtitle}
              </Text>
            </Card>
          ))}
        </>
      ) : null}
      {item.imei ? (
        <Button
          label="Consultar historial del IMEI"
          icon={Search}
          onPress={() =>
            navigation.navigate('Tabs', {
              screen: 'Buscar',
              params: { query: item.imei },
            })
          }
        />
      ) : null}
      <Button
        label="Continuar operación en Web"
        secondary
        icon={ExternalLink}
        onPress={() =>
          openWeb(
            params.module === 'garantias'
              ? `/garantias/${encodeURIComponent(item.code)}`
              : module.path,
          )
        }
      />
    </Screen>
  );
}
