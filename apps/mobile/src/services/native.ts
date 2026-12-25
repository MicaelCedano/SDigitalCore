/** Puente que usan las pantallas de Calidad sobre la API con token. */
import { api } from '../api/client';
import { ORIGIN } from '../config';
import { native } from '../native';

export type QcReview = {
  reviewerName: string;
  reviewedAt: string | null;
  functionalityNotes: string | null;
  physicalNotes: string | null;
  grade: string | null;
  batteryHealth: number | null;
};

// El servidor exige estos encabezados en las escrituras de Calidad.
const writeHeaders = {
  Origin: ORIGIN,
  'X-SDigitalCore-Client': 'mobile-v2',
};

export const core = {
  qcList: async (query: string, page: number) =>
    JSON.stringify(
      await api(`/api/movil/qc?q=${encodeURIComponent(query)}&page=${page}`),
    ),
  qcDetail: async (deviceId: string) =>
    JSON.stringify(
      await api(`/api/movil/qc?deviceId=${encodeURIComponent(deviceId)}`),
    ),
  saveQcReview: async (payload: string) =>
    JSON.stringify(
      await api('/api/movil/qc/review', {
        method: 'POST',
        body: JSON.parse(payload),
        headers: writeHeaders,
      }),
    ),
  uploadQcPhoto: async (deviceId: string, commandId: string, uri: string) =>
    JSON.stringify(
      await api('/api/movil/qc/photo', {
        method: 'POST',
        body: { deviceId, commandId, base64: await native.readPhoto(uri) },
        headers: writeHeaders,
      }),
    ),
  newCommandId: () => native.newCommandId(),
  scan: () => native.scan(),
};

export const pickEvidencePhoto = (camera: boolean) => native.pickPhoto(camera);

export function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'No se pudo completar la operación.';
}

/** Barcodes remain strings: leading zeroes must never be lost. */
export function scannedQuery(raw: string): string {
  const text = raw.trim();
  const match = text.match(/(?:^|\D)(\d{15})(?:\D|$)/);
  return match?.[1] ?? text;
}
