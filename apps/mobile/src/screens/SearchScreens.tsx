import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  Pressable,
  Share,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowUpRight,
  Barcode,
  CalendarClock,
  ExternalLink,
  History,
  ScanLine,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import {
  Button,
  Card,
  Row,
  Screen,
  Skeleton,
  useUI,
} from '../design-system/ui';
import { demoResults, demoTasks, demoSearchResults } from '../data/demo';
import { QcReviewDetails } from './QcReviewDetails';
import {
  core,
  errorText,
  existingAppUrl,
  parseSearch,
  scannedQuery,
  validQuery,
  type ImeiResult,
} from '../services/native';
import { useApp } from '../state/AppContext';
import type { RootRoutes, TabRoutes } from '../navigation/types';

import { statusLabel } from '../services/status';
import { equipmentShareText } from '../services/share';

export function SearchScreen() {
  const { s, c } = useUI();
  const {
    mode,
    preferences,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
  } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const route = useRoute<RouteProp<TabRoutes, 'Buscar'>>();
  const [query, setQuery] = useState(route.params?.query ?? '');
  const [results, setResults] = useState<ImeiResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const requestId = useRef(0);
  useEffect(() => {
    if (route.params?.query) setQuery(route.params.query);
  }, [route.params?.query]);
  useEffect(() => {
    const id = ++requestId.current;
    const value = query.trim();
    setResults([]);
    setError('');
    setHasMore(false);
    setPage(1);
    if (!validQuery(value)) {
      setBusy(false);
      return;
    }
    setBusy(true);
    const timer = setTimeout(() => {
      const request =
        mode === 'demo'
          ? Promise.resolve({
              results: demoSearchResults(preferences.drafts).filter(item =>
                item.imei.includes(value),
              ),
              hasMore: false,
              page: 1,
            })
          : core.searchImei(value, 1).then(parseSearch);
      void request
        .then(data => {
          if (requestId.current === id) {
            setResults(data.results);
            setHasMore(data.hasMore);
          }
        })
        .catch(err => {
          if (requestId.current === id) setError(errorText(err));
        })
        .finally(() => {
          if (requestId.current === id) setBusy(false);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      requestId.current = id + 1;
    };
  }, [query, mode, preferences.drafts]);
  async function nextPage() {
    if (busy || !hasMore || mode !== 'live') return;
    const id = requestId.current;
    setBusy(true);
    setError('');
    try {
      const data = parseSearch(await core.searchImei(query.trim(), page + 1));
      if (id === requestId.current) {
        setResults(previous => [
          ...previous,
          ...data.results.filter(
            item => !previous.some(existing => existing.id === item.id),
          ),
        ]);
        setHasMore(data.hasMore);
        setPage(page + 1);
      }
    } catch (err) {
      if (id === requestId.current) setError(errorText(err));
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }
  function remember(value: string) {
    void addRecentSearch(value).catch(() => undefined);
  }
  function searchAgain(value: string) {
    setQuery(value);
    remember(value);
  }
  async function scan() {
    try {
      const value = await core.scan();
      if (value) searchAgain(scannedQuery(value));
    } catch (err) {
      Alert.alert('Escanear código', errorText(err));
    }
  }
  const hasQuery = validQuery(query.trim());
  return (
    <Screen
      title="Buscar equipo"
      eyebrow="Consulta IMEI"
      subtitle="Encuentra su recorrido, estado y documentos."
      scroll={false}
    >
      <View style={s.row}>
        <TextInput
          testID="imei-query"
          accessibilityLabel="IMEI o número de serie"
          value={query}
          onChangeText={setQuery}
          style={[s.input, s.flex]}
          placeholder="IMEI o número de serie"
          placeholderTextColor={c.muted}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={80}
          returnKeyType="search"
          onSubmitEditing={() => remember(query)}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Escanear código IMEI"
          onPress={() => void scan()}
          style={[s.icon, { height: 54, width: 54 }]}
        >
          <ScanLine color={c.primary} size={26} />
        </Pressable>
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      ) : null}
      {busy && results.length === 0 ? <Skeleton /> : null}
      {!hasQuery ? (
        <>
        <Card>
          <Search color={c.primary} size={30} />
          <Text style={s.heading}>Cada equipo tiene una historia</Text>
          <Text style={s.subtitle}>
            Escribe al menos 3 caracteres o escanea su código para empezar.
          </Text>
          {mode === 'demo' ? (
            <Button
              label="Probar con un IMEI de ejemplo"
              secondary
              onPress={() => setQuery(demoResults[0].imei)}
            />
          ) : (
            <Text style={s.small}>
              Solo se muestran datos permitidos para tu cuenta.
            </Text>
          )}
        </Card>
        {recentSearches.length > 0 ? (
          <Card>
            <View style={s.between}>
              <View style={[s.row, { alignItems: 'center' }]}>
                <History color={c.primary} size={20} />
                <Text style={s.heading}>Búsquedas recientes</Text>
              </View>
              <Pressable
                testID="clear-recent-searches"
                accessibilityRole="button"
                accessibilityLabel="Borrar búsquedas recientes"
                hitSlop={10}
                onPress={() => void clearRecentSearches().catch(() => undefined)}
                style={[s.row, { alignItems: 'center' }]}
              >
                <Trash2 color={c.danger} size={18} />
                <Text style={[s.small, { color: c.danger, fontWeight: '700' }]}>
                  Borrar
                </Text>
              </Pressable>
            </View>
            {recentSearches.map(value => (
              <Pressable
                key={value}
                testID={`recent-search-${value}`}
                accessibilityRole="button"
                accessibilityLabel={`Buscar de nuevo ${value}`}
                onPress={() => searchAgain(value)}
                style={[s.between, { paddingVertical: 8 }]}
              >
                <Text style={[s.body, { fontFamily: 'monospace' }]}>
                  {value}
                </Text>
                <ArrowUpRight size={17} color={c.primary} />
              </Pressable>
            ))}
            <Text style={s.small}>
              {mode === 'demo'
                ? 'Solo de la demo. Se guardan en este teléfono.'
                : 'Se guardan en este teléfono y se borran al cerrar sesión.'}
            </Text>
          </Card>
        ) : null}
        </>
      ) : !busy && !error && results.length === 0 ? (
        <Card>
          <Text style={s.heading}>No encontramos coincidencias</Text>
          <Text style={s.subtitle}>
            Revisa el IMEI o prueba con otra parte del número.
          </Text>
        </Card>
      ) : null}
      <FlatList
        data={results}
        keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
        style={s.flex}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              remember(validQuery(item.imei) ? item.imei : query);
              navigation.navigate('Detail', { item });
            }}
            style={s.card}
          >
            <View style={s.between}>
              <Text style={[s.label, { color: c.primary }]}>
                {item.sourceLabel}
              </Text>
              <ArrowUpRight size={19} color={c.primary} />
            </View>
            <Text style={s.heading}>{item.title}</Text>
            <Text style={[s.body, { fontFamily: 'monospace' }]}>
              {item.imei}
            </Text>
            <Text style={s.small}>
              {item.documentNumber} · {statusLabel(item.status)}
            </Text>
            {item.qcReview ? (
              <>
                <Text style={s.body}>
                  Revisado por:{' '}
                  {item.qcReview.reviewerName || 'Revisor no registrado'}
                </Text>
                <Text style={s.small} numberOfLines={2}>
                  {item.qcReview.functionalityNotes ||
                    item.qcReview.physicalNotes ||
                    'Sin observaciones registradas.'}
                </Text>
              </>
            ) : null}
          </Pressable>
        )}
        ListFooterComponent={
          hasMore ? (
            <Button
              label="Cargar más resultados"
              secondary
              loading={busy}
              onPress={() => void nextPage()}
            />
          ) : undefined
        }
      />
    </Screen>
  );
}

export function DetailScreen() {
  const { s, c } = useUI();
  const { mode } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const {
    params: { item },
  } = useRoute<RouteProp<RootRoutes, 'Detail'>>();
  let date = 'Sin fecha';
  if (!Number.isNaN(Date.parse(item.date)))
    date = new Intl.DateTimeFormat('es-DO', {
      dateStyle: 'medium',
      timeZone: 'America/Santo_Domingo',
    }).format(new Date(item.date));
  return (
    <Screen
      title="Detalle del equipo"
      eyebrow={item.sourceLabel}
      back={() => navigation.goBack()}
    >
      <Card>
        <View style={s.icon}>
          <Barcode color={c.primary} size={28} />
        </View>
        <Text style={s.title}>{item.title}</Text>
        <Text
          selectable
          style={[s.body, { fontFamily: 'monospace', fontSize: 19 }]}
        >
          {item.imei}
        </Text>
        <View style={s.pill}>
          <Text style={[s.small, { color: c.primary, fontWeight: '700' }]}>
            {statusLabel(item.status)}
          </Text>
        </View>
      </Card>
      <Card>
        <Row
          icon={ShieldCheck}
          title={item.documentNumber}
          subtitle="Documento o lote relacionado"
        />
        <View style={s.divider} />
        <Row
          icon={CalendarClock}
          title={date}
          subtitle="Fecha del registro · República Dominicana"
        />
        <Text style={s.subtitle}>{item.detail}</Text>
      </Card>
      {item.source === 'qc' ? <QcReviewDetails review={item.qcReview} /> : null}
      <Button
        testID="share-equipment"
        label="Compartir ficha"
        icon={Share2}
        secondary
        onPress={() => {
          void Share.share({
            title: 'Ficha del equipo',
            message: equipmentShareText(item),
          }).catch(() =>
            Alert.alert(
              'No se pudo compartir',
              'Intenta de nuevo o copia el IMEI manualmente.',
            ),
          );
        }}
      />
      {mode === 'demo' ? (
        demoTasks.some(task => task.id === item.id) ? (
          <Button
            label="Probar revisión QC"
            onPress={() => navigation.navigate('Review', { taskId: item.id })}
          />
        ) : null
      ) : (
        <Button
          label="Abrir registro en SDigitalCore actual"
          icon={ExternalLink}
          onPress={() => {
            void Linking.openURL(existingAppUrl(item.href)).catch(() =>
              Alert.alert(
                'No se pudo abrir',
                'Revisa el navegador de tu teléfono.',
              ),
            );
          }}
        />
      )}
      <Text style={s.small}>
        {mode === 'demo'
          ? 'Este equipo es ficticio. Los cambios de prueba se guardan localmente.'
          : 'La consulta proviene de tu sistema. Para operar sobre el registro se abrirá el navegador, con su propia sesión.'}
      </Text>
    </Screen>
  );
}
