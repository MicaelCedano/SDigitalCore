import React, { useMemo, useSyncExternalStore } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Menu,
  Search,
  type LucideIcon,
} from 'lucide-react-native';
import { useApp } from '../state/AppContext';
import { nav, shell } from '../navigation/shell';

// Misma paleta que la web (slate, indigo y violeta de Tailwind); el modo oscuro es propio de la app.
export const light = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  subtle: '#F8FAFC',
  text: '#0F172B',
  secondary: '#45556C',
  muted: '#62748E',
  faint: '#90A1B9',
  border: '#E2E8F0',
  primary: '#4F39F6',
  soft: '#EEF2FF',
  success: '#007A55',
  danger: '#C70036',
  warning: '#BB4D00',
};
export const dark: typeof light = {
  background: '#0B1020',
  surface: '#141A2B',
  subtle: '#1B2236',
  text: '#F1F5F9',
  secondary: '#CAD5E2',
  muted: '#90A1B9',
  faint: '#62748E',
  border: '#252D42',
  primary: '#A3B3FF',
  soft: '#232A4A',
  success: '#5EE9B5',
  danger: '#FFA1AD',
  warning: '#FFD230',
};
/** Acentos de las tarjetas de la web. */
export const ACCENT = {
  indigo: '#4F39F6',
  violet: '#7F22FE',
  rose: '#EC003F',
  amber: '#E17100',
  blue: '#155DFC',
  emerald: '#009966',
};
export const MONO = 'monospace';
export const FONT = 'Inter';
export function useUI() {
  const app = useApp();
  const c = app.dark ? dark : light;
  const s = useMemo(
    () =>
      StyleSheet.create({
        screen: { flex: 1, backgroundColor: c.background },
        content: { padding: 16, width: '100%', maxWidth: 760, alignSelf: 'center', paddingBottom: 36, gap: 16 },
        title: {
          fontFamily: FONT, fontSize: 22, lineHeight: 28, fontWeight: '700', color: c.text, letterSpacing: -0.6 },
        subtitle: {
          fontFamily: FONT, fontSize: 12.5, lineHeight: 18, color: c.muted },
        label: {
          fontFamily: FONT, fontSize: 12, fontWeight: '600', color: c.muted },
        heading: {
          fontFamily: FONT, fontSize: 15, lineHeight: 20, fontWeight: '700', color: c.text, letterSpacing: -0.2 },
        body: {
          fontFamily: FONT, fontSize: 13.5, lineHeight: 20, color: c.text },
        small: {
          fontFamily: FONT, fontSize: 12, lineHeight: 17, color: c.muted },
        code: {
          fontFamily: MONO, fontSize: 12, fontWeight: '700', color: c.primary },
        figure: {
          fontFamily: MONO, fontSize: 22, fontWeight: '700', color: c.text, letterSpacing: -0.5 },
        row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
        between: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        },
        card: {
          backgroundColor: c.surface,
          borderRadius: 16,
          padding: 16,
          borderWidth: 1,
          borderColor: c.border,
          gap: 12,
          elevation: app.dark ? 0 : 1,
          shadowColor: '#0F172B',
        },
        input: {
          fontFamily: FONT,
          minHeight: 46,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
          paddingHorizontal: 14,
          paddingVertical: 10,
          color: c.text,
          fontSize: 14,
        },
        icon: {
          width: 40,
          height: 40,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 12,
          backgroundColor: c.soft,
        },
        pill: {
          alignSelf: 'flex-start',
          paddingHorizontal: 10,
          paddingVertical: 3,
          backgroundColor: c.soft,
          borderRadius: 20,
        },
        error: {
          fontFamily: FONT,
          padding: 12,
          borderRadius: 12,
          backgroundColor: app.dark ? '#3A2029' : '#FFF1F2',
          color: c.danger,
          fontSize: 13,
          lineHeight: 19,
        },
        divider: { height: 1, backgroundColor: c.border },
        flex: { flex: 1 },
      }),
    [c, app.dark],
  );
  return { c, s };
}

export function Screen({
  children,
  title,
  bar,
  eyebrow,
  subtitle,
  back,
  scroll = true,
  right,
}: {
  children: React.ReactNode;
  title?: string;
  /** Título de la barra superior, como en la web. */
  bar?: string;
  eyebrow?: string;
  subtitle?: string;
  back?: () => void;
  scroll?: boolean;
  right?: React.ReactNode;
}) {
  const { s, c } = useUI();
  const header = title ? (
    <View style={{ gap: 4 }}>
      {eyebrow ? <Text style={s.label}>{eyebrow}</Text> : null}
      <View style={s.between}>
        <Text accessibilityRole="header" style={[s.title, s.flex]}>
          {title}
        </Text>
        {right}
      </View>
      {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
    </View>
  ) : null;
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[s.screen, { backgroundColor: c.surface }]}>
      <TopBar title={bar ?? 'SDigitalCore'} back={back} />
      <View style={s.screen}>
        {scroll ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.content}>
            {header}
            {children}
          </ScrollView>
        ) : (
          <View style={[s.content, s.flex, { paddingBottom: 0 }]}>
            {header}
            {children}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

/** Barra superior de la web: menú, título, búsqueda, avisos y usuario. */
export function TopBar({ title, back }: { title: string; back?: () => void }) {
  const { c } = useUI();
  const { user } = useApp();
  const wide = useWindowDimensions().width >= 720;
  const { pending } = useSyncExternalStore(shell.subscribe, shell.get);
  const initials = (user?.name || user?.email || 'U')
    .split(' ')
    .slice(0, 2)
    .map((part: string) => part[0])
    .join('')
    .toUpperCase();
  const button = { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <View
      style={{
        height: 60,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        gap: 4,
        backgroundColor: c.surface,
        borderBottomWidth: 1,
        borderColor: c.border,
      }}>
      {back ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={back} style={button}>
          <ArrowLeft color={c.muted} size={20} />
        </Pressable>
      ) : wide ? (
        <View style={{ width: 8 }} />
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir navegación" onPress={shell.openDrawer} style={button}>
          <Menu color={c.muted} size={20} />
        </Pressable>
      )}
      <Text
        numberOfLines={1}
        style={{ flex: 1, fontFamily: FONT, fontSize: 16, fontWeight: '700', letterSpacing: -0.3, color: c.text }}>
        {title}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Buscar un IMEI" onPress={() => nav.go('Tabs', { screen: 'Buscar' })} style={button}>
        <Search color={c.muted} size={18} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Pendientes" onPress={() => nav.go('Tabs', { screen: 'Pendientes' })} style={button}>
        <Bell color={c.muted} size={18} />
        {pending > 0 ? (
          <View style={{ position: 'absolute', top: 6, right: 4, minWidth: 17, height: 17, paddingHorizontal: 3, borderRadius: 9, backgroundColor: ACCENT.rose, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: FONT, color: '#FFFFFF', fontSize: 10, fontWeight: '700' }}>
              {pending > 99 ? '99+' : pending}
            </Text>
          </View>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mi cuenta"
        onPress={() => nav.go('Account')}
        style={{ width: 36, height: 36, marginLeft: 4, marginRight: 4, borderRadius: 18, backgroundColor: ACCENT.violet, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: FONT, color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>{initials}</Text>
      </Pressable>
    </View>
  );
}

/** Etiqueta redondeada de la web. */
export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20, backgroundColor: `${color}14`, borderWidth: 1, borderColor: `${color}30`, flexShrink: 1 }}>
      <Text style={{ fontFamily: FONT, fontSize: 11, fontWeight: '700', color }}>{label}</Text>
    </View>
  );
}

/** Cuadro de color con el icono, como en las tarjetas de la web. */
export function IconBox({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  return (
    <View style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: `${color}14`, borderWidth: 1, borderColor: `${color}1F` }}>
      <Icon color={color} size={18} />
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { s } = useUI();
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  icon: Icon,
  secondary,
  loading,
  disabled,
  danger,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  secondary?: boolean;
  loading?: boolean;
  disabled?: boolean;
  danger?: boolean;
  testID?: string;
}) {
  const { c } = useUI();
  const color = secondary ? (danger ? c.danger : c.secondary) : '#FFFFFF';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 16,
        paddingVertical: 11,
        borderRadius: 12,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 9,
        backgroundColor: secondary ? c.surface : danger ? ACCENT.rose : ACCENT.indigo,
        borderWidth: secondary ? 1 : 0,
        borderColor: c.border,
        opacity: disabled || loading ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : Icon ? (
        <Icon color={color} size={16} />
      ) : null}
      <Text style={{ fontFamily: FONT, color, fontSize: 13, fontWeight: '700', flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Row({
  icon: Icon,
  title,
  subtitle,
  onPress,
  trailing,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  trailing?: React.ReactNode;
}) {
  const { c, s } = useUI();
  const content = (
    <>
      <View style={s.icon}>
        <Icon size={22} color={c.primary} />
      </View>
      <View style={s.flex}>
        <Text style={[s.body, { fontWeight: '600' }]}>{title}</Text>
        {subtitle ? <Text style={s.small}>{subtitle}</Text> : null}
      </View>
      {trailing ??
        (onPress ? <ChevronRight size={19} color={c.muted} /> : null)}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        { minHeight: 60, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={[s.row, { minHeight: 60 }]}>{content}</View>
  );
}

export function Skeleton() {
  const { c, s } = useUI();
  return (
    <Card>
      <View accessibilityLabel="Cargando" style={{ gap: 14 }}>
        {[84, 100, 65].map((width, i) => (
          <View
            key={i}
            style={{
              height: i === 0 ? 22 : 13,
              width: `${width}%`,
              backgroundColor: c.border,
              borderRadius: 8,
            }}
          />
        ))}
      </View>
      <ActivityIndicator color={c.primary} />
      <Text style={s.small}>Consultando tu información…</Text>
    </Card>
  );
}
