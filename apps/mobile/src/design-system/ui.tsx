import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react-native';
import { useApp } from '../state/AppContext';

export const light = {
  background: '#F6F7FB',
  surface: '#FFFFFF',
  text: '#101828',
  muted: '#667085',
  border: '#EAECF0',
  primary: '#4F46E5',
  soft: '#EEF2FF',
  success: '#027A48',
  danger: '#B42318',
  warning: '#B54708',
};
export const dark = {
  background: '#0E1118',
  surface: '#191E29',
  text: '#F2F4F7',
  muted: '#A4ADBD',
  border: '#2B3240',
  primary: '#A5B4FC',
  soft: '#272D49',
  success: '#6CE9A6',
  danger: '#FDA29B',
  warning: '#FEC84B',
};
export function useUI() {
  const app = useApp();
  const c = app.dark ? dark : light;
  const s = useMemo(
    () =>
      StyleSheet.create({
        screen: { flex: 1, backgroundColor: c.background },
        content: { padding: 22, paddingBottom: 36, gap: 20 },
        title: {
          fontSize: 32,
          lineHeight: 38,
          fontWeight: '800',
          color: c.text,
          letterSpacing: -1.1,
        },
        subtitle: { fontSize: 14, lineHeight: 21, color: c.muted },
        label: { fontSize: 13, fontWeight: '600', color: c.muted },
        heading: {
          fontSize: 19,
          fontWeight: '700',
          color: c.text,
          letterSpacing: -0.4,
        },
        body: { fontSize: 15, lineHeight: 22, color: c.text },
        small: { fontSize: 12, lineHeight: 18, color: c.muted },
        row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
        between: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        },
        card: {
          backgroundColor: c.surface,
          borderRadius: 24,
          padding: 20,
          borderWidth: 1,
          borderColor: c.border,
          gap: 14,
        },
        input: {
          minHeight: 54,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
          paddingHorizontal: 16,
          paddingVertical: 13,
          color: c.text,
          fontSize: 16,
        },
        icon: {
          width: 48,
          height: 48,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 16,
          backgroundColor: c.soft,
        },
        pill: {
          alignSelf: 'flex-start',
          paddingHorizontal: 10,
          paddingVertical: 5,
          backgroundColor: c.soft,
          borderRadius: 20,
        },
        error: {
          padding: 14,
          borderRadius: 14,
          backgroundColor: app.dark ? '#3A2029' : '#FEF3F2',
          color: c.danger,
          fontSize: 14,
          lineHeight: 20,
        },
        divider: { height: 1, backgroundColor: c.border },
        flex: { flex: 1 },
        demo: {
          marginHorizontal: 22,
          marginTop: 12,
          paddingHorizontal: 12,
          paddingVertical: 7,
          borderRadius: 12,
          backgroundColor: c.soft,
        },
      }),
    [c, app.dark],
  );
  return { c, s };
}

export function Screen({
  children,
  title,
  eyebrow,
  subtitle,
  back,
  scroll = true,
  right,
}: {
  children: React.ReactNode;
  title: string;
  eyebrow?: string;
  subtitle?: string;
  back?: () => void;
  scroll?: boolean;
  right?: React.ReactNode;
}) {
  const { c, s } = useUI();
  const { mode } = useApp();
  const header = (
    <View style={{ gap: 10 }}>
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={back}
          style={[s.row, { minHeight: 44, alignSelf: 'flex-start' }]}
        >
          <ChevronLeft color={c.primary} size={22} />
          <Text style={[s.label, { color: c.primary }]}>Volver</Text>
        </Pressable>
      ) : null}
      <View style={s.between}>
        <View style={s.flex}>
          {eyebrow ? (
            <Text style={[s.label, { marginBottom: 7, letterSpacing: 1 }]}>
              {eyebrow.toUpperCase()}
            </Text>
          ) : null}
          <Text accessibilityRole="header" style={s.title}>
            {title}
          </Text>
        </View>
        {right}
      </View>
      {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
    </View>
  );
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={s.screen}>
      {mode === 'demo' ? (
        <View style={s.demo}>
          <Text style={[s.small, { color: c.primary, fontWeight: '600' }]}>
            MODO DEMO · Datos de ejemplo · Solo en este teléfono
          </Text>
        </View>
      ) : null}
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.content}
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[s.content, s.flex]}>
          {header}
          {children}
        </View>
      )}
    </SafeAreaView>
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
  const color = secondary ? (danger ? c.danger : c.primary) : '#FFFFFF';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => ({
        minHeight: 54,
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderRadius: 17,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 9,
        backgroundColor: secondary ? c.soft : danger ? '#B42318' : '#4F46E5',
        opacity: disabled || loading ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : Icon ? (
        <Icon color={color} size={19} />
      ) : null}
      <Text style={{ color, fontSize: 15, fontWeight: '700', flexShrink: 1 }}>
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
