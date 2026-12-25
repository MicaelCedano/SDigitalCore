import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Boxes,
  BriefcaseBusiness,
  Building2,
  CircleCheck,
  ClipboardList,
  Clock3,
  Inbox,
  Layers,
  Truck,
  UserCheck,
  FileCheck,
  FileText,
  LockOpen,
  Package,
  ScanSearch,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import {
  ACCENT,
  Badge,
  Button,
  Card,
  IconBox,
  Screen,
  Skeleton,
  useUI,
} from '../design-system/ui';
import { ErrorBox } from '../components/common';
import { getModulePage } from '../api/endpoints';
import { dateText } from '../format';
import { errorText } from '../services/native';
import { statusLabel } from '../services/status';
import type { RootRoutes } from '../navigation/types';
import {
  WORKSPACE_MODULES,
  type WorkspaceKey,
  type WorkspacePage,
} from '../../../../lib/mobile/workspace-contract';

// Icono, títulos y textos de cada sección, como en la web.
const PAGE: Record<WorkspaceKey, { bar: string; title: string; subtitle: string; icon: LucideIcon }> = {
  qc: { bar: 'Control de calidad', title: 'Lotes de Revisión (Compras)', subtitle: 'Lotes recibidos de proveedores para auditoría y Control de Calidad', icon: Package },
  almacen: { bar: 'Almacén y solicitudes', title: 'Almacén & Inventario General', subtitle: 'Control de productos por cajas, unidades sueltas, marcas y capacidad', icon: Boxes },
  recibos: { bar: 'Recibo de mercancía', title: 'Recibo de mercancía', subtitle: 'Registro de ingreso de productos', icon: ClipboardList },
  garantias: { bar: 'Gestión de Garantías', title: 'Gestión de Garantías', subtitle: 'Controla cada caso desde el ingreso hasta la entrega.', icon: FileCheck },
  reparaciones: { bar: 'SDigitalCore', title: 'Reparaciones', subtitle: 'Reportes de reparaciones de técnicos y sus pagos', icon: Wrench },
  desbloqueos: { bar: 'SDigitalCore', title: 'Solicitudes de Desbloqueo', subtitle: 'Desbloqueos por IMEI y su estado de pago', icon: LockOpen },
  'centro-trabajo': { bar: 'SDigitalCore', title: 'Centro de Trabajo', subtitle: 'Tareas operativas y asignaciones del equipo.', icon: BriefcaseBusiness },
  facturas: { bar: 'Facturas y comprobantes', title: 'Facturas y comprobantes', subtitle: 'Ventas y comprobantes registrados', icon: FileText },
  wallet: { bar: 'SDigitalCore', title: 'Mi Wallet', subtitle: 'Saldo y movimientos', icon: Wallet },
  configuracion: { bar: 'Configuración', title: 'Configuración', subtitle: 'Clientes, proveedores y sucursales', icon: Building2 },
};

// Icono y color de cada tarjeta de resumen, como en la web.
const METRIC: Record<string, [LucideIcon, string]> = {
  'Casos activos': [Inbox, ACCENT.indigo],
  Recibidos: [FileCheck, ACCENT.blue],
  'En reparación': [Wrench, ACCENT.amber],
  'Del técnico': [UserCheck, ACCENT.violet],
  'En suplidor': [Truck, ACCENT.amber],
  'Más de 30 días': [Clock3, ACCENT.rose],
  'Total Lotes': [Package, ACCENT.blue],
  'En Revisión / Pendientes': [Clock3, ACCENT.amber],
  'Lotes Completados': [CircleCheck, ACCENT.emerald],
  'Total Equipos Recibidos': [Layers, ACCENT.indigo],
  'Equipos sin caja': [Package, '#62748E'],
  'Total Cajas en Stock': [Boxes, ACCENT.amber],
  'Unidades Totales Calculadas': [Layers, ACCENT.indigo],
};

const nameOf = (key: WorkspaceKey) =>
  WORKSPACE_MODULES.find(module => module.key === key)!.name;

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
  const info = PAGE[module];
  // La misma pantalla cambia de sección al usar el menú.
  useEffect(() => {
    setQuery('');
    setData(null);
  }, [module]);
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
    <Screen bar={info.bar} scroll={false}>
      <FlatList
        data={data?.entries ?? []}
        keyExtractor={item => item.id}
        refreshing={busy}
        onRefresh={() => setAttempt(value => value + 1)}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={[s.card, s.row]}>
              <IconBox icon={info.icon} color={ACCENT.indigo} />
              <View style={s.flex}>
                <Text accessibilityRole="header" style={s.title}>
                  {info.title}
                </Text>
                <Text style={s.subtitle}>{info.subtitle}</Text>
              </View>
            </View>
            {module === 'qc' ? (
              <Button
                label="Revisar mis equipos"
                icon={ScanSearch}
                onPress={() => navigation.navigate('QcList')}
              />
            ) : null}
            <ErrorBox
              message={error}
              retry={() => setAttempt(value => value + 1)}
            />
            {data?.metrics.map(metric => {
              const [icon, color] = METRIC[metric.label] ?? [info.icon, ACCENT.indigo];
              return (
                <View key={metric.label} style={[s.card, s.between]}>
                  <View style={s.flex}>
                    <Text style={s.label}>{metric.label}</Text>
                    <Text style={[s.title, { fontSize: 24 }]}>{metric.value}</Text>
                  </View>
                  <IconBox icon={icon} color={color} />
                </View>
              );
            })}
            <TextInput
              accessibilityLabel={`Buscar en ${nameOf(module)}`}
              placeholder="Buscar por nombre, código o IMEI..."
              placeholderTextColor={c.faint}
              value={query}
              onChangeText={setQuery}
              maxLength={80}
              autoCapitalize="none"
              style={s.input}
            />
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
              <Text style={s.code}>{item.code}</Text>
              <Badge label={statusLabel(item.status)} color={ACCENT.indigo} />
            </View>
            <Text style={s.heading}>{item.title}</Text>
            <Text style={s.small}>
              {[item.subtitle, dateText(item.date)].filter(Boolean).join(' · ')}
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
      bar={PAGE[module].bar}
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
