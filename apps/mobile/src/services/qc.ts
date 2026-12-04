import type {
  QcDetail,
  QcPage,
  QcDevice,
  QcCommand,
} from '../../../../lib/mobile/qc-contract';
import { core } from './native';

const deviceValid = (d: QcDevice) =>
  d &&
  typeof d.id === 'string' &&
  typeof d.imei === 'string' &&
  typeof d.model === 'string' &&
  typeof d.updatedAt === 'string' &&
  typeof d.canReview === 'boolean';
export function parseQcPage(raw: string): QcPage {
  const data = JSON.parse(raw) as QcPage;
  if (
    !Array.isArray(data.devices) ||
    !data.devices.every(deviceValid) ||
    !Number.isInteger(data.page) ||
    typeof data.hasMore !== 'boolean'
  )
    throw new Error('No se pudo interpretar la lista de Calidad.');
  return data;
}
export function parseQcDetail(raw: string): QcDetail {
  const data = JSON.parse(raw) as QcDetail;
  if (
    !deviceValid(data.device) ||
    !Array.isArray(data.inspections) ||
    !data.inspections.every(
      i =>
        typeof i.id === 'string' && typeof i.reviewerNameSnapshot === 'string',
    ) ||
    !Array.isArray(data.photos) ||
    !data.photos.every(
      p =>
        typeof p.id === 'string' &&
        typeof p.url === 'string' &&
        p.url.startsWith('https://'),
    )
  )
    throw new Error('No se pudo interpretar el historial de Calidad.');
  return data;
}
export function qcErrorCode(error: unknown): string {
  return error && typeof error === 'object' && 'code' in error
    ? String(error.code)
    : '';
}
export type PendingPhoto = { uri: string; commandId: string };
/** Keep receipts in memory, so a photo failure never submits a new inspection. */
export class QcSubmission {
  reviewed = false;
  remaining: PendingPhoto[];
  constructor(readonly command: QcCommand, photos: PendingPhoto[]) {
    this.remaining = [...photos];
  }
  async send() {
    if (!this.reviewed) {
      const receipt = JSON.parse(
        await core.saveQcReview(JSON.stringify(this.command)),
      );
      if (receipt.success !== true)
        throw new Error('No se confirmó la revisión.');
      this.reviewed = true;
    }
    while (this.remaining.length) {
      const photo = this.remaining[0];
      const receipt = JSON.parse(
        await core.uploadQcPhoto(
          this.command.deviceId,
          photo.commandId,
          photo.uri,
        ),
      );
      if (receipt.success !== true || receipt.uploaded !== 1)
        throw new Error('No se confirmó la foto.');
      this.remaining.shift();
    }
  }
}
