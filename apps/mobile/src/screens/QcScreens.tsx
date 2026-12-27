import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  useFocusEffect,
  useNavigation,
  usePreventRemove,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Camera,
  Check,
  ClipboardCheck,
  ImagePlus,
  RefreshCw,
  Save,
  ScanLine,
  TriangleAlert,
} from 'lucide-react-native';
import {
  QC_CHECKLIST,
  type QcDetail,
  type QcPage,
  type QcResult,
} from '../../../../lib/mobile/qc-contract';
import {
  Badge,
  Button,
  Card,
  MONO,
  Screen,
  Skeleton,
  useUI,
} from '../design-system/ui';
import { dialog } from '../components/Dialog';
import { useApp } from '../state/AppContext';
import {
  core,
  errorText,
  pickEvidencePhoto,
  scannedQuery,
} from '../services/native';
import {
  parseQcDetail,
  parseQcPage,
  qcErrorCode,
  QcSubmission,
  type PendingPhoto,
} from '../services/qc';
import { statusColor } from '../services/status';
import type { RootRoutes } from '../navigation/types';

const dateText = (value: string) =>
  new Intl.DateTimeFormat('es-DO', {
    timeZone: 'America/Santo_Domingo',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
const resultText = (result: string | null) =>
  result === 'FUNCTIONAL'
    ? 'Funcional'
    : result === 'NON_FUNCTIONAL'
    ? 'No funcional'
    : 'Pendiente';

function useQcFailure() {
  const { leave, reloadModules } = useApp();
  return useCallback(
    (error: unknown) => {
      if (qcErrorCode(error) === 'CORE_AUTH') void leave();
      if (qcErrorCode(error) === 'CORE_FORBIDDEN') reloadModules();
    },
    [leave, reloadModules],
  );
}

export function QcListScreen({ back }: { back?: () => void }) {
  const { s, c } = useUI();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const fail = useQcFailure();
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<QcPage | null>(null);
  const [busy, setBusy] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const moreLock = useRef(false);
  useFocusEffect(
    useCallback(() => {
      setAttempt(value => value + 1);
    }, []),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setAttempt(value => value + 1);
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    const id = ++generation.current;
    setData(null);
    setBusy(true);
    setError('');
    moreLock.current = false;
    setMoreBusy(false);
    const timer = setTimeout(
      () => {
        void core
          .qcList(query.trim(), 1)
          .then(parseQcPage)
          .then(value => {
            if (id === generation.current) setData(value);
          })
          .catch(err => {
            if (id === generation.current) {
              setError(errorText(err));
              fail(err);
            }
          })
          .finally(() => {
            if (id === generation.current) setBusy(false);
          });
      },
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      generation.current = id + 1;
    };
  }, [query, attempt, fail]);
  async function more() {
    if (!data?.hasMore || moreLock.current || busy) return;
    moreLock.current = true;
    setMoreBusy(true);
    const id = generation.current;
    try {
      const next = parseQcPage(await core.qcList(query.trim(), data.page + 1));
      if (id === generation.current)
        setData({
          ...next,
          devices: [
            ...data.devices,
            ...next.devices.filter(
              d => !data.devices.some(previous => previous.id === d.id),
            ),
          ],
        });
    } catch (err) {
      if (id === generation.current) {
        setError(errorText(err));
        fail(err);
      }
    } finally {
      if (id === generation.current) {
        moreLock.current = false;
        setMoreBusy(false);
      }
    }
  }
  async function scan() {
    try {
      const value = await core.scan();
      if (value) setQuery(scannedQuery(value));
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <Screen
      bar="Control de calidad"
      title="Equipos por revisar"
      subtitle="Equipos asignados a tu cuenta. Administración puede consultar todos los lotes activos."
      back={back}
      scroll={false}
    >
      <View style={s.row}>
        <TextInput
          accessibilityLabel="Buscar equipo de Calidad"
          value={query}
          onChangeText={setQuery}
          maxLength={80}
          placeholder="IMEI, serie o modelo"
          placeholderTextColor={c.muted}
          style={[s.input, s.flex]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Escanear equipo de Calidad"
          onPress={() => void scan()}
          style={s.icon}
        >
          <ScanLine color={c.primary} size={23} />
        </Pressable>
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      ) : null}
      {busy ? <Skeleton /> : null}
      <FlatList
        data={data?.devices ?? []}
        keyExtractor={item => item.id}
        refreshing={busy}
        onRefresh={() => setAttempt(value => value + 1)}
        renderItem={({ item }) => (
          <Card style={{ marginBottom: 12 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate('QcDevice', { deviceId: item.id })
              }
              style={{ gap: 5 }}>
              <View style={s.between}>
                <Text style={s.code}>{item.batchNumber ?? 'Sin lote'}</Text>
                <Badge
                  label={(item.result ? resultText(item.result) : 'Pendiente QC').toUpperCase()}
                  color={statusColor(item.result ?? 'PENDING_QC')}
                />
              </View>
              <Text style={s.heading}>{item.model}</Text>
              <Text style={[s.small, { fontFamily: MONO }]}>{item.imei}</Text>
              {item.assignee ? (
                <Text style={s.small}>Asignado a {item.assignee}</Text>
              ) : null}
            </Pressable>
          </Card>
        )}
        ListEmptyComponent={
          !busy && !error ? (
            <Text style={s.body}>
              No hay equipos asignados que coincidan con la búsqueda.
            </Text>
          ) : undefined
        }
        ListFooterComponent={
          <View style={{ gap: 12, paddingVertical: 8 }}>
            {data?.hasMore ? (
              <Button
                label="Ver más equipos"
                secondary
                loading={moreBusy}
                onPress={() => void more()}
              />
            ) : null}
            <Button
              label="Actualizar Calidad"
              secondary
              icon={RefreshCw}
              onPress={() => setAttempt(value => value + 1)}
            />
          </View>
        }
      />
    </Screen>
  );
}

export function QcDeviceScreen() {
  const {
    params: { deviceId },
  } = useRoute<RouteProp<RootRoutes, 'QcDevice'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const { user } = useApp();
  const { s, c } = useUI();
  const fail = useQcFailure();
  const [data, setData] = useState<QcDetail | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState<QcResult | null>(null);
  const [grade, setGrade] = useState('');
  const [battery, setBattery] = useState('');
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<string[]>([]);
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [pending, setPending] = useState(false);
  const submission = useRef<QcSubmission | null>(null);
  const lock = useRef(false);
  const allowRemove = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  usePreventRemove(pending && !allowRemove.current, ({ data: event }) => {
    dialog.show({
      icon: TriangleAlert,
      tone: 'danger',
      title: 'Envío pendiente',
      message:
        'La revisión pudo registrarse. Las fotos pendientes todavía no están confirmadas. Reintenta aquí para completar el mismo envío.',
      cancel: 'Seguir aquí',
      confirm: {
        label: 'Salir de todas formas',
        onPress: () => {
          allowRemove.current = true;
          setPending(false);
          navigation.dispatch(event.action);
        },
      },
    });
  });
  useEffect(() => {
    let active = true;
    setData(null);
    setLoading(true);
    setError('');
    void core
      .qcDetail(deviceId)
      .then(parseQcDetail)
      .then(value => {
        if (active) setData(value);
      })
      .catch(err => {
        if (active) {
          setError(errorText(err));
          fail(err);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [deviceId, attempt, fail]);
  async function photo(camera: boolean) {
    if (photoBusy || busy || pending || photos.length >= 4) return;
    setPhotoBusy(true);
    setError('');
    try {
      const uri = await pickEvidencePhoto(camera);
      if (uri) {
        const commandId = await core.newCommandId();
        if (mounted.current)
          setPhotos(previous => [...previous, { uri, commandId }]);
      }
    } catch (err) {
      if (mounted.current) setError(errorText(err));
    } finally {
      if (mounted.current) setPhotoBusy(false);
    }
  }
  async function send() {
    if (lock.current || !data || !result) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (!submission.current) {
        const commandId = await core.newCommandId();
        if (!mounted.current) return;
        submission.current = new QcSubmission(
          {
            deviceId,
            result,
            grade,
            notes: notes.trim() || null,
            ...(battery ? { batteryHealth: Number(battery) } : {}),
            mobile: {
              commandId,
              expectedUpdatedAt: data.device.updatedAt,
              expectedBatchId: data.device.batchId!,
              checklist: [...checklist],
            },
          },
          photos,
        );
      }
      setPending(true);
      await submission.current.send();
      if (!mounted.current) return;
      submission.current = null;
      setPending(false);
      setPhotos([]);
      setResult(null);
      setGrade('');
      setBattery('');
      setNotes('');
      setChecklist([]);
      setNotice(
        'Revisión registrada y fotos confirmadas. Puedes consultar el historial debajo.',
      );
      setAttempt(value => value + 1);
    } catch (err) {
      if (!mounted.current) return;
      const code = qcErrorCode(err);
      const registered = submission.current?.reviewed === true;
      const remaining = submission.current?.remaining.length ?? 0;
      if (code === 'CORE_AUTH' || code === 'CORE_FORBIDDEN') {
        allowRemove.current = true;
        submission.current = null;
        setPending(false);
        setData(null);
        setPhotos([]);
        setResult(null);
        setGrade('');
        setBattery('');
        setNotes('');
        setChecklist([]);
        fail(err);
      }
      if (
        !submission.current?.reviewed &&
        (code === 'CORE_CONFLICT' || code === 'CORE_INVALID')
      ) {
        submission.current = null;
        setPending(false);
      }
      setError(
        registered
          ? `Revisión registrada. Quedan ${remaining} fotos por confirmar. ${errorText(
              err,
            )}`
          : errorText(err),
      );
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  function confirm() {
    if (pending) {
      void send();
      return;
    }
    if (!data?.device.canReview || busy || photoBusy) return;
    if (
      !result ||
      !grade ||
      (battery !== '' && (!/^\d{1,3}$/.test(battery) || Number(battery) > 100))
    ) {
      setError(
        'Selecciona el resultado, el grado y una batería entre 0 y 100 si corresponde.',
      );
      return;
    }
    if (
      result === 'FUNCTIONAL' &&
      !QC_CHECKLIST.every(item => checklist.includes(item.id))
    ) {
      setError(
        'Completa todo el checklist para registrar un equipo funcional.',
      );
      return;
    }
    dialog.show({
      icon: ClipboardCheck,
      title: 'Registrar revisión real',
      message: 'Se guardará en SDigitalCore.',
      rows: [
        { label: 'Equipo', value: data.device.model },
        { label: 'IMEI', value: data.device.imei },
        { label: 'Resultado', value: `${resultText(result)} · Grado ${grade}` },
        { label: 'Revisor', value: user?.name || user?.email },
        { label: 'Fotos', value: String(photos.length) },
      ],
      cancel: 'Cancelar',
      confirm: { label: 'Registrar revisión', onPress: () => void send() },
    });
  }
  const editable = !!data?.device.canReview && !pending && !busy;
  return (
    <Screen
      bar="Control de calidad"
      title={data?.device.model || 'Revisión del equipo'}
      eyebrow="Control de Calidad"
      subtitle={
        data
          ? `${data.device.imei} · ${data.device.batchNumber ?? 'Sin lote'}`
          : undefined
      }
      back={() => navigation.goBack()}
    >
      {loading ? <Skeleton /> : null}
      {notice ? (
        <Card>
          <Text
            accessibilityRole="alert"
            style={[s.body, { color: c.success }]}
          >
            {notice}
          </Text>
        </Card>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      ) : null}
      {!pending ? (
        <Button
          label="Actualizar equipo e historial"
          secondary
          icon={RefreshCw}
          loading={loading}
          onPress={() => setAttempt(value => value + 1)}
        />
      ) : null}
      {data ? (
        <>
          <Card>
            <Text style={s.heading}>{resultText(data.device.result)}</Text>
            <Text style={s.body}>
              Asignado a {data.device.assignee || 'ningún empleado'}
            </Text>
            <Text style={s.small}>
              {data.device.canReview
                ? 'Tu revisión quedará a tu nombre. Guardar no aprueba el lote ni genera pagos.'
                : 'Consulta del historial. Este equipo no está disponible para que lo revises.'}
            </Text>
          </Card>
          {data.device.canReview ? (
            <>
              <Card>
                <Text style={s.heading}>Resultado</Text>
                {(['FUNCTIONAL', 'NON_FUNCTIONAL'] as const).map(value => (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityLabel={resultText(value)}
                    accessibilityState={{
                      checked: result === value,
                      disabled: !editable,
                    }}
                    disabled={!editable}
                    onPress={() => setResult(value)}
                    style={[s.row, { paddingVertical: 13 }]}
                  >
                    <View style={s.icon}>
                      {result === value ? (
                        <Check color={c.primary} size={22} />
                      ) : null}
                    </View>
                    <Text style={s.body}>{resultText(value)}</Text>
                  </Pressable>
                ))}
              </Card>
              <Card>
                <Text style={s.heading}>Checklist de revisión</Text>
                {QC_CHECKLIST.map(item => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={item.label}
                    accessibilityState={{
                      checked: checklist.includes(item.id),
                      disabled: !editable,
                    }}
                    disabled={!editable}
                    onPress={() =>
                      setChecklist(previous =>
                        previous.includes(item.id)
                          ? previous.filter(id => id !== item.id)
                          : [...previous, item.id],
                      )
                    }
                    style={[s.row, { minHeight: 48 }]}
                  >
                    <View style={[s.icon, { width: 38, height: 38 }]}>
                      {checklist.includes(item.id) ? (
                        <Check color={c.primary} size={20} />
                      ) : null}
                    </View>
                    <Text style={[s.body, s.flex]}>{item.label}</Text>
                  </Pressable>
                ))}
              </Card>
              <View style={{ gap: 8 }}>
                <Text style={s.label}>Grado estético · obligatorio</Text>
                <View style={s.row}>
                  {['A', 'B', 'C', 'D', 'E'].map(value => (
                    <Pressable
                      key={value}
                      accessibilityRole="radio"
                      accessibilityLabel={`Grado ${value}`}
                      accessibilityState={{
                        checked: grade === value,
                        disabled: !editable,
                      }}
                      disabled={!editable}
                      onPress={() => setGrade(value)}
                      style={[
                        s.icon,
                        {
                          backgroundColor: grade === value ? c.primary : c.soft,
                          flex: 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          s.body,
                          { color: grade === value ? c.surface : c.primary },
                        ]}
                      >
                        {value}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={{ gap: 8 }}>
                <Text style={s.label}>Salud de batería (%) · opcional</Text>
                <TextInput
                  accessibilityLabel="Salud de batería"
                  value={battery}
                  onChangeText={setBattery}
                  editable={editable}
                  maxLength={3}
                  keyboardType="number-pad"
                  placeholder="0–100"
                  placeholderTextColor={c.muted}
                  style={s.input}
                />
              </View>
              <View style={{ gap: 8 }}>
                <Text style={s.label}>Observaciones</Text>
                <TextInput
                  accessibilityLabel="Observaciones de Calidad"
                  value={notes}
                  onChangeText={setNotes}
                  editable={editable}
                  multiline
                  maxLength={1000}
                  placeholder="Describe los hallazgos del equipo…"
                  placeholderTextColor={c.muted}
                  style={[
                    s.input,
                    { minHeight: 110, textAlignVertical: 'top' },
                  ]}
                />
                <Text style={s.small}>{notes.length}/1000</Text>
              </View>
              <Card>
                <Text style={s.heading}>
                  Fotos de evidencia · {photos.length}/4
                </Text>
                <Text style={s.small}>
                  Se adjuntarán después de registrar la revisión. Si falla una
                  carga, puedes reintentar las fotos pendientes.
                </Text>
                <View style={s.row}>
                  <View style={s.flex}>
                    <Button
                      label="Cámara"
                      secondary
                      icon={Camera}
                      disabled={!editable || photoBusy || photos.length >= 4}
                      onPress={() => void photo(true)}
                    />
                  </View>
                  <View style={s.flex}>
                    <Button
                      label="Galería"
                      secondary
                      icon={ImagePlus}
                      disabled={!editable || photoBusy || photos.length >= 4}
                      onPress={() => void photo(false)}
                    />
                  </View>
                </View>
                {photos.map((photoItem, index) => (
                  <View key={photoItem.commandId} style={s.row}>
                    <Image
                      source={{ uri: photoItem.uri }}
                      accessibilityLabel={`Foto pendiente ${index + 1}`}
                      style={{ width: 80, height: 80, borderRadius: 12 }}
                    />
                    <View style={s.flex}>
                      <Text style={s.small}>Evidencia {index + 1}</Text>
                      {editable ? (
                        <Button
                          label={`Quitar foto ${index + 1}`}
                          secondary
                          onPress={() =>
                            setPhotos(previous =>
                              previous.filter(
                                item => item.commandId !== photoItem.commandId,
                              ),
                            )
                          }
                        />
                      ) : null}
                    </View>
                  </View>
                ))}
              </Card>
              <Button
                testID="save-live-review"
                label={
                  pending
                    ? 'Reintentar envío pendiente'
                    : 'Registrar revisión real'
                }
                icon={Save}
                loading={busy}
                disabled={photoBusy}
                onPress={confirm}
              />
            </>
          ) : null}
          <Text style={s.heading}>Historial de revisiones</Text>
          {!data.inspections.length ? (
            <Text style={s.body}>
              Este equipo todavía no tiene revisiones registradas.
            </Text>
          ) : (
            data.inspections.map(inspection => (
              <Card key={inspection.id}>
                <Text style={s.heading}>
                  {inspection.reviewerNameSnapshot || 'Revisor sin nombre'}
                </Text>
                <Text style={s.small}>
                  {dateText(inspection.reviewedAt || inspection.createdAt)} ·{' '}
                  {inspection.status === 'COMPLETED'
                    ? resultText(inspection.result)
                    : 'Borrador'}
                </Text>
                <Text style={s.body}>
                  Grado {inspection.grade || 'sin registrar'}
                  {inspection.batteryHealth !== null
                    ? ` · Batería ${inspection.batteryHealth}%`
                    : ''}
                </Text>
                <Text style={s.body}>
                  {inspection.functionalityNotes ||
                    'Sin observaciones funcionales.'}
                </Text>
                {inspection.physicalNotes ? (
                  <Text style={s.body}>{inspection.physicalNotes}</Text>
                ) : null}
              </Card>
            ))
          )}
          {data.photos.length ? (
            <Card>
              <Text style={s.heading}>Evidencia registrada</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {data.photos.map(photoItem => (
                  <Image
                    key={photoItem.id}
                    source={{ uri: photoItem.url }}
                    accessibilityLabel="Foto registrada del equipo"
                    style={{
                      width: 135,
                      height: 150,
                      borderRadius: 14,
                      backgroundColor: c.background,
                    }}
                  />
                ))}
              </View>
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
