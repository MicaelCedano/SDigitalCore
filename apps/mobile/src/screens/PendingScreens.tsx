import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Badge, MONO, Screen, Skeleton, TopBar, useUI } from '../design-system/ui';
import { shell } from '../navigation/shell';
import { KIND_COLOR } from '../services/status';
import { Chip, ErrorBox, useLoad } from '../components/common';
import { getPending } from '../api/endpoints';
import { dateText, money } from '../format';
import type { RootRoutes, TabRoutes } from '../navigation/types';
import {
  PENDING_KINDS,
  PENDING_LABELS,
  type PendingItem,
  type PendingKind,
} from '../../../../lib/movil/contract';
import { PendingDetail } from './PendingDetail';

export function PendingScreen() {
  const { s, c } = useUI();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const { params } = useRoute<RouteProp<TabRoutes, 'Pendientes'>>();
  // Tabletas y plegables abiertos: lista y detalle lado a lado.
  const wide = useWindowDimensions().width >= 720;
  const { data, busy, error, reload } = useLoad(getPending);
  const [filter, setFilter] = useState<PendingKind | null>(null);
  const [selected, setSelected] = useState<PendingItem | null>(null);
  useEffect(() => {
    if (params?.kind) setFilter(params.kind);
  }, [params]);
  const items = data?.items ?? [];
  useEffect(() => {
    if (data) shell.setPending(data.items.length);
  }, [data]);
  const visible = items.filter(item => !filter || item.kind === filter);
  const open = (item: PendingItem) =>
    wide
      ? setSelected(item)
      : navigation.navigate('Pending', { kind: item.kind, id: item.id });

  const list = (
    <FlatList
      data={visible}
      keyExtractor={item => `${item.kind}:${item.id}`}
      refreshing={busy}
      onRefresh={() => void reload()}
      contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}>
            <Chip
              label={`Todo (${items.length})`}
              active={!filter}
              onPress={() => setFilter(null)}
            />
            {PENDING_KINDS.filter(kind =>
              items.some(item => item.kind === kind),
            ).map(kind => (
              <Chip
                key={kind}
                label={`${PENDING_LABELS[kind]} (${
                  items.filter(item => item.kind === kind).length
                })`}
                active={filter === kind}
                onPress={() => setFilter(kind)}
              />
            ))}
          </ScrollView>
          <ErrorBox
            message={[error, ...(data?.errors ?? [])].filter(Boolean).join('\n')}
            retry={() => void reload()}
          />
          {!data && busy ? <Skeleton /> : null}
        </View>
      }
      ListEmptyComponent={
        data && !busy ? (
          <Text style={s.subtitle}>No tienes pendientes.</Text>
        ) : undefined
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => open(item)}
          style={[
            s.card,
            { gap: 4 },
            wide && selected?.id === item.id ? { borderColor: c.primary } : null,
          ]}>
          <View style={s.between}>
            <Badge label={PENDING_LABELS[item.kind]} color={KIND_COLOR[item.kind]} />
            <Text style={s.small}>{dateText(item.date)}</Text>
          </View>
          <View style={s.between}>
            <Text style={[s.heading, s.flex]}>{item.title}</Text>
            {item.amount !== null ? (
              <Text style={[s.heading, { fontFamily: MONO }]}>{money(item.amount)}</Text>
            ) : null}
          </View>
          <Text style={s.small}>
            <Text style={s.code}>{item.code}</Text> · {item.subtitle}
          </Text>
        </Pressable>
      )}
    />
  );

  if (!wide)
    return (
      <Screen
        bar="Pendientes"
        title="Trabajos por Aprobar y Pagar"
        subtitle="Pagos y solicitudes que esperan tu respuesta."
        scroll={false}>
        {list}
      </Screen>
    );
  return (
    <SafeAreaView
      edges={['top', 'right', 'bottom']}
      style={[s.screen, { backgroundColor: c.surface }]}>
      <TopBar title="Pendientes" />
      <View style={[s.screen, { flexDirection: 'row' }]}>
      <View style={{ width: 340, padding: 16, gap: 14 }}>
        <Text accessibilityRole="header" style={s.title}>
          Por aprobar y pagar
        </Text>
        {list}
      </View>
      <View style={[s.flex, { borderLeftWidth: 1, borderColor: c.border }]}>
        {selected ? (
          <PendingDetail
            key={`${selected.kind}:${selected.id}`}
            kind={selected.kind}
            id={selected.id}
            done={() => {
              setSelected(null);
              void reload();
            }}
          />
        ) : (
          <Text style={[s.subtitle, { padding: 24 }]}>
            Elige un pendiente para ver el detalle.
          </Text>
        )}
      </View>
      </View>
    </SafeAreaView>
  );
}

export function PendingDetailScreen() {
  const { s, c } = useUI();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const { params } = useRoute<RouteProp<RootRoutes, 'Pending'>>();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[s.screen, { backgroundColor: c.surface }]}>
      <TopBar title={PENDING_LABELS[params.kind]} back={() => navigation.goBack()} />
      <View style={s.screen}>
        <PendingDetail
          key={`${params.kind}:${params.id}`}
          kind={params.kind}
          id={params.id}
          done={() => navigation.goBack()}
        />
      </View>
    </SafeAreaView>
  );
}
