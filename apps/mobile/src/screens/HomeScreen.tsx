import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  BriefcaseBusiness,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Coins,
  LockOpen,
  ScanSearch,
  ShieldCheck,
  UserPlus,
  Wallet,
  Warehouse,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import {
  ACCENT,
  Badge,
  Button,
  Card,
  FONT,
  IconBox,
  MONO,
  Skeleton,
  TopBar,
  useUI,
} from '../design-system/ui';
import { ErrorBox, useLoad } from '../components/common';
import { getHome, getPending } from '../api/endpoints';
import { dateText, greetingNow, money } from '../format';
import { useApp } from '../state/AppContext';
import { shell } from '../navigation/shell';
import type { RootRoutes } from '../navigation/types';
import { KIND_COLOR } from '../services/status';
import {
  MONEY_KINDS,
  PENDING_KINDS,
  PENDING_LABELS,
  type PendingItem,
  type PendingKind,
} from '../../../../lib/movil/contract';
import type { WorkspaceKey } from '../../../../lib/mobile/workspace-contract';

// Mismo icono y color que las tarjetas del resumen de la web.
const KPI_STYLE: Record<string, [LucideIcon, string]> = {
  garantias: [ShieldCheck, ACCENT.amber],
  reparacion: [ClipboardCheck, ACCENT.violet],
  reparaciones: [Wrench, ACCENT.violet],
  desbloqueo: [ScanSearch, ACCENT.blue],
  desbloqueos: [LockOpen, ACCENT.blue],
  qc: [ScanSearch, ACCENT.blue],
  almacen: [Warehouse, ACCENT.emerald],
  acceso: [UserPlus, ACCENT.rose],
  wallet: [Wallet, ACCENT.emerald],
  facturas: [Coins, ACCENT.emerald],
  'centro-trabajo': [BriefcaseBusiness, ACCENT.violet],
};

// Accesos rápidos bajo el saludo.
const SHORTCUTS: [WorkspaceKey, string, LucideIcon][] = [
  ['centro-trabajo', 'Centro de trabajo', BriefcaseBusiness],
  ['qc', 'Control de calidad', ScanSearch],
  ['garantias', 'Garantías', ShieldCheck],
  ['almacen', 'Almacén', Warehouse],
  ['wallet', 'Mi Wallet', Wallet],
];

const PAYMENTS: [PendingKind, string, LucideIcon][] = [
  ['reparacion', 'Reparaciones', Wrench],
  ['desbloqueo', 'Desbloqueos', LockOpen],
  ['qc', 'Lotes QC', ScanSearch],
  ['retiro', 'Retiros Wallet', Wallet],
];

/** Mismas etiquetas que las tarjetas de la web. */
function kpiBadge(key: string, value: string) {
  if (key === 'reparacion') return `${value} por aprobar`;
  if (key === 'desbloqueo') return `${value} por revisar`;
  if (value === '0') return 'Al día';
  return key === 'almacen' ? `${value} pend.` : null;
}

export function HomeScreen() {
  const { s, c, tint } = useUI();
  const { update, modules } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const home = useLoad(getHome);
  const pending = useLoad(getPending);
  const { data } = home;
  const items = pending.data?.items ?? [];
  // Sin la lista completa no se puede decir que todo está al día.
  const failed = [pending.error, ...(pending.data?.errors ?? [])].filter(Boolean);
  const complete = Boolean(pending.data) && !failed.length;
  const [tab, setTab] = useState<PendingKind>('reparacion');
  const today = greetingNow();

  useEffect(() => {
    if (pending.data) shell.setPending(pending.data.items.length);
  }, [pending.data]);

  useEffect(() => {
    if (data) shell.setWallet(data.walletBalance ?? null);
  }, [data]);

  const reloadHome = home.reload;
  const reloadPending = pending.reload;
  const reload = useCallback(() => {
    void reloadHome();
    void reloadPending();
  }, [reloadHome, reloadPending]);

  const openItem = (item: PendingItem) =>
    navigation.navigate('Pending', { kind: item.kind, id: item.id });
  const openList = (kind?: PendingKind) =>
    navigation.navigate('Tabs', {
      screen: 'Pendientes',
      params: kind ? { kind } : undefined,
    });

  const shortcuts = SHORTCUTS.filter(([key]) =>
    modules.some(module => module.key === key),
  );
  const money4 = data?.chart;
  const selected = items.filter(item => item.kind === tab);
  const others = items.filter(item => !MONEY_KINDS.includes(item.kind));

  const stat = (
    key: string,
    icon: LucideIcon,
    color: string,
    value: string,
    label: string,
    badge: string | null,
    onPress?: () => void,
  ) => (
    <Pressable
      key={key}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      onPress={onPress}
      style={[s.card, { flexGrow: 1, flexBasis: 140, gap: 10 }]}>
      <View style={[s.between, { gap: 6 }]}>
        <IconBox icon={icon} color={color} />
        {badge ? (
          <Badge label={badge} color={badge === 'Al día' ? ACCENT.emerald : badge.endsWith('pend.') ? ACCENT.amber : color} />
        ) : null}
      </View>
      <View>
        <Text style={s.figure} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        <Text style={s.label}>{label}</Text>
      </View>
    </Pressable>
  );

  const row = (item: PendingItem) => (
    <Pressable
      key={`${item.kind}:${item.id}`}
      accessibilityRole="button"
      onPress={() => openItem(item)}
      style={{ paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 1, borderColor: c.border, gap: 3 }}>
      <View style={s.between}>
        <Text style={s.code}>{item.code}</Text>
        {item.amount !== null ? (
          <Text style={[s.heading, { fontFamily: MONO }]}>{money(item.amount)}</Text>
        ) : (
          <Badge label={PENDING_LABELS[item.kind]} color={KIND_COLOR[item.kind]} />
        )}
      </View>
      <Text style={s.heading}>{item.title}</Text>
      <Text style={s.small}>{item.subtitle}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={[s.screen, { backgroundColor: c.surface }]}>
      <TopBar title="Resumen general" />
      <ScrollView
        style={s.screen}
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl refreshing={home.busy || pending.busy} onRefresh={reload} />
        }>
        <View style={{ gap: 4 }}>
          <View style={[s.row, { gap: 8 }]}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#00BC7D33', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#00BC7D' }} />
            </View>
            <Text style={s.label}>{today.date}</Text>
          </View>
          <Text accessibilityRole="header" style={s.title}>
            {today.greeting}, {data?.greetingName ?? '…'}
          </Text>
          <Text style={s.subtitle}>
            {data?.isAdmin === false
              ? 'Tu espacio de trabajo operativo y accesos a tus herramientas activas.'
              : 'Control de operaciones, tareas del equipo, pagos a técnicos y trazabilidad en tiempo real.'}
          </Text>
        </View>

        {shortcuts.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {shortcuts.map(([key, label, Icon], index) => {
              const main = index === 0;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('Module', { module: key })}
                  style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: main ? ACCENT.violet : c.border, backgroundColor: main ? ACCENT.violet : c.surface }}>
                  <Icon size={15} color={main ? '#FFFFFF' : c.secondary} />
                  <Text style={{ fontFamily: FONT, fontSize: 12, fontWeight: main ? '700' : '600', color: main ? '#FFFFFF' : c.secondary }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {update ? (
          <Card>
            <Text style={s.heading}>Hay una versión nueva</Text>
            <Text style={s.subtitle}>{update.versionName}</Text>
            <Button label="Ver e instalar" onPress={() => navigation.navigate('Account')} />
          </Card>
        ) : null}
        <ErrorBox
          message={[home.error, ...failed].filter(Boolean).join('\n')}
          retry={reload}
        />
        {!data && home.busy ? <Skeleton /> : null}

        {data ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {money4
              ? stat(
                  'pagos',
                  Coins,
                  ACCENT.rose,
                  money(money4.total),
                  'Pagos por autorizar',
                  money4.count
                    ? `${money4.count} pendiente${money4.count === 1 ? '' : 's'}`
                    : complete
                    ? 'Al día'
                    : null,
                  () => openList(),
                )
              : null}
            {data.kpis
              // La web muestra cinco tarjetas; accesos y tareas salen abajo.
              .filter(kpi => !data.isAdmin || !['acceso', 'centro-trabajo'].includes(kpi.key))
              .map(kpi => {
              const [icon, color] = KPI_STYLE[kpi.key] ?? [ClipboardCheck, ACCENT.indigo];
              const kind = PENDING_KINDS.find(value => value === kpi.key);
              const module = modules.find(value => value.key === kpi.key)?.key;
              return stat(
                kpi.key,
                icon,
                color,
                kpi.value,
                kpi.label,
                kpiBadge(kpi.key, kpi.value),
                kind
                  ? () => openList(kind)
                  : module
                  ? () => navigation.navigate('Module', { module })
                  : undefined,
              );
            })}
          </View>
        ) : null}

        {money4 && money4.count > 0 ? (
          <View style={[s.card, s.row, { alignItems: 'flex-start', elevation: 0, borderColor: tint(ACCENT.amber).line, backgroundColor: tint(ACCENT.amber).fill }]}>
            <IconBox icon={CircleAlert} color={ACCENT.amber} />
            <View style={s.flex}>
              <Text style={[s.heading, { color: c.warning, fontSize: 13.5 }]}>
                Atención: Tienes {money4.count} pago{money4.count === 1 ? '' : 's'} y lote{money4.count === 1 ? '' : 's'} listos para autorización
              </Text>
              <Text style={[s.small, { color: c.warning }]}>
                Monto total acumulado: {money(money4.total)}.
              </Text>
            </View>
          </View>
        ) : null}

        {money4 ? (
          <View style={[s.card, { padding: 0, gap: 0, overflow: 'hidden' }]}>
            <View style={[s.row, { padding: 16 }]}>
              <IconBox icon={Coins} color={ACCENT.indigo} />
              <View style={s.flex}>
                <Text style={s.heading}>Centro de Pagos y Aprobaciones</Text>
                <Text style={s.small}>Autoriza trabajos y comisiones con acreditación inmediata.</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 10, borderTopWidth: 1, borderColor: c.border, backgroundColor: c.subtle }}>
              {PAYMENTS.map(([kind, label, Icon]) => {
                const count = items.filter(item => item.kind === kind).length;
                const total = money4.bars.find(bar => bar.key === kind)?.value ?? 0;
                const active = tab === kind;
                return (
                  <Pressable
                    key={kind}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => setTab(kind)}
                    style={{ flexGrow: 1, flexBasis: 130, alignItems: 'center', paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: active ? c.border : 'transparent', backgroundColor: active ? c.surface : 'transparent' }}>
                    <View style={[s.row, { gap: 6 }]}>
                      <Icon size={13} color={active ? KIND_COLOR[kind] : c.faint} />
                      <Text style={[s.label, { color: active ? c.text : c.muted }]}>{label}</Text>
                    </View>
                    <Text style={[s.heading, { fontFamily: MONO }]}>{money(total)}</Text>
                    <Text style={[s.small, { fontSize: 10 }]}>{count} por aprobar</Text>
                  </Pressable>
                );
              })}
            </View>
            {selected.length ? (
              selected.slice(0, 5).map(row)
            ) : !complete ? (
              <Text style={[s.small, { textAlign: 'center', padding: 24, borderTopWidth: 1, borderColor: c.border }]}>
                {failed.length ? 'No se pudo cargar esta lista. Desliza para reintentar.' : 'Cargando…'}
              </Text>
            ) : (
              <View style={{ alignItems: 'center', gap: 8, padding: 24, borderTopWidth: 1, borderColor: c.border }}>
                <CircleCheck color={ACCENT.emerald} size={28} />
                <Text style={s.heading}>¡Todo al día!</Text>
                <Text style={[s.small, { textAlign: 'center' }]}>No hay nada esperando aprobación de pago aquí.</Text>
              </View>
            )}
            {selected.length > 5 ? (
              <Pressable accessibilityRole="button" onPress={() => openList(tab)} style={{ padding: 14, borderTopWidth: 1, borderColor: c.border }}>
                <Text style={[s.label, { color: c.primary, textAlign: 'center' }]}>Ver los {selected.length} →</Text>
              </Pressable>
            ) : null}
            <View style={[s.between, { padding: 16, borderTopWidth: 1, borderColor: c.border, backgroundColor: c.subtle }]}>
              <Text style={s.small}>Total pendiente por pagar:</Text>
              <Text style={[s.heading, { fontFamily: MONO }]}>{money(money4.total)}</Text>
            </View>
          </View>
        ) : null}

        {others.length ? (
          <View style={[s.card, { padding: 0, gap: 0, overflow: 'hidden' }]}>
            <View style={[s.row, { padding: 16 }]}>
              <IconBox icon={ClipboardCheck} color={ACCENT.amber} />
              <View style={s.flex}>
                <Text style={s.heading}>Solicitudes por atender</Text>
                <Text style={s.small}>Almacén, accesos, IMEI y tareas.</Text>
              </View>
              <Badge label={`${others.length} pendientes`} color={ACCENT.amber} />
            </View>
            {others.slice(0, 5).map(row)}
          </View>
        ) : null}

        {data ? <Text style={s.small}>Actualizado {dateText(data.fetchedAt)}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
