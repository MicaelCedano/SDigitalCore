import React, { useState } from 'react';
import { Alert, Image, Pressable, Text, TextInput, View } from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Camera,
  Check,
  ImagePlus,
  Save,
  ScanLine,
  Trash2,
} from 'lucide-react-native';
import { Button, Card, Screen, useUI } from '../design-system/ui';
import { demoTasks, type Draft } from '../data/demo';
import {
  core,
  errorText,
  pickEvidencePhoto,
  scannedQuery,
} from '../services/native';
import { useApp } from '../state/AppContext';
import type { RootRoutes } from '../navigation/types';

export function ReviewScreen() {
  const { s, c } = useUI();
  const { mode, preferences, saveDraft } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootRoutes>>();
  const {
    params: { taskId },
  } = useRoute<RouteProp<RootRoutes, 'Review'>>();
  const task = demoTasks.find(item => item.id === taskId);
  const draft = preferences.drafts.find(item => item.id === taskId);
  const [imei, setImei] = useState(draft?.imei ?? task?.imei ?? '');
  const [result, setResult] = useState<Draft['result']>(
    draft?.result ?? 'functional',
  );
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [photos, setPhotos] = useState<string[]>(draft?.photos ?? []);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');
  async function photo(camera: boolean) {
    if (photoBusy || photos.length >= 4) return;
    setPhotoBusy(true);
    setError('');
    try {
      const uri = await pickEvidencePhoto(camera);
      if (uri) setPhotos(previous => [...previous, uri].slice(0, 4));
    } catch (err) {
      setError(errorText(err));
      Alert.alert('Adjuntar evidencia', errorText(err));
    } finally {
      setPhotoBusy(false);
    }
  }
  async function save() {
    if (busy || mode !== 'demo' || !task) return;
    if (!/^\d{15}$/.test(imei)) {
      setError('Para este ejemplo escribe un IMEI de 15 dígitos.');
      Alert.alert(
        'Revisa los datos',
        'Para este ejemplo escribe un IMEI de 15 dígitos.',
      );
      return;
    }
    if (result === 'defect' && !notes.trim()) {
      setError('Describe el defecto antes de guardar.');
      Alert.alert('Revisa los datos', 'Describe el defecto antes de guardar.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await saveDraft({
        id: task.id,
        model: task.model,
        imei,
        result,
        notes: notes.trim(),
        photos,
        savedAt: new Date().toISOString(),
      });
      Alert.alert(
        'Borrador demo guardado',
        'Solo se guardó en este teléfono. No se envió ninguna revisión al sistema.',
        [
          { text: 'Seguir revisando' },
          { text: 'Volver a mi trabajo', onPress: () => navigation.goBack() },
        ],
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  async function scan() {
    try {
      const value = await core.scan();
      if (value) setImei(scannedQuery(value));
    } catch (err) {
      setError(errorText(err));
    }
  }
  if (mode !== 'demo' || !task)
    return (
      <Screen title="Revisión no disponible" back={() => navigation.goBack()}>
        <Text style={s.body}>Esta revisión pertenece al modo demo.</Text>
      </Screen>
    );
  return (
    <Screen
      title="Revisión rápida"
      eyebrow={task.subtitle}
      subtitle={task.model}
      back={() => navigation.goBack()}
    >
      {error ? (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      ) : null}
      <View style={{ gap: 8 }}>
        <Text style={s.label}>IMEI del equipo de ejemplo</Text>
        <View style={s.row}>
          <TextInput
            accessibilityLabel="IMEI de la revisión demo"
            value={imei}
            onChangeText={setImei}
            keyboardType="number-pad"
            maxLength={15}
            style={[s.input, s.flex]}
            placeholderTextColor={c.muted}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Escanear IMEI para revisión"
            onPress={() => void scan()}
            style={s.icon}
          >
            <ScanLine size={24} color={c.primary} />
          </Pressable>
        </View>
      </View>
      <Card>
        <Text style={s.heading}>Resultado de la revisión</Text>
        <Text style={s.small}>Selecciona cómo encontraste el equipo.</Text>
        {(['functional', 'defect'] as const).map(value => (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: result === value }}
            key={value}
            onPress={() => setResult(value)}
            style={[
              s.row,
              {
                borderRadius: 16,
                borderWidth: 1,
                borderColor: result === value ? c.primary : c.border,
                padding: 15,
                backgroundColor: result === value ? c.soft : c.surface,
              },
            ]}
          >
            <View
              style={{
                height: 23,
                width: 23,
                borderRadius: 12,
                borderWidth: 1.5,
                borderColor: result === value ? c.primary : c.muted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {result === value ? <Check size={16} color={c.primary} /> : null}
            </View>
            <View style={s.flex}>
              <Text style={[s.body, { fontWeight: '600' }]}>
                {value === 'functional' ? 'Funcional' : 'Con defecto'}
              </Text>
              <Text style={s.small}>
                {value === 'functional'
                  ? 'El equipo funciona correctamente.'
                  : 'Necesita observaciones o evidencia.'}
              </Text>
            </View>
          </Pressable>
        ))}
      </Card>
      <View style={{ gap: 8 }}>
        <Text style={s.label}>
          Observaciones{' '}
          {result === 'defect' ? '· obligatorias' : '· opcionales'}
        </Text>
        <TextInput
          accessibilityLabel="Observaciones de la revisión"
          value={notes}
          onChangeText={setNotes}
          multiline
          maxLength={1000}
          style={[s.input, { minHeight: 115, textAlignVertical: 'top' }]}
          placeholder="Describe lo que encontraste…"
          placeholderTextColor={c.muted}
        />
        <Text style={[s.small, { textAlign: 'right' }]}>
          {notes.length}/1000
        </Text>
      </View>
      <Card>
        <View style={s.between}>
          <Text style={s.heading}>Evidencia fotográfica</Text>
          <Text style={s.small}>{photos.length}/4</Text>
        </View>
        <Text style={s.small}>
          Las fotos de prueba permanecen en este teléfono.
        </Text>
        <View style={s.row}>
          <View style={s.flex}>
            <Button
              label="Cámara"
              icon={Camera}
              secondary
              disabled={photos.length >= 4 || photoBusy}
              onPress={() => void photo(true)}
            />
          </View>
          <View style={s.flex}>
            <Button
              label="Galería"
              icon={ImagePlus}
              secondary
              disabled={photos.length >= 4 || photoBusy}
              onPress={() => void photo(false)}
            />
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {photos.map((uri, index) => (
            <View key={`${uri}-${index}`} style={{ width: 120, gap: 6 }}>
              <Image
                accessibilityLabel={`Evidencia ${index + 1}`}
                source={{ uri }}
                style={{
                  width: 120,
                  height: 110,
                  borderRadius: 14,
                  backgroundColor: c.background,
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Quitar foto ${index + 1}`}
                onPress={() =>
                  setPhotos(previous => previous.filter((_, i) => i !== index))
                }
                style={[s.row, { minHeight: 44, justifyContent: 'center' }]}
              >
                <Trash2 size={15} color={c.danger} />
                <Text style={[s.small, { color: c.danger }]}>Quitar</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </Card>
      <Button
        testID="save-demo-review"
        label="Guardar borrador demo"
        icon={Save}
        loading={busy}
        disabled={photoBusy}
        onPress={() => void save()}
      />
    </Screen>
  );
}
