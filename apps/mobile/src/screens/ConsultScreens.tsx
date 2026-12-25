import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ClipboardList,
  FileText,
  LockOpen,
  Package,
  ShieldCheck,
  Truck,
  Wallet,
  Wrench,
  Building2,
  ListChecks,
  type LucideIcon,
} from 'lucide-react-native';
import {
  Button,
  Card,
  Row,
  Screen,
  Skeleton,
  useUI,
} from '../design-system/ui';
import { ErrorBox } from '../components/common';
import { getModulePage } from '../api/endpoints';
import { dateText } from '../format';
import { errorText } from '../services/native';
import { statusLabel } from '../services/status';
import { useApp } from '../state/AppContext';
import type { RootRoutes } from '../navigation/types';
import {
  WORKSPACE_MODULES,
  type WorkspaceKey,
  type WorkspacePage,
} from '../../../../lib/mobile/workspace-contract';

const ICONS: Record<WorkspaceKey, LucideIcon> = {
  qc: ListChecks,
  almacen: Package,
  recibos: Truck,
  garantias: ShieldCheck,
  reparaciones: Wrench,
  desbloqueos: LockOpen,
  'centro-trabajo': ClipboardList,
  facturas: FileText,
  wallet: Wallet,
  configuracion: Building2,
};
const nameOf = (key: WorkspaceKey) =>
  WORKSPACE_MODULES.find(module => module.key === key)!.name;

export function ConsultScreen() {
  const { s } = useUI();
  const { modules, modulesError, reloadModules } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  return (
    <Screen title="Consultar">
      <ErrorBox message={modulesError} retry={reloadModules} />
      {modules.length ? (
        <Card>
          {modules.map(module => (
            <Row
              key={module.key}
              icon={ICONS[module.key]}
              title={module.name}
              subtitle={module.subtitle}
              onPress={() =>
                navigation.navigate('Module', { module: module.key })
              }
            />
          ))}
        </Card>
      ) : (
        <Text style={s.subtitle}>No hay secciones disponibles.</Text>
      )}
    </Screen>
  );
}

export function ModuleScreen() {
  const { s, c } = useUI();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const {
    params: { module },
  } = useRoute<RouteProp<RootRoutes, 'Module'>>();
  const [query, setQuery] = useState('');
  const [data, setData] = useState<WorkspacePage | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    const id = ++generation.current;
    setBusy(true);
    setError('');
    const timer = setTimeout(
      async () => {
        try {
          const page = await getModulePage(module, query.trim(), 1);
          if (generation.current === id) setData(page);
        } catch (err) {
          if (generation.current === id) {
            setData(null);
            setError(errorText(err));
          }
        } finally {
          if (generation.current === id) setBusy(false);
        }
      },
      query ? 350 : 0,
    );
    return () => clearTimeout(timer);
  }, [module, query, attempt]);

  async function more() {
    if (!data?.hasMore || busy) return;
    const id = generation.current;
    setBusy(true);
    try {
      const next = await getModulePage(module, query.trim(), data.page + 1);
      if (generation.current === id)
        setData({ ...next, entries: [...data.entries, ...next.entries] });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title={nameOf(module)}
      back={() => navigation.goBack()}
      scroll={false}>
      <TextInput
        accessibilityLabel={`Buscar en ${nameOf(module)}`}
        placeholder="Nombre, código o IMEI"
        placeholderTextColor={c.muted}
        value={query}
        onChangeText={setQuery}
        maxLength={80}
        autoCapitalize="none"
        style={s.input}
      />
      <FlatList
        data={data?.entries ?? []}
        keyExtractor={item => item.id}
        refreshing={busy}
        onRefresh={() => setAttempt(value => value + 1)}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <ErrorBox
              message={error}
              retry={() => setAttempt(value => value + 1)}
            />
            {data?.metrics.map(metric => (
              <View key={metric.label} style={s.between}>
                <Text style={s.label}>{metric.label}</Text>
                <Text style={[s.heading, { color: c.primary }]}>
                  {metric.value}
                </Text>
              </View>
            ))}
            {data?.notice ? <Text style={s.small}>{data.notice}</Text> : null}
            {!data && busy ? <Skeleton /> : null}
          </View>
        }
        ListEmptyComponent={
          data && !busy ? (
            <Text style={s.subtitle}>Sin resultados.</Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('Entry', { module, item })}
            style={[s.card, { gap: 4 }]}>
            <View style={s.between}>
              <Text style={[s.label, { color: c.primary }]}>{statusLabel(item.status)}</Text>
              <Text style={s.small}>{dateText(item.date)}</Text>
            </View>
            <Text style={s.heading}>{item.title}</Text>
            <Text style={s.small}>
              {[item.code, item.subtitle].filter(Boolean).join(' · ')}
            </Text>
          </Pressable>
        )}
        ListFooterComponent={
          <View style={{ gap: 10 }}>
            {data?.hasMore ? (
              <Button
                label="Cargar más"
                secondary
                loading={busy}
                onPress={() => void more()}
              />
            ) : null}
            {module === 'qc' ? (
              <Button
                label="Revisar mis equipos"
                onPress={() => navigation.navigate('QcList')}
              />
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}

export function EntryScreen() {
  const { s, c } = useUI();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const {
    params: { module, item },
  } = useRoute<RouteProp<RootRoutes, 'Entry'>>();
  return (
    <Screen
      title={item.title}
      eyebrow={nameOf(module)}
      subtitle={item.code || item.subtitle}
      back={() => navigation.goBack()}>
      <View style={s.pill}>
        <Text style={[s.label, { color: c.primary }]}>{statusLabel(item.status)}</Text>
      </View>
      <Card>
        {item.fields.map((value, index) => (
          <View key={index} style={{ gap: 2 }}>
            <Text style={s.label}>{value.label}</Text>
            <Text selectable style={s.body}>
              {value.value}
            </Text>
          </View>
        ))}
      </Card>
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
      {item.imei ? (
        <Button
          label="Ver historial del IMEI"
          onPress={() =>
            navigation.navigate('Tabs', {
              screen: 'Buscar',
              params: { query: item.imei },
            })
          }
        />
      ) : null}
    </Screen>
  );
}
