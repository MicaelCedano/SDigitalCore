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
  CalendarDays,
  CircleCheck,
  ClipboardList,
  Clock3,
  DollarSign,
  Inbox,
  Layers,
  ListTodo,
  Truck,
  UserCheck,
  FileCheck,
  FileText,
  LockOpen,
  Package,
  ScanSearch,
  Search,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import {
  ACCENT,
  Button,
  Card,
  IconBox,
  Screen,
  Skeleton,
  useUI,
} from '../design-system/ui';
import { ErrorBox } from '../components/common';
import { getModulePage } from '../api/endpoints';
import { errorText } from '../services/native';
import { DeviceLines, EntryRow, PeoplePanel, SEPARATE, WalletHero } from '../components/EntryRows';
import { useApp } from '../state/AppContext';
import { statusLabel } from '../services/status';
import type { RootRoutes } from '../navigation/types';
import {
  WORKSPACE_MODULES,
  type WorkspaceEntry,
  type WorkspaceKey,
  type WorkspacePage,
} from '../../../../lib/mobile/workspace-contract';

type Page = {
  bar: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  /** Texto pequeño sobre el título, en las secciones sin tarjeta de encabezado. */
  eyebrow?: string;
  plain?: boolean;
  search: string;
  /** Encabezado de la lista. */
  list?: [string, string];
};

// Icono, títulos y textos de cada sección, como en la web.
const PAGE: Record<WorkspaceKey, Page> = {
  qc: { bar: 'Control de calidad', title: 'Lotes de Revisión (Compras)', subtitle: 'Lotes recibidos de proveedores para auditoría y Control de Calidad', icon: Package, search: 'Buscar por Folio, Proveedor, Modelo o IMEI...' },
  almacen: { bar: 'Almacén y solicitudes', title: 'Almacén & Inventario General', subtitle: 'Control de productos por cajas, unidades sueltas, marcas y capacidad', icon: Boxes, search: 'Buscar por modelo, marca, color o capacidad...' },
  recibos: { bar: 'Almacén y solicitudes', title: 'Recibos de Mercancía', subtitle: 'Control de mercancía entrante, registro de IMEIs, borradores y exportación a Excel', icon: Truck, search: 'Buscar por Folio, Proveedor, SKU o IMEI...' },
  garantias: { bar: 'Gestión de Garantías', title: 'Gestión de Garantías', subtitle: 'Controla cada caso desde el ingreso hasta la entrega.', icon: FileCheck, search: 'Buscar por IMEI o serial, modelo, cliente', list: ['Casos de garantía', 'Activos, entregados y archivados'] },
  reparaciones: { bar: 'SDigitalCore', title: 'Trabajos por Aprobar y Pagar', subtitle: 'Reportes de reparaciones de técnicos pendientes de pago', icon: Wrench, plain: true, search: 'Buscar por código, técnico o IMEI...' },
  desbloqueos: { bar: 'SDigitalCore', title: 'Solicitudes de Desbloqueo', subtitle: 'Aprobar y pagar RD$25 por IMEI al técnico', icon: LockOpen, plain: true, search: 'Buscar por código, técnico o IMEI...' },
  'centro-trabajo': { bar: 'SDigitalCore', eyebrow: 'Centro de trabajo', title: 'Mis pendientes y tareas', subtitle: 'Una bandeja operativa conectada con los registros reales de SDigitalCore.', icon: BriefcaseBusiness, plain: true, search: 'Buscar tarea, persona o código...', list: ['Tareas', 'Pendientes, en proceso y completadas'] },
  facturas: { bar: 'Facturas y comprobantes', title: 'Facturas & Conduces de Entrega PDF', subtitle: 'El conduce va primero: consulta tus documentos de entrega y facturas en un solo módulo.', icon: FileText, search: 'Buscar por número, NCF o cliente...' },
  wallet: { bar: 'SDigitalCore', eyebrow: 'Finanzas y Liquidaciones', title: 'Mi Wallet', subtitle: '', icon: Wallet, plain: true, search: 'Buscar movimiento...', list: ['Mis cuentas y movimientos', 'Transacciones registradas en tiempo real.'] },
  configuracion: { bar: 'Configuración', title: 'Sucursales & Almacenes', subtitle: 'Administración de ubicaciones operativas y puntos de recibo del sistema', icon: Building2, search: 'Buscar por nombre, código o dirección...' },
};

// Icono y color de cada tarjeta de resumen, como en la web. El tercer valor colorea la cifra.
const METRIC: Record<string, [LucideIcon, string, boolean?]> = {
  'Casos activos': [Inbox, ACCENT.indigo],
  Recibidos: [FileCheck, ACCENT.blue],
  'En reparación': [Wrench, ACCENT.amber],
  'Del técnico': [UserCheck, ACCENT.violet],
  'En suplidor': [Truck, ACCENT.amber],
  'Más de 30 días': [Clock3, ACCENT.rose],
  'Total Lotes': [Package, ACCENT.blue],
  'En Revisión / Pendientes': [Clock3, ACCENT.amber, true],
  'Lotes Completados': [CircleCheck, ACCENT.emerald, true],
  'Total Equipos Recibidos': [Layers, ACCENT.indigo, true],
  'Equipos sin caja': [Package, '#62748E'],
  'Total Cajas en Stock': [Boxes, ACCENT.amber, true],
  'Unidades Totales Calculadas': [Layers, ACCENT.indigo, true],
  'Total Recibos': [FileText, ACCENT.blue],
  Completados: [CircleCheck, ACCENT.emerald, true],
  'Borradores Pendientes': [Clock3, ACCENT.amber, true],
  'Unidades Recibidas': [Layers, ACCENT.indigo, true],
  'Total Facturas Emitidas': [FileText, '#62748E'],
  'Conduces de Entrega': [Truck, ACCENT.amber, true],
  'Monto Total Facturado': [DollarSign, ACCENT.indigo, true],
  'Requieren mi acción': [ListTodo, ACCENT.indigo],
  'Completadas hoy': [CircleCheck, ACCENT.emerald],
  Atrasadas: [CalendarDays, ACCENT.rose],
  Asignados: [Inbox, ACCENT.indigo],
  Pendientes: [Clock3, ACCENT.amber, true],
  'Revisados hoy': [CircleCheck, ACCENT.emerald, true],
};

/** Tarjeta de resumen: la cifra grande y su unidad en pequeño. */
function MetricCard({ label, value, left }: { label: string; value: string; left: boolean }) {
  const { s, c, tone: readable } = useUI();
  const [icon, tone, colored] = METRIC[label] ?? [ClipboardList, ACCENT.indigo];
  const color = !colored ? c.text : readable(tone);
  const [, figure, unit] = value.match(/^(\d[\d,.]*) (\D+)$/) ?? [null, value, ''];
  const number = (
    <Text style={[s.title, { fontSize: 24, color }]}>
      {figure}
      {unit ? <Text style={[s.small, { letterSpacing: 0, fontWeight: '700' }]}> {unit}</Text> : null}
    </Text>
  );
  return (
    <View style={[s.card, s.row]}>
      {left ? <IconBox icon={icon} color={tone} size={40} /> : null}
      <View style={s.flex}>
        {left ? number : null}
        <Text style={s.label}>{label}</Text>
        {left ? null : number}
      </View>
      {left ? null : <IconBox icon={icon} color={tone} size={42} />}
    </View>
  );
}

const nameOf = (key: WorkspaceKey) =>
  WORKSPACE_MODULES.find(module => module.key === key)!.name;

export function ModuleScreen() {
  const { s, c } = useUI();
  const { user } = useApp();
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
  const separate = SEPARATE.includes(module);
  const count = data?.entries.length ?? 0;
  /** Lo que un administrador puede aprobar se abre directo en su aprobación. */
  const approval = (item: WorkspaceEntry) =>
    user?.roleCode !== 'ADMIN'
      ? null
      : module === 'reparaciones' && item.status === 'PENDING_PAYMENT'
      ? ({ kind: 'reparacion', id: item.id.replace(/^job-/, '') } as const)
      : module === 'desbloqueos' && item.status === 'PENDING_ADMIN'
      ? ({ kind: 'desbloqueo', id: item.id } as const)
      : null;
  const open = (item: WorkspaceEntry) => {
    const target = approval(item);
    if (target) navigation.navigate('Pending', target);
    else navigation.navigate('Entry', { module, item });
  };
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
        setData({ ...next, people: data.people, entries: [...data.entries, ...next.entries] });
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
        contentContainerStyle={{ gap: separate ? 14 : 0, paddingBottom: 24 }}
        ListHeaderComponent={
          <View style={{ gap: 14, paddingBottom: separate ? 0 : 14 }}>
            {info.plain ? (
              <View style={{ gap: 4 }}>
                {info.eyebrow ? <Text style={[s.label, { color: c.primary }]}>{info.eyebrow}</Text> : null}
                <Text accessibilityRole="header" style={[s.title, info.eyebrow ? { fontSize: 26, lineHeight: 32 } : null]}>
                  {info.title}
                </Text>
                {info.subtitle ? <Text style={s.subtitle}>{info.subtitle}</Text> : null}
              </View>
            ) : (
              <View style={[s.card, s.row, { padding: 20 }]}>
                <IconBox icon={info.icon} color={ACCENT.indigo} size={48} />
                <View style={[s.flex, { gap: 3 }]}>
                  <Text accessibilityRole="header" style={[s.title, { fontSize: 19, lineHeight: 25 }]}>
                    {info.title}
                  </Text>
                  <Text style={s.subtitle}>{info.subtitle}</Text>
                </View>
              </View>
            )}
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
            {module === 'wallet' && data?.metrics.some(metric => metric.label === 'Saldo total') ? (
              <WalletHero metrics={data.metrics} />
            ) : (
              data?.metrics.map(metric => (
                <MetricCard key={metric.label} {...metric} left={module === 'centro-trabajo'} />
              ))
            )}
            {data?.people && !query ? <PeoplePanel people={data.people} /> : null}
            <View style={[s.card, { padding: 14 }]}>
              {info.list ? (
                <View style={{ gap: 2 }}>
                  <Text style={s.heading}>{info.list[0]}</Text>
                  <Text style={s.small}>{info.list[1]}</Text>
                </View>
              ) : null}
              <View style={[s.input, s.row, { gap: 8, paddingVertical: 0, backgroundColor: c.subtle }]}>
                <Search size={16} color={c.faint} />
                <TextInput
                  accessibilityLabel={`Buscar en ${nameOf(module)}`}
                  placeholder={info.search}
                  placeholderTextColor={c.faint}
                  value={query}
                  onChangeText={setQuery}
                  maxLength={80}
                  autoCapitalize="none"
                  style={[s.body, s.flex, { paddingVertical: 10 }]}
                />
              </View>
            </View>
            {!data && busy ? <Skeleton /> : null}
          </View>
        }
        ListEmptyComponent={
          data && !busy ? (
            <Text style={s.subtitle}>Sin resultados.</Text>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          const first = separate || index === 0;
          const last = separate || index === count - 1;
          return (
            // Una sola tarjeta con divisiones, como las listas de la web.
            <View
              style={{
                backgroundColor: c.surface,
                borderColor: c.border,
                borderWidth: 1,
                borderTopWidth: 1,
                borderBottomWidth: last ? 1 : 0,
                borderTopLeftRadius: first ? 16 : 0,
                borderTopRightRadius: first ? 16 : 0,
                borderBottomLeftRadius: last ? 16 : 0,
                borderBottomRightRadius: last ? 16 : 0,
              }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => open(item)}
                style={({ pressed }) => ({ padding: 16, opacity: pressed ? 0.6 : 1 })}>
                <EntryRow module={module} item={item} />
              </Pressable>
              {approval(item) ? (
                <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
                  <Button label="Revisar y aprobar" icon={CircleCheck} success onPress={() => open(item)} />
                </View>
              ) : null}
            </View>
          );
        }}
        ListFooterComponent={
          <View style={{ gap: 10, paddingTop: 14 }}>
            {data?.notice ? <Text style={s.small}>{data.notice}</Text> : null}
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
    <Screen bar={PAGE[module].bar} back={() => navigation.goBack()}>
      <Card>
        <EntryRow module={module} item={item} />
      </Card>
      <Card style={{ padding: 0, gap: 0 }}>
        <Text style={[s.heading, { padding: 16 }]}>Detalles</Text>
        {item.fields.map((value, index) => (
          <View key={index} style={{ gap: 2, paddingHorizontal: 16, paddingVertical: 11, borderTopWidth: 1, borderColor: c.border }}>
            <Text style={s.label}>{value.label}</Text>
            <Text selectable style={s.body}>
              {value.label === 'Tipo' ? statusLabel(value.value) : value.value}
            </Text>
          </View>
        ))}
      </Card>
      {item.lines.length ? (
        <DeviceLines title={`${module === 'centro-trabajo' ? 'Actividad' : 'Equipos y productos'} (${item.lines.length})`} lines={item.lines} />
      ) : null}
      {item.imei ? (
        <Button
          label="Ver historial del IMEI"
          icon={Search}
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
