import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

type CoreBridge = {
  getSession(): Promise<string | null>;
  login(username: string, password: string): Promise<string>;
  logout(): Promise<void>;
  searchImei(query: string, page: number): Promise<string>;
  notifications(): Promise<string>;
  workspace(module: string, query: string, page: number): Promise<string>;
  newCommandId(): Promise<string>;
  qcList(query: string, page: number): Promise<string>;
  qcDetail(deviceId: string): Promise<string>;
  saveQcReview(payload: string): Promise<string>;
  uploadQcPhoto(deviceId: string, commandId: string, uri: string): Promise<string>;
  warehouseOverview(): Promise<string>;
  warehouseSubmit(endpoint: string, payload: string): Promise<string>;
  getPreferences(): Promise<string>;
  setPreferences(value: string): Promise<void>;
  scan(): Promise<string | null>;
  pickPhoto(camera: boolean): Promise<string | null>;
};

export const core = NativeModules.CoreNative as CoreBridge;
export type Account = { id: string; name: string | null; email: string };
export type Session = { user: Account; expires: string };
export type QcReview = {
  reviewerName: string;
  reviewedAt: string | null;
  functionalityNotes: string | null;
  physicalNotes: string | null;
  grade: string | null;
  batteryHealth: number | null;
};
export type ImeiResult = {
  id: string;
  source: string;
  sourceLabel: string;
  documentNumber: string;
  imei: string;
  title: string;
  detail: string;
  status: string;
  date: string;
  href: string;
  /** Undefined means an older API, null means no completed QC review. */
  qcReview?: QcReview | null;
};
export type SearchResponse = {
  results: ImeiResult[];
  hasMore: boolean;
  page: number;
};
export const CORE_ORIGIN = 'https://sdigitalcore.vercel.app';

export async function pickEvidencePhoto(
  camera: boolean,
): Promise<string | null> {
  if (camera && Platform.OS === 'android') {
    const permission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: 'Usar la cámara',
        message:
          'Permite usar la cámara para adjuntar evidencia a la revisión.',
        buttonPositive: 'Continuar',
        buttonNegative: 'Cancelar',
      },
    );
    if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
      throw new Error(
        'La cámara necesita tu permiso. También puedes elegir una imagen de la galería.',
      );
    }
  }
  return core.pickPhoto(camera);
}

export function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'No se pudo completar la operación.';
}

export function parseSession(raw: string): Session {
  const data: unknown = JSON.parse(raw);
  if (!data || typeof data !== 'object' || !('user' in data)) {
    throw new Error('El servidor no devolvió una sesión válida.');
  }
  const { user } = data as { user: Account };
  if (
    !user?.id ||
    typeof user.id !== 'string' ||
    typeof user.email !== 'string'
  ) {
    throw new Error('El servidor no devolvió una sesión válida.');
  }
  return data as Session;
}

export function parseSearch(raw: string): SearchResponse {
  const data = JSON.parse(raw) as SearchResponse;
  if (
    !Array.isArray(data.results) ||
    typeof data.hasMore !== 'boolean' ||
    !data.results.every(
      item =>
        typeof item.id === 'string' &&
        typeof item.imei === 'string' &&
        typeof item.title === 'string' &&
        (item.qcReview == null || validQcReview(item.qcReview)),
    )
  ) {
    throw new Error(
      'No se pudieron interpretar los resultados de la búsqueda.',
    );
  }
  return data;
}

function validQcReview(value: unknown): value is QcReview {
  if (!value || typeof value !== 'object') return false;
  const review = value as QcReview;
  const nullableString = (field: unknown) =>
    field === null || typeof field === 'string';
  return (
    typeof review.reviewerName === 'string' &&
    nullableString(review.reviewedAt) &&
    nullableString(review.functionalityNotes) &&
    nullableString(review.physicalNotes) &&
    nullableString(review.grade) &&
    (review.batteryHealth === null ||
      (typeof review.batteryHealth === 'number' &&
        Number.isFinite(review.batteryHealth)))
  );
}

/** Barcodes remain strings: leading zeroes must never be lost. */
export function scannedQuery(raw: string): string {
  const text = raw.trim();
  const match = text.match(/(?:^|\D)(\d{15})(?:\D|$)/);
  return match?.[1] ?? text;
}

export function validQuery(query: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,79}$/.test(query);
}

/** Only trusted Core routes can be offered to the operating-system browser. */
export function existingAppUrl(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//') || /[\\\r\n]/.test(path)) {
    throw new Error('El enlace no es válido.');
  }
  const url = new URL(path, CORE_ORIGIN);
  if (url.origin !== CORE_ORIGIN) throw new Error('El enlace no es válido.');
  return url.toString();
}
