/** Contrato de /api/movil. Sin dependencias de servidor: la app también lo importa. */
export const PENDING_KINDS = ["reparacion", "desbloqueo", "qc", "retiro", "almacen", "acceso", "imei", "tarea"] as const;
export type PendingKind = (typeof PENDING_KINDS)[number];

export const PENDING_LABELS: Record<PendingKind, string> = {
  reparacion: "Reparación",
  desbloqueo: "Desbloqueo",
  qc: "Pago de QC",
  retiro: "Retiro de wallet",
  almacen: "Solicitud de almacén",
  acceso: "Solicitud de acceso",
  imei: "Solicitud de IMEI",
  tarea: "Tarea",
};

/** Aprobar mueve dinero: la app exige huella además de la confirmación. */
export const MONEY_KINDS: readonly PendingKind[] = ["reparacion", "desbloqueo", "qc", "retiro"];

export type Decision = "approve" | "reject";
export type PendingAction = { decision: Decision; label: string; success: string };

export type PendingItem = {
  kind: PendingKind;
  id: string;
  code: string;
  title: string;
  subtitle: string;
  amount: number | null;
  date: string | null;
};

export type PendingList = { items: PendingItem[]; canDecide: boolean; errors: string[]; fetchedAt: string };

export type Field = { label: string; value: string };
export type Line = { title: string; subtitle: string };

export type PendingDetail = PendingItem & {
  fields: Field[];
  lines: Line[];
  linesTitle: string;
  documents: { title: string; url: string }[];
  actions: PendingAction[];
  /** La app lo devuelve al decidir; si el registro cambió, el servidor lo rechaza. */
  version: string;
  /** Solo para solicitudes de acceso: el web también pide elegir el rol. */
  roles?: { code: string; name: string; modules: string[] }[];
};

export type ChartBar = { key: PendingKind; label: string; value: number; color: string };

export type Home = {
  greetingName: string;
  /** Saldo que la barra superior de la web muestra junto al usuario. */
  walletBalance?: string | null;
  isAdmin: boolean;
  chart: { title: string; unit: "DOP" | "count"; total: number; count: number; bars: ChartBar[] } | null;
  kpis: { key: string; label: string; value: string }[];
  fetchedAt: string;
};
