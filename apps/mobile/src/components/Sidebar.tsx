import React, { useSyncExternalStore } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BriefcaseBusiness,
  ClipboardCheck,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Lock,
  ScanSearch,
  Search,
  Settings,
  ShieldCheck,
  WalletCards,
  Warehouse,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { FONT, useUI } from '../design-system/ui';
import { useApp } from '../state/AppContext';
import { nav, shell } from '../navigation/shell';
import type { WorkspaceKey } from '../../../../lib/mobile/workspace-contract';

type Item = { label: string; icon: LucideIcon; route: string; module?: WorkspaceKey };

// Mismo orden, nombres e iconos que el menú de la web.
const SECTIONS: [string, Item[]][] = [
  [
    'Inicio',
    [
      { label: 'Dashboard', icon: LayoutDashboard, route: 'Inicio' },
      { label: 'Pendientes por aprobar', icon: ClipboardCheck, route: 'Pendientes' },
      { label: 'Buscar IMEI', icon: Search, route: 'Buscar' },
      { label: 'Centro de trabajo', icon: BriefcaseBusiness, route: 'Module', module: 'centro-trabajo' },
    ],
  ],
  [
    'Operaciones',
    [
      { label: 'Almacén', icon: Warehouse, route: 'Module', module: 'almacen' },
      { label: 'Control de Calidad', icon: ScanSearch, route: 'Module', module: 'qc' },
      { label: 'Reparaciones', icon: Wrench, route: 'Module', module: 'reparaciones' },
      { label: 'Desbloqueos', icon: Lock, route: 'Module', module: 'desbloqueos' },
      { label: 'Gestión de Garantías', icon: ShieldCheck, route: 'Module', module: 'garantias' },
      { label: 'Recibo de mercancía', icon: ClipboardList, route: 'Module', module: 'recibos' },
    ],
  ],
  [
    'Comercial',
    [
      { label: 'Mi Wallet', icon: WalletCards, route: 'Module', module: 'wallet' },
      { label: 'Facturas', icon: FileText, route: 'Module', module: 'facturas' },
    ],
  ],
  [
    'Administración',
    [{ label: 'Configuración', icon: Settings, route: 'Module', module: 'configuracion' }],
  ],
];

/** `close` solo existe cuando el menú va encima; en tabletas está siempre visible. */
export function Sidebar({ current, close }: { current: string; close?: () => void }) {
  const { c } = useUI();
  const { modules } = useApp();
  const allowed = new Set(modules.map(module => module.key));
  const open = (item: Item) => {
    shell.closeDrawer();
    if (item.module) nav.go('Module', { module: item.module });
    else nav.go('Tabs', { screen: item.route });
  };
  return (
    <SafeAreaView edges={['top', 'bottom', 'left']} style={{ flex: 1, backgroundColor: c.surface }}>
      <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, borderBottomWidth: 1, borderColor: c.border }}>
        <View style={{ width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          <Image source={require('../assets/logo.png')} style={{ width: 28, height: 28 }} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: FONT, fontSize: 15, fontWeight: '700', color: c.text }}>SDigitalCore</Text>
          <Text style={{ fontFamily: FONT, fontSize: 10, fontWeight: '600', color: c.primary }}>Enterprise Suite</Text>
        </View>
        {close ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar menú" onPress={close} hitSlop={10}>
            <X color={c.faint} size={19} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView contentContainerStyle={{ padding: 12, gap: 16 }}>
        {SECTIONS.map(([section, items]) => {
          const visible = items.filter(item => !item.module || allowed.has(item.module));
          if (!visible.length) return null;
          return (
            <View key={section} style={{ gap: 2 }}>
              <Text style={{ fontFamily: FONT, fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: c.faint, paddingHorizontal: 12, marginBottom: 4, textTransform: 'uppercase' }}>
                {section}
              </Text>
              {visible.map(item => {
                const active = current === (item.module ?? item.route);
                const Icon = item.icon;
                return (
                  <Pressable
                    key={item.label}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => open(item)}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: 12, backgroundColor: active ? c.soft : 'transparent' }}>
                    <Icon size={18} color={active ? c.primary : c.faint} />
                    <Text style={{ fontFamily: FONT, fontSize: 13, fontWeight: active ? '600' : '500', color: active ? c.primary : c.secondary }}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

/** En el teléfono el menú se abre encima, igual que en la web móvil. */
export function Drawer({ current }: { current: string }) {
  const { drawer } = useSyncExternalStore(shell.subscribe, shell.get);
  return (
    <Modal visible={drawer} transparent animationType="fade" statusBarTranslucent onRequestClose={shell.closeDrawer}>
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: 'rgba(2,6,24,0.4)' }}>
        <View style={{ width: 276, maxWidth: '82%' }}>
          <Sidebar current={current} close={shell.closeDrawer} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar navegación" onPress={shell.closeDrawer} style={{ flex: 1 }} />
      </View>
    </Modal>
  );
}
