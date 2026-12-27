import type { WorkspaceKey } from '../../../../lib/mobile/workspace-contract';

const labels: Record<string, string> = {
  ASSIGNED: 'Asignado para revisión',
  FUNCTIONAL: 'Funcional',
  NON_FUNCTIONAL: 'No funcional',
  COMPLETED: 'Completado',
  PENDING: 'Pendiente',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
  PAID: 'Pagado',
  RECEIVED: 'Recibido',
  IN_REPAIR: 'En reparación',
  READY_FOR_CUSTOMER: 'Listo para entregar',
  ACTIVE: 'Activo',
  INACTIVE: 'Inactivo',
  IN_PROGRESS: 'En curso',
  IN_REVIEW: 'En revisión',
  PENDING_REVIEW: 'Pendiente de revisión',
  PENDING_QC: 'Pendiente de QC',
  PENDING_PAYMENT: 'Pendiente de pago',
  PENDING_ADMIN: 'Pendiente de aprobación',
  CANCELLED: 'Cancelado',
  ARCHIVED: 'Archivado',
  DELIVERED: 'Entregado',
  CREDIT_NOTE: 'Nota de crédito',
  SENT_TO_SUPPLIER: 'Enviado al suplidor',
  RECEIVED_FROM_SUPPLIER: 'Recibido del suplidor',
  RECEIVED_FROM_TECHNICIAN: 'Recibido del técnico',
  TECHNICIAN_REPORTED_REPAIRED: 'Reparación reportada',
  TECHNICIAN_REPORTED_UNREPAIRED: 'Sin reparar reportado',
  ACCOUNT: 'Cuenta',
  CREDIT: 'Ingreso',
  DEBIT: 'Salida',
  PRIMARY: 'Principal',
  SAVINGS: 'Ahorro',
  ADJUSTMENT: 'Ajuste',
  REVERSAL: 'Reverso',
  LEGACY_OPENING_BALANCE: 'Saldo inicial',
  TRANSFER_IN: 'Transferencia recibida',
  TRANSFER_OUT: 'Transferencia enviada',
  WITHDRAWAL: 'Retiro',
  SAVINGS_DEPOSIT: 'Ahorro',
  HISTORICAL: 'Histórico',
  DRAFT: 'Borrador',
  REPAIRED: 'Reparado',
  UNREPAIRED: 'No reparado',
  NOT_REPAIRED: 'No reparado',
  EMITIDA: 'Emitida',
  ANULADA: 'Anulada',
  NO_WALLET: 'Sin wallet',
  FROZEN: 'Congelada',
};
export function statusLabel(value: string) {
  return labels[value] ?? value.replaceAll('_', ' ');
}

/** Texto y color de los estados tal como salen en cada lista de la web. */
const TONES: Record<string, string> = {
  COMPLETED: '#009966', APPROVED: '#009966', PAID: '#009966', ACTIVE: '#009966',
  DELIVERED: '#009966', READY_FOR_CUSTOMER: '#009966', FUNCTIONAL: '#009966', REPAIRED: '#009966',
  PENDING: '#E17100', PENDING_ADMIN: '#E17100', PENDING_PAYMENT: '#E17100', PENDING_REVIEW: '#E17100',
  PENDING_QC: '#E17100', DRAFT: '#E17100', IN_REPAIR: '#E17100', SENT_TO_SUPPLIER: '#E17100',
  RECEIVED: '#155DFC', IN_REVIEW: '#155DFC', IN_PROGRESS: '#155DFC', RECEIVED_FROM_SUPPLIER: '#155DFC',
  RECEIVED_FROM_TECHNICIAN: '#7F22FE', SUBMITTED: '#7F22FE',
  TECHNICIAN_REPORTED_REPAIRED: '#4F39F6', ASSIGNED: '#4F39F6',
  CANCELLED: '#EC003F', REJECTED: '#EC003F', ANULADA: '#EC003F', INACTIVE: '#EC003F', FROZEN: '#EC003F',
  NON_FUNCTIONAL: '#EC003F', UNREPAIRED: '#EC003F', TECHNICIAN_REPORTED_UNREPAIRED: '#E17100',
};
export const statusColor = (value: string) => TONES[value] ?? '#62748E';

const SHORT: Partial<Record<WorkspaceKey, Record<string, string>>> = {
  qc: { PENDING_REVIEW: 'Pendiente QC', SUBMITTED: 'Enviado a aprobación', IN_REVIEW: 'En revisión' },
  desbloqueos: { PENDING_ADMIN: 'Pendiente admin' },
  configuracion: { ACTIVE: 'Activa', INACTIVE: 'Inactiva' },
  'centro-trabajo': { IN_PROGRESS: 'En proceso', COMPLETED: 'Completada', CANCELLED: 'Cancelada' },
};
/** La web escribe los estados de las listas en mayúsculas. */
export const statusBadge = (module: WorkspaceKey, value: string) =>
  (SHORT[module]?.[value] ?? statusLabel(value)).toUpperCase();

/** Color de cada tipo de pendiente, como en la web. */
export const KIND_COLOR = {
  reparacion: '#EC003F',
  desbloqueo: '#E17100',
  qc: '#4F39F6',
  retiro: '#009966',
  almacen: '#E17100',
  acceso: '#4F39F6',
  imei: '#155DFC',
  tarea: '#7F22FE',
} as const;
