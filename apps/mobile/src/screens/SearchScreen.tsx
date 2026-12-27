import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { ScanLine } from 'lucide-react-native';
import { Button, Card, MONO, Screen, Skeleton, useUI } from '../design-system/ui';
import { ErrorBox } from '../components/common';
import { QcReviewDetails } from './QcReviewDetails';
import { searchImei, type SearchResult } from '../api/endpoints';
import { dateText } from '../format';
import { statusLabel } from '../services/status';
import { native } from '../native';
import { errorText, scannedQuery } from '../services/native';
import type { TabRoutes } from '../navigation/types';

export function SearchScreen() {
  const { s, c } = useUI();
  const route = useRoute<RouteProp<TabRoutes, 'Buscar'>>();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  useEffect(() => {
    if (route.params?.query) setQuery(route.params.query);
  }, [route.params]);
  useEffect(() => {
    const id = ++generation.current;
    const value = query.trim();
    setResults([]);
    setError('');
    setHasMore(false);
    if (value.length < 3) {
      setBusy(false);
      return;
    }
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchImei(value, 1);
        if (generation.current !== id) return;
        setResults(data.results);
        setHasMore(data.hasMore);
        setPage(1);
      } catch (err) {
        if (generation.current === id) setError(errorText(err));
      } finally {
        if (generation.current === id) setBusy(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  async function more() {
    const id = generation.current;
    setBusy(true);
    try {
      const data = await searchImei(query.trim(), page + 1);
      if (generation.current !== id) return;
      setResults(previous => [...previous, ...data.results]);
      setHasMore(data.hasMore);
      setPage(page + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function scan() {
    try {
      const value = await native.scan();
      if (value) setQuery(scannedQuery(value).slice(0, 80));
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <Screen
      bar="Buscar IMEI"
      title="Historial por IMEI"
      subtitle="Busca un equipo en garantías, control de calidad, reparaciones y desbloqueos."
      scroll={false}>
      <View style={s.row}>
        <TextInput
          accessibilityLabel="Buscar IMEI"
          placeholder="IMEI, serie o código"
          placeholderTextColor={c.muted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          maxLength={80}
          style={[s.input, s.flex]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Escanear IMEI"
          onPress={() => void scan()}
          style={s.icon}>
          <ScanLine color={c.primary} size={23} />
        </Pressable>
      </View>
      <ErrorBox message={error} />
      <FlatList
        data={results}
        keyExtractor={item => item.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        ListEmptyComponent={
          busy ? (
            <Skeleton />
          ) : (
            <Text style={s.subtitle}>
              {query.trim().length < 3
                ? 'Escribe al menos 3 caracteres o escanea el equipo.'
                : 'Sin resultados.'}
            </Text>
          )
        }
        renderItem={({ item }) => (
          <Card>
            <View style={s.between}>
              <Text style={[s.label, { color: c.primary }]}>
                {item.sourceLabel} · {item.documentNumber}
              </Text>
              <Text style={s.small}>{dateText(item.date)}</Text>
            </View>
            <Text style={s.heading}>{item.title}</Text>
            <Text selectable style={s.body}>
              IMEI <Text style={{ fontFamily: MONO }}>{item.imei}</Text>
            </Text>
            <Text style={s.small}>{item.detail.replace(/Estado: ([A-Z_]+)/, (_, value: string) => `Estado: ${statusLabel(value)}`)}</Text>
            {item.qcReview !== undefined ? (
              <QcReviewDetails review={item.qcReview} />
            ) : null}
          </Card>
        )}
        ListFooterComponent={
          hasMore ? (
            <Button
              label="Ver más"
              secondary
              loading={busy}
              onPress={() => void more()}
            />
          ) : undefined
        }
      />
    </Screen>
  );
}
