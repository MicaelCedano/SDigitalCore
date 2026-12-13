import type { ImeiResult } from '../services/native';
import { EMPTY_RECENTS, readRecents, type Recents } from './recents';

export type Draft = {
  id: string;
  imei: string;
  model: string;
  result: 'functional' | 'defect';
  notes: string;
  photos: string[];
  savedAt: string;
};
export type Preferences = {
  theme: 'system' | 'light' | 'dark';
  drafts: Draft[];
  recents: Recents;
};
export const EMPTY_PREFERENCES: Preferences = {
  theme: 'system',
  drafts: [],
  recents: EMPTY_RECENTS,
};

export function readPreferences(raw: string): Preferences {
  try {
    const data = JSON.parse(raw) as Partial<Preferences>;
    const drafts = Array.isArray(data.drafts)
      ? data.drafts
          .filter((draft): draft is Draft =>
            Boolean(
              draft &&
                typeof draft.id === 'string' &&
                typeof draft.imei === 'string' &&
                typeof draft.model === 'string' &&
                typeof draft.notes === 'string' &&
                typeof draft.savedAt === 'string' &&
                ['functional', 'defect'].includes(draft.result) &&
                Array.isArray(draft.photos) &&
                draft.photos.every(
                  uri =>
                    typeof uri === 'string' && /^(content|file):\/\//.test(uri),
                ),
            ),
          )
          .slice(0, 30)
      : [];
    return {
      theme:
        data.theme === 'dark' || data.theme === 'light' ? data.theme : 'system',
      drafts,
      recents: readRecents(data.recents),
    };
  } catch {
    return EMPTY_PREFERENCES;
  }
}

export const demoTasks = [
  {
    id: 'demo-qc-01',
    title: 'Revisar iPhone 13',
    subtitle: 'Lote de ejemplo · QC-001',
    imei: '000000000000001',
    model: 'iPhone 13 · 128 GB',
    priority: 'Prioridad alta',
    color: '#D92D20',
  },
  {
    id: 'demo-qc-02',
    title: 'Revisar Samsung Galaxy A54',
    subtitle: 'Lote de ejemplo · QC-001',
    imei: '000000000000002',
    model: 'Samsung Galaxy A54',
    priority: 'Pendiente',
    color: '#4F46E5',
  },
  {
    id: 'demo-qc-03',
    title: 'Revisar iPhone 12',
    subtitle: 'Lote de ejemplo · QC-002',
    imei: '000000000000003',
    model: 'iPhone 12 · 64 GB',
    priority: 'Pendiente',
    color: '#4F46E5',
  },
];

export const demoResults: ImeiResult[] = demoTasks.map((task, index) => ({
  id: task.id,
  source: 'qc',
  sourceLabel: 'Control de calidad',
  documentNumber: index < 2 ? 'QC-001' : 'QC-002',
  imei: task.imei,
  title: task.model,
  detail: 'Equipo ficticio para probar la aplicación',
  status: 'ASSIGNED',
  date: '2026-10-23T12:00:00.000Z',
  href: '/qc/asignaciones',
  qcReview: null,
}));

const reviewedDemo: ImeiResult = {
  id: 'demo-reviewed-01',
  source: 'qc',
  sourceLabel: 'Control de calidad',
  documentNumber: 'QC-DEMO-004',
  imei: '000000000000004',
  title: 'Samsung A17 · Equipo revisado de ejemplo',
  detail: 'Registro ficticio para probar los datos de una revisión.',
  status: 'NON_FUNCTIONAL',
  date: '2026-10-23T14:30:00.000Z',
  href: '/qc/equipos-revisados',
  qcReview: {
    reviewerName: 'Revisor de ejemplo · DEMO',
    reviewedAt: '2026-10-23T14:30:00.000Z',
    functionalityNotes:
      'La pantalla presenta rayas al encender. Revisar el módulo de pantalla.',
    physicalNotes: 'Marca visible en la esquina inferior de la carcasa.',
    grade: 'B',
    batteryHealth: 92,
  },
};

export function demoSearchResults(drafts: Draft[]): ImeiResult[] {
  return [
    ...demoResults.map(item => {
      const draft = drafts.find(saved => saved.id === item.id);
      return draft
        ? {
            ...item,
            imei: draft.imei,
            status:
              draft.result === 'functional' ? 'FUNCTIONAL' : 'NON_FUNCTIONAL',
            date: draft.savedAt,
            qcReview: {
              reviewerName: 'Empleado de ejemplo · DEMO',
              reviewedAt: draft.savedAt,
              functionalityNotes: draft.notes || null,
              physicalNotes: null,
              grade: null,
              batteryHealth: null,
            },
          }
        : item;
    }),
    reviewedDemo,
  ];
}

export function replaceDraft(drafts: Draft[], draft: Draft): Draft[] {
  return [draft, ...drafts.filter(item => item.id !== draft.id)].slice(0, 30);
}

export function money(value: number): string {
  return new Intl.NumberFormat('es-DO', {
    style: 'currency',
    currency: 'DOP',
    maximumFractionDigits: 2,
  }).format(value);
}
