import type { ImeiResult } from './native';
import { statusLabel } from './status';

function formatDate(value: string | null | undefined, withTime: boolean) {
  if (!value || Number.isNaN(Date.parse(value))) return '';
  return new Intl.DateTimeFormat('es-DO', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' as const } : {}),
    timeZone: 'America/Santo_Domingo',
  }).format(new Date(value));
}

function line(label: string, value: string | number | null | undefined) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text ? `${label}: ${text}` : null;
}

/**
 * Texto limpio en español para compartir un equipo por WhatsApp u otra app.
 * Omite los campos vacíos. Los asteriscos se ven en negrita en WhatsApp.
 */
export function equipmentShareText(item: ImeiResult): string {
  const lines: (string | null)[] = [
    '*Ficha del equipo · SDigitalCore*',
    line('Equipo', item.title),
    line('IMEI', item.imei),
    line('Estado', item.status ? statusLabel(item.status) : ''),
    line('Documento', item.documentNumber),
    line('Origen', item.sourceLabel),
    line('Fecha', formatDate(item.date, false)),
  ];
  const review = item.qcReview;
  if (review) {
    const qc = [
      line('Revisado por', review.reviewerName),
      line('Fecha de revisión', formatDate(review.reviewedAt, true)),
      line('Grado', review.grade),
      line(
        'Batería',
        typeof review.batteryHealth === 'number'
          ? `${review.batteryHealth}%`
          : null,
      ),
      line('Observaciones funcionales', review.functionalityNotes),
      line('Observaciones físicas', review.physicalNotes),
    ].filter(Boolean);
    if (qc.length) lines.push('', '*Revisión QC*', ...qc);
  }
  return lines.filter(value => value !== null).join('\n').trim();
}
