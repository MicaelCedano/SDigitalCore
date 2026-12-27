import React, { useCallback, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  CircleCheck,
  CircleX,
  ClipboardList,
  LockOpen,
  Package,
  ScanSearch,
  Smartphone,
  UserPlus,
  Wallet,
  Warehouse,
  type LucideIcon,
} from 'lucide-react-native';
import { ACCENT, Badge, Button, Card, IconBox, Skeleton, useUI } from '../design-system/ui';
import { dialog } from '../components/Dialog';
import { DeviceLines } from '../components/EntryRows';
import { KIND_COLOR } from '../services/status';
import { Chip, ErrorBox, useLoad } from '../components/common';
import { decide, getPendingDetail } from '../api/endpoints';
import { dateText, money } from '../format';
import { native } from '../native';
import { errorText } from '../services/native';
import {
  MONEY_KINDS,
  type PendingAction,
  type PendingKind,
} from '../../../../lib/movil/contract';

const KIND_ICON: Record<PendingKind, LucideIcon> = {
  reparacion: Package,
  desbloqueo: LockOpen,
  qc: ScanSearch,
  retiro: Wallet,
  almacen: Warehouse,
  acceso: UserPlus,
  imei: Smartphone,
  tarea: ClipboardList,
};

/** Qué es el título de cada pendiente, para el mensaje de confirmación. */
const TITLE_LABEL: Record<PendingKind, string> = {
  reparacion: 'Técnico',
  desbloqueo: 'Técnico',
  qc: 'Enviado por',
  retiro: 'Técnico',
  almacen: 'Solicitud',
  acceso: 'Persona',
  imei: 'Persona',
  tarea: 'Tarea',
};

/** Aprobar pagos exige huella (o el bloqueo del teléfono). */
export async function confirmIdentity(): Promise<string | null> {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (level === LocalAuthentication.SecurityLevel.NONE)
    return 'Activa la huella o un bloqueo de pantalla en el teléfono para aprobar pagos.';
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Confirma que eres tú',
    cancelLabel: 'Cancelar',
  });
  return result.success ? null : 'No se confirmó tu identidad. No se hizo nada.';
}

export function PendingDetail({
  kind,
  id,
  done,
}: {
  kind: PendingKind;
  id: string;
  done: () => void;
}) {
  const { s, c } = useUI();
  const load = useCallback(() => getPendingDetail(kind, id), [kind, id]);
  const { data, busy, error, reload } = useLoad(load);
  const [observation, setObservation] = useState('');
  const [role, setRole] = useState('');
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');

  async function run(action: PendingAction) {
    if (!data) return;
    setSending(true);
    setFailure('');
    try {
      if (action.decision === 'approve' && MONEY_KINDS.includes(kind)) {
        const problem = await confirmIdentity();
        if (problem) {
          setFailure(problem);
          return;
        }
      }
      await decide(kind, id, {
        decision: action.decision,
        version: data.version,
        observation: observation.trim() || undefined,
        roleCode: role || undefined,
      });
      void native.refreshWidget().catch(() => undefined);
      dialog.show({
        icon: CircleCheck,
        tone: 'success',
        title: 'Listo',
        message: action.success,
        confirm: { label: 'Entendido' },
      });
      done();
    } catch (err) {
      setFailure(errorText(err));
      void reload();
    } finally {
      setSending(false);
    }
  }

  function confirm(action: PendingAction) {
    if (!data) return;
    if (action.decision === 'approve' && data.roles && !role) {
      setFailure('Elige el rol antes de aprobar.');
      return;
    }
    const reject = action.decision === 'reject';
    dialog.show({
      icon: reject ? CircleX : KIND_ICON[kind],
      tone: reject ? 'danger' : 'success',
      title: action.label,
      message: reject ? 'Revisa los datos antes de rechazar.' : 'Revisa los datos antes de aprobar.',
      amount: data.amount !== null ? money(data.amount) : undefined,
      rows: [
        { label: 'Código', value: data.code },
        { label: TITLE_LABEL[kind], value: data.title },
      ],
      cancel: 'Cancelar',
      confirm: { label: action.label, onPress: () => void run(action) },
    });
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl refreshing={busy} onRefresh={() => void reload()} />
      }>
      <ErrorBox message={error} retry={() => void reload()} />
      {!data && busy ? <Skeleton /> : null}
      {data && !error ? (
        <>
          <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
            <View style={{ padding: 16, gap: 12, backgroundColor: c.subtle }}>
              <View style={s.row}>
                <IconBox icon={KIND_ICON[kind]} color={KIND_COLOR[kind]} size={42} />
                <View style={[s.flex, { gap: 2 }]}>
                  <Text accessibilityRole="header" style={[s.code, { color: c.text, fontSize: 15 }]}>
                    {data.code}
                  </Text>
                  <Text style={s.subtitle}>{data.title}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                <Badge label={data.amount !== null ? 'PENDIENTE DE PAGO' : 'PENDIENTE'} color={ACCENT.amber} />
                <Text style={s.small}>{dateText(data.date)}</Text>
              </View>
            </View>
            {data.fields.map(item => (
              <View key={item.label} style={[s.between, { alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 11, borderTopWidth: 1, borderColor: c.border }]}>
                <Text style={[s.subtitle, { flexShrink: 0 }]}>{item.label}</Text>
                <Text selectable style={[s.body, { flexShrink: 1, textAlign: 'right', fontWeight: '600' }]}>
                  {item.value}
                </Text>
              </View>
            ))}
          </Card>
          {data.documents.length ? (
            <Card>
              <Text style={s.heading}>Fotos y documentos</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {data.documents.map(document => (
                  <Pressable
                    key={document.url}
                    accessibilityRole="imagebutton"
                    accessibilityLabel={document.title}
                    onPress={() => void Linking.openURL(document.url)}>
                    <Image
                      source={{ uri: document.url }}
                      style={{ width: 96, height: 96, borderRadius: 12 }}
                    />
                  </Pressable>
                ))}
              </View>
            </Card>
          ) : null}
          {data.lines.length ? (
            <DeviceLines title={`${data.linesTitle} (${data.lines.length})`} lines={data.lines} />
          ) : null}
          {data.roles ? (
            <Card>
              <Text style={s.heading}>Rol para la cuenta</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {data.roles.map(option => (
                  <Chip
                    key={option.code}
                    label={option.name}
                    active={role === option.code}
                    onPress={() => setRole(option.code)}
                  />
                ))}
              </View>
              <Text style={s.small}>
                {data.roles
                  .find(option => option.code === role)
                  ?.modules.join(', ')}
              </Text>
            </Card>
          ) : null}
          {data.actions.length ? (
            <>
              {data.amount !== null ? (
                <View style={[s.card, s.between]}>
                  <Text style={s.subtitle}>Total a pagar</Text>
                  <Text style={[s.figure, { fontSize: 18 }]}>{money(data.amount)}</Text>
                </View>
              ) : null}
              <TextInput
                accessibilityLabel="Observación"
                placeholder="Observación (opcional)"
                placeholderTextColor={c.muted}
                value={observation}
                onChangeText={setObservation}
                maxLength={1000}
                multiline
                style={s.input}
              />
              <ErrorBox message={failure} />
              {data.actions.map(action => (
                <Button
                  key={action.decision}
                  label={action.label}
                  icon={action.decision === 'reject' ? CircleX : CircleCheck}
                  success={action.decision === 'approve'}
                  secondary={action.decision === 'reject'}
                  danger={action.decision === 'reject'}
                  disabled={sending}
                  onPress={() => confirm(action)}
                />
              ))}
            </>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}
