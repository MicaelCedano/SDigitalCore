import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CircleUserRound } from 'lucide-react-native';
import { Button, Card, Skeleton, useUI } from '../design-system/ui';
import { BarChart } from '../components/BarChart';
import { ErrorBox, useLoad } from '../components/common';
import { getHome } from '../api/endpoints';
import { dateText, money } from '../format';
import { useApp } from '../state/AppContext';
import type { RootRoutes } from '../navigation/types';
import {
  PENDING_KINDS,
  type PendingKind,
} from '../../../../lib/movil/contract';

export function HomeScreen() {
  const { s, c } = useUI();
  const { update } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const { data, busy, error, reload } = useLoad(getHome);
  const openPending = (kind?: PendingKind) =>
    navigation.navigate('Tabs', {
      screen: 'Pendientes',
      params: kind ? { kind } : undefined,
    });
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={s.screen}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl refreshing={busy} onRefresh={() => void reload()} />
        }>
        <View style={s.between}>
          <View style={s.flex}>
            <Text accessibilityRole="header" style={s.title}>
              Hola, {data?.greetingName ?? '…'}
            </Text>
            <Text style={s.subtitle}>Resumen de la operación</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mi cuenta"
            onPress={() => navigation.navigate('Account')}
            style={s.icon}>
            <CircleUserRound color={c.primary} size={24} />
          </Pressable>
        </View>
        {update ? (
          <Card>
            <Text style={s.heading}>Hay una versión nueva</Text>
            <Text style={s.subtitle}>{update.versionName}</Text>
            <Button
              label="Ver e instalar"
              onPress={() => navigation.navigate('Account')}
            />
          </Card>
        ) : null}
        <ErrorBox message={error} retry={() => void reload()} />
        {!data && busy ? <Skeleton /> : null}
        {data?.chart ? (
          <Card>
            <Text style={s.label}>{data.chart.title}</Text>
            <Text style={s.title}>{money(data.chart.total)}</Text>
            <Text style={s.small}>{data.chart.count} por aprobar</Text>
            <BarChart bars={data.chart.bars} />
            <Button label="Ver pendientes" onPress={() => openPending()} />
          </Card>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {data?.kpis.map(kpi => {
            const kind = PENDING_KINDS.find(value => value === kpi.key);
            return (
              <Pressable
                key={kpi.key}
                disabled={!kind}
                accessibilityRole={kind ? 'button' : 'text'}
                onPress={() => openPending(kind)}
                style={[s.card, { flexGrow: 1, flexBasis: 150, gap: 6 }]}>
                <Text style={s.label}>{kpi.label}</Text>
                <Text style={s.heading}>{kpi.value}</Text>
              </Pressable>
            );
          })}
        </View>
        {data ? (
          <Text style={s.small}>Actualizado {dateText(data.fetchedAt)}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
