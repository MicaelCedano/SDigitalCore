import { getDevicePhotosAction } from "@/modules/qc/actions/device-photos";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { can } from "@/lib/auth/helpers";
import { DEFAULT_ROLE_MODULES, SYSTEM_ROLES } from "@/lib/auth/roles-permissions";
import { approveAccessRequestAction, rejectAccessRequestAction } from "@/app/actions/user-management";
import { updateWarehouseRequestStatusAction } from "@/modules/almacen/actions/warehouse";
import { approveUnlockRequestAction } from "@/modules/desbloqueos/actions/unlocks";
import { UNLOCK_RATE } from "@/modules/desbloqueos/lib/rate";
import { approveRevisionBatchAction, getQcPaymentsAction } from "@/modules/qc/actions/revision-batch";
import { resolveImeiRequestAction } from "@/modules/qc/actions/imei-requests";
import { approveRepairJobAction, getPendingRepairJobsAction } from "@/modules/reparaciones/actions/repairs";
import { REPAIR_RATE_FALLBACK } from "@/modules/reparaciones/repair-rate";
import { cancelWithdrawalAction, getPendingWithdrawalsAction, redeemWithdrawalAction } from "@/modules/wallet/actions/withdrawals";
import {
  PENDING_LABELS,
  type Decision,
  type PendingDetail,
  type PendingItem,
  type PendingKind,
  type PendingList,
} from "./contract";
import type { MobileUser } from "./session";

/*
 * Cada decisión llama a la MISMA acción que usa la web; aquí solo se arma la
 * vista para el teléfono. Los permisos y las reglas los aplica la acción.
 */

export class PendingError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

type Built = Omit<PendingDetail, "kind" | "id" | "version">;
type Entry = Built & { id: string };

const money = (value: number) => `RD$ ${value.toLocaleString("es-DO", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const iso = (value: Date | string | null | undefined) => (value ? new Date(value).toISOString() : null);
const localDate = (value: Date | string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "Sin fecha";
const field = (label: string, value: unknown) => ({ label, value: value == null || value === "" ? "Sin registrar" : String(value) });

function unwrap<T>(result: { success: boolean; data?: T; error?: string }): T {
  if (!result.success || result.data === undefined) throw new PendingError(result.error || "No se pudo consultar.", 409);
  return result.data;
}

const APPROVE = (label: string, success: string) => ({ decision: "approve" as const, label, success });
const REJECT = (label: string, success: string) => ({ decision: "reject" as const, label, success });

async function repairs(): Promise<Entry[]> {
  const jobs = unwrap(await getPendingRepairJobsAction());
  return jobs.map((job) => {
    // Misma fórmula que approveRepairJobAction sin monto personalizado.
    const rate = job.technician.repairRates[0];
    const perUnit = rate?.activo ? Number(rate.montoPorReparacion) : REPAIR_RATE_FALLBACK;
    const repaired = job.items.filter((item) => item.resultado === "REPAIRED").length;
    const amount = repaired * perUnit;
    const technician = job.technician.name || job.technician.username || "Técnico";
    return {
      id: job.id,
      code: job.jobCode,
      title: technician,
      subtitle: `Reparación · ${job.items.length} equipo(s)`,
      amount,
      date: iso(job.createdAt),
      fields: [
        field("Técnico", technician),
        field("Equipos reportados", job.items.length),
        field("Reparados", repaired),
        field("Tarifa por equipo", money(perUnit)),
        field("Se acreditará", money(amount)),
        field("Enviado", localDate(job.createdAt)),
        field("Observaciones", job.observaciones),
      ],
      linesTitle: "Equipos",
      lines: job.items.map((item) => ({
        title: `${[item.marca, item.modelo].filter(Boolean).join(" ") || "Equipo"} · ${item.imei}`,
        subtitle: `${item.resultado === "REPAIRED" ? "Reparado" : "No reparado"} · ${item.problema || "Sin detalle"}${item.cliente ? ` · ${item.cliente}` : ""}`,
      })),
      documents: [],
      // La web no permite rechazar un trabajo de reparación.
      actions: [APPROVE("Aprobar pago", `Pago de ${job.jobCode} acreditado.`)],
    };
  });
}

async function unlocks(): Promise<Entry[]> {
  const requests = await prisma.unlockRequest.findMany({
    where: { status: "PENDING_ADMIN" },
    orderBy: { createdAt: "asc" },
    include: { technician: { select: { name: true, username: true } } },
  });
  return requests.map((request) => {
    const imeis = (Array.isArray(request.imeis) ? request.imeis : []).map((value) =>
      typeof value === "string" ? value : String((value as { imei?: unknown } | null)?.imei ?? ""),
    ).filter(Boolean);
    const amount = imeis.length * UNLOCK_RATE;
    const technician = request.technician.name || request.technician.username || "Técnico";
    return {
      id: request.id,
      code: request.requestCode,
      title: technician,
      subtitle: `Desbloqueo · ${imeis.length} IMEI`,
      amount,
      date: iso(request.createdAt),
      fields: [
        field("Técnico", technician),
        field("Modelo", request.model),
        field("Equipos", imeis.length),
        field("Se acreditará", money(amount)),
        field("Enviada", localDate(request.createdAt)),
        field("Observaciones", request.observacion),
      ],
      linesTitle: "IMEI de la solicitud",
      lines: imeis.map((imei) => ({ title: imei, subtitle: request.model })),
      documents: [],
      actions: [
        APPROVE("Aprobar y pagar", `Desbloqueo ${request.requestCode} aprobado y acreditado.`),
        REJECT("Rechazar", `Desbloqueo ${request.requestCode} rechazado.`),
      ],
    };
  });
}

async function qc(): Promise<Entry[]> {
  const { pending } = unwrap(await getQcPaymentsAction());
  const rows = pending as Array<(typeof pending)[number] & { portionId?: string | null }>;
  return rows.map((row) => ({
    id: [row.id, row.reviewerId ?? "", row.portionId ?? ""].join("~"),
    code: row.batchNumber,
    title: row.submittedBy || "Control de calidad",
    subtitle: `Pago de QC · ${row.reviewedDevices} equipo(s)`,
    amount: row.estimatedAmount,
    date: iso(row.submittedAt),
    fields: [
      field("Lote", row.batchNumber),
      field("Suplidor", row.supplierName),
      field("Revisor", row.submittedBy),
      field("Equipos revisados", row.reviewedDevices),
      field("Funcionales", row.functionalCount),
      field("No funcionales", row.nonFunctionalCount),
      field("Se acreditará", money(row.estimatedAmount)),
      field("Enviado", localDate(row.submittedAt)),
    ],
    linesTitle: "Equipos",
    lines: [],
    documents: [],
    actions: [
      APPROVE("Aprobar y pagar", `Pago de ${row.batchNumber} acreditado.`),
      REJECT("Devolver a revisión", `${row.batchNumber} devuelto al revisor.`),
    ],
  }));
}

/** Equipos y fotos de una porción de QC (solo al abrir el detalle). */
async function qcDevices(id: string) {
  const [batchId, reviewerId, portionId] = id.split("~");
  let deviceIds: string[] | null = null;
  if (reviewerId) {
    const audits = await prisma.auditLog.findMany({
      where: { entityId: batchId, action: "qc_batch.assignment_submit" },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, afterData: true },
    });
    const match = audits.find((audit) => {
      const data = (audit.afterData ?? {}) as Record<string, unknown>;
      const portion = typeof data.portionId === "string" ? data.portionId : `LEGACY-${audit.id}`;
      return data.reviewerId === reviewerId && portion === portionId;
    });
    const ids = (match?.afterData as Record<string, unknown> | undefined)?.deviceIds;
    deviceIds = Array.isArray(ids) ? ids.filter((value): value is string => typeof value === "string") : [];
  }
  const devices = await prisma.deviceUnit.findMany({
    where: deviceIds ? { id: { in: deviceIds } } : { batchId },
    orderBy: [{ model: "asc" }, { imei: "asc" }],
    take: 500,
    select: {
      id: true,
      imei: true,
      brand: true,
      model: true,
      inspections: { where: { status: "COMPLETED" }, orderBy: { createdAt: "desc" }, take: 1, select: { result: true, grade: true } },
    },
  });
  const documents = await devicePhotos(devices);
  const lines = devices.map((device) => {
    const inspection = device.inspections[0];
    const result = inspection?.result === "FUNCTIONAL" ? "Funcional" : inspection?.result === "NON_FUNCTIONAL" ? "No funcional" : "Sin resultado";
    return {
      title: `${[device.brand, device.model].filter(Boolean).join(" ") || "Equipo"} · ${device.imei || "Sin IMEI"}`,
      subtitle: `${result}${inspection?.grade ? ` · Grado ${inspection.grade}` : ""}`,
    };
  });
  return { lines, documents };
}

/** Fotos de evidencia del lote, con el mismo lector (y permiso) de la web. */
async function devicePhotos(devices: { id: string; imei: string | null }[]) {
  const withPhotos = await prisma.devicePhoto.findMany({
    where: { deviceId: { in: devices.map((device) => device.id) } },
    distinct: ["deviceId"],
    select: { deviceId: true },
    take: 12,
  });
  const documents: { title: string; url: string }[] = [];
  for (const { deviceId } of withPhotos) {
    const result = await getDevicePhotosAction(deviceId);
    const imei = devices.find((device) => device.id === deviceId)?.imei || "Sin IMEI";
    for (const photo of result.success ? (result.data as { url: string }[]) : []) {
      documents.push({ title: `Foto · ${imei}`, url: photo.url });
    }
  }
  return documents.slice(0, 24);
}

async function withdrawals(): Promise<Entry[]> {
  const { pending } = unwrap(await getPendingWithdrawalsAction());
  return pending.map((row) => ({
    id: row.id,
    code: row.baucherCode,
    title: row.technicianName,
    subtitle: `Retiro de ${row.accountName}`,
    amount: row.amount,
    date: row.occurredAt,
    fields: [
      field("Usuario", row.technicianName),
      field("Cuenta", row.accountName),
      field("Monto", money(row.amount)),
      field("Baucher", row.baucherCode),
      field("Solicitado", localDate(row.occurredAt)),
    ],
    linesTitle: "",
    lines: [],
    documents: [],
    actions: [
      APPROVE("Marcar como pagado", `Retiro ${row.baucherCode} marcado como pagado.`),
      REJECT("Anular retiro", `Retiro ${row.baucherCode} anulado y saldo devuelto.`),
    ],
  }));
}

async function warehouse(): Promise<Entry[]> {
  const requests = await prisma.warehouseRequest.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "asc" },
    include: { items: { include: { product: { select: { name: true, code: true } } } } },
  });
  return requests.map((request) => ({
    id: request.id,
    code: request.requestCode,
    title: request.title,
    subtitle: `${request.type === "ENTRY" ? "Entrada" : "Salida"} · ${request.branch}`,
    amount: null,
    date: iso(request.createdAt),
    fields: [
      field("Tipo", request.type === "ENTRY" ? "Entrada" : "Salida"),
      field("Sucursal", request.branch),
      field("Solicitada por", request.requestedBy),
      field("Fecha", localDate(request.createdAt)),
      field("Detalles", request.details),
    ],
    linesTitle: "Productos",
    lines: request.items.map((item) => ({
      title: item.product.name,
      subtitle: `${item.unitsCount} unidad(es) · ${item.product.code}`,
    })),
    documents: [],
    actions: [
      APPROVE("Aprobar", `Solicitud ${request.requestCode} aprobada.`),
      REJECT("Rechazar", `Solicitud ${request.requestCode} rechazada.`),
    ],
  }));
}

async function access(): Promise<Entry[]> {
  const requests = await prisma.accessRequest.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" } });
  const roles = SYSTEM_ROLES.filter((role) => role.code !== "PERSONALIZADO" && role.code !== "ADMIN").map((role) => ({
    code: role.code,
    name: role.name,
    modules: DEFAULT_ROLE_MODULES[role.code] ?? [],
  }));
  return requests.map((request) => ({
    id: request.id,
    code: "Acceso",
    title: request.name,
    subtitle: `Solicitud de acceso · @${request.username}`,
    amount: null,
    date: iso(request.createdAt),
    fields: [
      field("Nombre", request.name),
      field("Usuario", request.username),
      field("Correo", request.email),
      field("Teléfono", request.phone),
      field("Fecha", localDate(request.createdAt)),
    ],
    linesTitle: "",
    lines: [],
    documents: [],
    actions: [APPROVE("Aprobar acceso", `Cuenta de ${request.name} creada.`), REJECT("Rechazar", "Solicitud rechazada.")],
    roles,
  }));
}

async function imeiRequests(): Promise<Entry[]> {
  const requests = await prisma.qcImeiRequest.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "asc" },
    include: { requester: { select: { name: true, username: true } } },
  });
  return requests.map((request) => {
    const imeis = (Array.isArray(request.imeis) ? request.imeis : []).map((value) =>
      String((value as { imei?: unknown } | null)?.imei ?? value),
    );
    const who = request.requester.name || request.requester.username || "QC";
    return {
      id: request.id,
      code: "IMEI",
      title: who,
      subtitle: `Solicita revisar ${imeis.length} IMEI`,
      amount: null,
      date: iso(request.createdAt),
      fields: [field("Solicitante", who), field("Equipos", imeis.length), field("Fecha", localDate(request.createdAt))],
      linesTitle: "IMEI solicitados",
      lines: imeis.map((imei) => ({ title: imei, subtitle: "" })),
      documents: [],
      actions: [APPROVE("Asignar", "Equipos asignados."), REJECT("Rechazar", "Solicitud rechazada.")],
    };
  });
}

/** Tareas abiertas del usuario (lo que "atender" significa sin ser administrador). */
async function tasks(user: MobileUser): Promise<Entry[]> {
  if (!(await can("centro-trabajo.read"))) return [];
  const rows = await prisma.workTask.findMany({
    where: {
      status: { in: ["PENDING", "IN_PROGRESS", "IN_REVIEW"] },
      OR: [{ assigneeId: user.id }, { assignees: { some: { userId: user.id } } }],
    },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    take: 100,
  });
  const status = { PENDING: "Pendiente", IN_PROGRESS: "En proceso", IN_REVIEW: "En revisión" } as Record<string, string>;
  return rows.map((task) => ({
    id: task.id,
    code: task.sourceCode || "Tarea",
    title: task.title,
    subtitle: status[task.status] ?? task.status,
    amount: null,
    date: iso(task.createdAt),
    fields: [
      field("Estado", status[task.status] ?? task.status),
      field("Prioridad", task.priority),
      field("Vence", task.dueAt ? localDate(task.dueAt) : null),
      field("Descripción", task.description),
    ],
    linesTitle: "",
    lines: [],
    documents: [],
    actions: [],
  }));
}

const ADMIN_LOADERS: Record<Exclude<PendingKind, "tarea">, () => Promise<Entry[]>> = {
  reparacion: repairs,
  desbloqueo: unlocks,
  qc,
  retiro: withdrawals,
  almacen: warehouse,
  acceso: access,
  imei: imeiRequests,
};

const summary = (kind: PendingKind, entry: Entry): PendingItem => ({
  kind,
  id: entry.id,
  code: entry.code,
  title: entry.title,
  subtitle: entry.subtitle,
  amount: entry.amount,
  date: entry.date,
});

async function load(kind: PendingKind, user: MobileUser): Promise<Entry[]> {
  if (kind === "tarea") return tasks(user);
  if (user.roleCode !== "ADMIN") return [];
  return ADMIN_LOADERS[kind]();
}

export async function listPending(user: MobileUser): Promise<PendingList> {
  const isAdmin = user.roleCode === "ADMIN";
  const kinds: PendingKind[] = isAdmin ? (Object.keys(ADMIN_LOADERS) as PendingKind[]) : ["tarea"];
  const errors: string[] = [];
  const results = await Promise.all(
    kinds.map(async (kind) => {
      try {
        return (await load(kind, user)).map((entry) => summary(kind, entry));
      } catch (error) {
        console.error(`[movil] No se pudieron listar pendientes de ${kind}`, error instanceof Error ? error.message : error);
        errors.push(`No se pudo cargar: ${PENDING_LABELS[kind]}.`);
        return [];
      }
    }),
  );
  const items = results.flat().sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  return { items, canDecide: isAdmin, errors, fetchedAt: new Date().toISOString() };
}

const versionOf = (entry: Entry) =>
  createHash("sha256").update(JSON.stringify([entry.id, entry.code, entry.amount, entry.fields, entry.lines])).digest("hex").slice(0, 24);

async function findEntry(kind: PendingKind, id: string, user: MobileUser) {
  const entry = (await load(kind, user)).find((candidate) => candidate.id === id);
  if (!entry) throw new PendingError("Este pendiente ya fue procesado o no tienes acceso.", 404);
  return entry;
}

export async function pendingDetail(kind: PendingKind, id: string, user: MobileUser): Promise<PendingDetail> {
  const entry = await findEntry(kind, id, user);
  const version = versionOf(entry);
  const extra = kind === "qc" ? await qcDevices(entry.id) : null;
  return { ...entry, ...extra, kind, version };
}

export type DecideInput = {
  decision: Decision;
  version: string;
  observation?: string;
  roleCode?: string;
};

export async function decidePending(kind: PendingKind, id: string, input: DecideInput, user: MobileUser) {
  const entry = await findEntry(kind, id, user);
  const action = entry.actions.find((candidate) => candidate.decision === input.decision);
  if (!action) throw new PendingError("La web no permite esa acción sobre este registro.", 403);
  if (versionOf(entry) !== input.version) {
    throw new PendingError("El registro cambió. Revisa el detalle actualizado antes de decidir.", 409);
  }
  const approve = input.decision === "approve";
  let result: { success: boolean; error?: string };
  switch (kind) {
    case "reparacion":
      result = await approveRepairJobAction({ jobId: id });
      break;
    case "desbloqueo":
      result = await approveUnlockRequestAction({ requestId: id, action: input.decision, observation: input.observation });
      break;
    case "qc": {
      const [batchId, reviewerId, portionId] = id.split("~");
      result = await approveRevisionBatchAction({ id: batchId, reviewerId: reviewerId || undefined, portionId: portionId || undefined, reject: !approve });
      break;
    }
    case "retiro": {
      if (!approve) {
        result = await cancelWithdrawalAction({ entryId: id });
        break;
      }
      const { pending } = unwrap(await getPendingWithdrawalsAction());
      const row = pending.find((candidate) => candidate.id === id);
      if (!row) throw new PendingError("Este retiro ya fue procesado.", 409);
      result = await redeemWithdrawalAction({ entryId: id, secureToken: row.secureToken });
      break;
    }
    case "almacen":
      result = await updateWarehouseRequestStatusAction(id, approve ? "APPROVED" : "REJECTED");
      break;
    case "acceso": {
      if (!approve) {
        result = await rejectAccessRequestAction(id);
        break;
      }
      const role = entry.roles?.find((candidate) => candidate.code === input.roleCode);
      if (!role) throw new PendingError("Elige el rol de la cuenta nueva.", 400);
      result = await approveAccessRequestAction(id, role.code, role.modules);
      break;
    }
    case "imei":
      result = await resolveImeiRequestAction({ id, accept: approve });
      break;
    default:
      throw new PendingError("Este pendiente solo se consulta.", 403);
  }
  if (!result.success) throw new PendingError(result.error || "No se pudo completar la acción.", 409);
  return { message: action.success };
}
