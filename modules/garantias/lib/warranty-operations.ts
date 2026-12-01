// Lógica interna de garantías. No lleva "use server": estas funciones reciben
// el actor como parámetro y solo deben llamarse desde código de servidor que
// ya validó sesión y permisos (acciones de garantías, MCP, reparaciones).

import { prisma } from "@/lib/db/prisma";
import {
  flowSchema,
  updateWarrantySchema,
} from "@/lib/validation/warranty";
import { civilDate, nextWarrantyNumber } from "@/modules/garantias/lib/document-number";
import { getWarrantyStatusLabel } from "@/modules/garantias/lib/status-machine";
import { Prisma, WarrantyDocumentType, WarrantyEventType, WarrantyStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { sendPushToRole, sendPushToUsers } from "@/lib/mobile/push";

export type Result<T> = { success: true; data: T } | { success: false; error: string; fieldErrors?: Record<string, string[]> };
export type FlowOperation = "assign" | "receive-repaired" | "receive-unrepaired" | "send-supplier" | "receive-supplier" | "mark-ready" | "deliver" | "credit";

export class WarrantyActionError extends Error {}

export const ok = <T>(data: T): Result<T> => ({ success: true, data });

export function fail(error: unknown): Result<never> {
  if (error instanceof WarrantyActionError) return { success: false, error: error.message };
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return { success: false, error: "Ya existe un caso abierto con uno de esos IMEI o seriales. Actualiza el panel y revisa el registro existente." };
  }
  console.error("[garantias] Error en operación", error);
  return { success: false, error: "No se pudo completar la operación. Inténtalo nuevamente." };
}

export function auditData(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export function normalizeName(value: string | undefined) {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

export function comparableName(value: string | undefined | null) {
  return normalizeName(value ?? undefined).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
}

export function revalidateWarranty(caseCodes: string[], documentCode?: string | null) {
  revalidatePath("/garantias");
  revalidatePath("/garantias/historial/documentos");
  for (const caseCode of caseCodes) revalidatePath(`/garantias/${caseCode}`);
  if (documentCode) revalidatePath(`/garantias/documentos/${documentCode}`);
}

export const documentSelect = {
  id: true,
  documentCode: true,
  type: true,
  counterpartyName: true,
  documentDate: true,
  notes: true,
  createdAt: true,
  createdBy: { select: { name: true } },
  items: {
    orderBy: { sortOrder: "asc" as const },
    select: {
      id: true,
      sortOrder: true,
      case: { select: { caseCode: true, imei: true, model: true, color: true, clientName: true, problem: true } },
    },
  },
} satisfies Prisma.WarrantyDocumentSelect;

export const documentPrefix: Record<WarrantyDocumentType, string> = {
  INTAKE_RECEIPT: "REC",
  TECHNICIAN_ASSIGNMENT: "TECN",
  TECHNICIAN_RECEIPT_REPAIRED: "TECN",
  TECHNICIAN_RECEIPT_UNREPAIRED: "TECN",
  SUPPLIER_SHIPMENT: "SUPL",
  SUPPLIER_RECEIPT: "SUPL",
  CUSTOMER_DELIVERY: "COND",
  CREDIT_NOTE: "NC",
};

export async function createDocument(
  tx: Prisma.TransactionClient,
  actorId: string,
  type: WarrantyDocumentType,
  counterpartyName: string,
  caseIds: string[],
  notes?: string,
) {
  const prefix = documentPrefix[type];
  const code = await nextWarrantyNumber(tx, new Date(), prefix, prefix);
  return tx.warrantyDocument.create({
    data: {
      documentCode: code,
      type,
      counterpartyName,
      documentDate: civilDate(new Date()),
      createdById: actorId,
      notes: notes || undefined,
      items: { create: caseIds.map((caseId, sortOrder) => ({ caseId, sortOrder })) },
    },
    select: { id: true, documentCode: true },
  });
}

export async function createEvent(
  tx: Prisma.TransactionClient,
  caseId: string,
  actor: { id: string; name?: string | null },
  type: WarrantyEventType,
  extra: {
    fromStatus?: WarrantyStatus;
    toStatus?: WarrantyStatus;
    counterpartyName?: string;
    reason?: string;
    beforeData?: unknown;
    afterData?: unknown;
  } = {},
) {
  return tx.warrantyEvent.create({
    data: {
      caseId,
      type,
      actorId: actor.id,
      actorNameSnapshot: actor.name ?? actor.id,
      fromStatus: extra.fromStatus,
      toStatus: extra.toStatus,
      counterpartyName: extra.counterpartyName,
      reason: extra.reason,
      beforeData: extra.beforeData ? auditData(extra.beforeData) : undefined,
      afterData: extra.afterData ? auditData(extra.afterData) : undefined,
    },
  });
}

export type WarrantyActor = { id: string; roleCode: string | null };

export async function updateWarrantyCaseDetailsForActor(
  actor: WarrantyActor,
  input: unknown,
): Promise<Result<{ caseCode: string }>> {
  try {
    const parsed = updateWarrantySchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "Revisa los datos del caso." };
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.warrantyCase.findUnique({ where: { caseCode: parsed.data.caseCode } });
      if (!current || current.archivedAt) throw new WarrantyActionError("Caso no encontrado o archivado.");
      if (current.imei !== parsed.data.imei) {
        const duplicate = await tx.warrantyCase.findFirst({
          where: { id: { not: current.id }, imei: parsed.data.imei, archivedAt: null, status: { notIn: ["DELIVERED", "CREDIT_NOTE"] } },
          select: { caseCode: true },
        });
        if (duplicate) throw new WarrantyActionError(`Ese IMEI o serial ya está abierto en ${duplicate.caseCode}.`);
      }
      const updated = await tx.warrantyCase.update({
        where: { id: current.id },
        data: {
          clientName: normalizeName(parsed.data.clientName),
          model: normalizeName(parsed.data.model),
          imei: parsed.data.imei,
          problem: parsed.data.problem.trim(),
          ...(parsed.data.color !== undefined
            ? { color: parsed.data.color ? normalizeName(parsed.data.color) : null }
            : {}),
          updatedById: actor.id,
        },
      });
      await createEvent(tx, current.id, actor, "DETAILS_UPDATED", { beforeData: current, afterData: updated });
      await tx.auditLog.create({ data: { userId: actor.id, action: "warranty.details.update", module: "garantias", entityType: "WarrantyCase", entityId: current.id, beforeData: auditData(current), afterData: auditData(updated) } });
      return { caseCode: updated.caseCode };
    });
    revalidateWarranty([result.caseCode]);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}

export const flowRules: Record<FlowOperation, {
  toStatus: WarrantyStatus;
  allowed: WarrantyStatus[];
  documentType: WarrantyDocumentType | null;
  eventType: WarrantyEventType;
  needsCounterparty: boolean;
  needsReason: boolean;
}> = {
  assign: { toStatus: "IN_REPAIR", allowed: ["RECEIVED", "RECEIVED_FROM_SUPPLIER"], documentType: "TECHNICIAN_ASSIGNMENT", eventType: "ASSIGNED_TO_TECHNICIAN", needsCounterparty: true, needsReason: false },
  "receive-repaired": { toStatus: "RECEIVED_FROM_TECHNICIAN", allowed: ["TECHNICIAN_REPORTED_REPAIRED", "IN_REPAIR"], documentType: "TECHNICIAN_RECEIPT_REPAIRED", eventType: "RECEIVED_REPAIRED", needsCounterparty: true, needsReason: false },
  "receive-unrepaired": { toStatus: "RECEIVED", allowed: ["TECHNICIAN_REPORTED_UNREPAIRED", "IN_REPAIR"], documentType: "TECHNICIAN_RECEIPT_UNREPAIRED", eventType: "RECEIVED_UNREPAIRED", needsCounterparty: true, needsReason: false },
  "send-supplier": { toStatus: "SENT_TO_SUPPLIER", allowed: ["RECEIVED", "RECEIVED_FROM_TECHNICIAN"], documentType: "SUPPLIER_SHIPMENT", eventType: "SENT_TO_SUPPLIER", needsCounterparty: true, needsReason: false },
  "receive-supplier": { toStatus: "RECEIVED_FROM_SUPPLIER", allowed: ["SENT_TO_SUPPLIER"], documentType: "SUPPLIER_RECEIPT", eventType: "RECEIVED_FROM_SUPPLIER", needsCounterparty: true, needsReason: true },
  "mark-ready": { toStatus: "READY_FOR_CUSTOMER", allowed: ["RECEIVED_FROM_TECHNICIAN", "RECEIVED_FROM_SUPPLIER"], documentType: null, eventType: "READY_FOR_CUSTOMER", needsCounterparty: false, needsReason: false },
  deliver: { toStatus: "DELIVERED", allowed: ["READY_FOR_CUSTOMER"], documentType: "CUSTOMER_DELIVERY", eventType: "DELIVERED_TO_CUSTOMER", needsCounterparty: true, needsReason: true },
  credit: { toStatus: "CREDIT_NOTE", allowed: ["RECEIVED", "IN_REPAIR", "RECEIVED_FROM_TECHNICIAN", "SENT_TO_SUPPLIER", "RECEIVED_FROM_SUPPLIER", "READY_FOR_CUSTOMER"], documentType: "CREDIT_NOTE", eventType: "CREDIT_NOTE_MARKED", needsCounterparty: false, needsReason: true },
};

export async function applyWarrantyFlowForActor(
  actor: WarrantyActor,
  input: unknown,
  operation: FlowOperation,
): Promise<Result<{ documentCode?: string; status: WarrantyStatus }>> {
  try {
    const parsed = flowSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "Revisa los datos del flujo." };
    const data = parsed.data;
    const rule = flowRules[operation];
    let counterpartyName = normalizeName(data.counterpartyName);
    const reason = data.reason?.trim();
    const caseObservations = data.caseObservations ?? {};

    // "Enviar a Reparaciones": si viene technicianId real, resolver el usuario y
    // usar su nombre como contraparte (assignedTechnicianName snapshot) + enlazar ID.
    let technicianId: string | null = null;
    if (data.technicianId) {
      const technician = await prisma.user.findFirst({
        where: { id: data.technicianId, status: "ACTIVE" },
        select: { id: true, name: true, username: true },
      });
      if (!technician) return { success: false, error: "El técnico indicado no existe o no está activo." };
      technicianId = technician.id;
      counterpartyName = normalizeName(counterpartyName || technician.name || technician.username || "");
    } else if (operation === "assign" && counterpartyName) {
      const technician = await prisma.user.findFirst({
        where: {
          status: "ACTIVE",
          roleCode: "TECNICO",
          allowedModules: { has: "reparaciones" },
          OR: [
            { username: { equals: counterpartyName, mode: "insensitive" } },
            { name: { equals: counterpartyName, mode: "insensitive" } },
            { name: { contains: counterpartyName, mode: "insensitive" } },
          ],
        },
        select: { id: true, name: true, username: true },
      });
      if (!technician) return { success: false, error: "Selecciona un técnico activo con acceso a Reparaciones." };
      technicianId = technician.id;
      counterpartyName = normalizeName(technician.name || technician.username || counterpartyName);
    }

    if (rule.needsCounterparty && !counterpartyName) return { success: false, error: "La contraparte es obligatoria." };
    if (rule.needsReason && !reason) return { success: false, error: "La resolución u observación es obligatoria." };

    const result = await prisma.$transaction(async (tx) => {
      const cases = await tx.warrantyCase.findMany({ where: { caseCode: { in: data.caseCodes }, archivedAt: null } });
      if (cases.length !== data.caseCodes.length) throw new WarrantyActionError("Uno o más casos no existen o están archivados.");
      if (cases.some((item) => !rule.allowed.includes(item.status))) throw new WarrantyActionError("Uno o más casos cambiaron de estado y ya no son elegibles.");
      if (
        (operation === "receive-repaired" || operation === "receive-unrepaired") &&
        actor.roleCode === "TECNICO" &&
        cases.some((item) => item.assignedTechnicianId === actor.id)
      ) {
        throw new WarrantyActionError("El técnico que reportó el resultado no puede confirmar su propia recepción. Debe confirmarla otra persona.");
      }
      if (operation === "deliver" && cases.some((item) => comparableName(item.clientName) !== comparableName(counterpartyName))) {
        throw new WarrantyActionError("Para entregar, todos los casos deben pertenecer al cliente indicado.");
      }
      // La recepción desde técnico no compara el nombre: puede existir una diferencia de escritura histórica.
      if (false && operation.startsWith("receive-") && operation !== "receive-supplier" && cases.some((item) => comparableName(item.assignedTechnicianName) !== comparableName(counterpartyName))) {
        throw new WarrantyActionError("El técnico indicado no coincide con el técnico asignado en uno o más casos.");
      }
      if (operation === "receive-supplier" && cases.some((item) => comparableName(item.currentSupplierName) !== comparableName(counterpartyName))) {
        throw new WarrantyActionError("El suplidor indicado no coincide con el envío registrado en uno o más casos.");
      }

      for (const item of cases) {
        const update = await tx.warrantyCase.updateMany({
          where: { id: item.id, status: item.status, archivedAt: null },
          data: {
            status: rule.toStatus,
            updatedById: actor.id,
            ...(operation === "assign" ? { assignedTechnicianName: counterpartyName, assignedTechnicianId: technicianId ?? undefined, currentSupplierName: null } : {}),
            ...(operation === "receive-repaired" || operation === "receive-unrepaired" ? { assignedTechnicianId: null, assignedTechnicianName: null } : {}),
            ...(operation === "send-supplier" ? { currentSupplierName: counterpartyName, assignedTechnicianId: null, assignedTechnicianName: null } : {}),
            ...(operation === "receive-supplier" ? { currentSupplierName: null } : {}),
            ...(operation === "deliver" || operation === "credit" ? { assignedTechnicianId: null, assignedTechnicianName: null, currentSupplierName: null } : {}),
          },
        });
        if (update.count !== 1) throw new WarrantyActionError(`El caso ${item.caseCode} fue actualizado por otra persona. Recarga e inténtalo nuevamente.`);
        const itemReason = operation === "receive-unrepaired" ? caseObservations[item.caseCode]?.trim() || reason : reason;
        await createEvent(tx, item.id, actor, rule.eventType, { fromStatus: item.status, toStatus: rule.toStatus, counterpartyName: counterpartyName || item.clientName, reason: itemReason });
      }
      const document = rule.documentType
        ? await createDocument(tx, actor.id, rule.documentType, counterpartyName || cases[0].clientName, cases.map((item) => item.id), reason)
        : null;
      await tx.auditLog.create({
        data: {
          userId: actor.id,
          action: `warranty.${operation}`,
          module: "garantias",
          entityType: document ? "WarrantyDocument" : "WarrantyCase",
          entityId: document?.id ?? cases[0].id,
          afterData: auditData({ caseCodes: data.caseCodes, toStatus: rule.toStatus, counterpartyName, reason, documentCode: document?.documentCode ?? null }),
        },
      });
      return { documentCode: document?.documentCode, status: rule.toStatus };
    });
    await sendPushToRole("ADMIN", {
      title: `Garantía ${data.caseCodes[0]} actualizada`,
      body: `${data.caseCodes.length} caso(s): ${getWarrantyStatusLabel(rule.toStatus).toLocaleLowerCase("es")}.`,
      route: `/garantias/${data.caseCodes[0]}`,
      type: `warranty.${operation}`,
    });
    if (operation === "assign" && technicianId) {
      await sendPushToUsers([technicianId], {
        title: "Garantía asignada",
        body: `${data.caseCodes.length} caso(s) fueron asignados para reparación.`,
        route: "/reparaciones",
        type: "warranty.assigned",
      });
    }
    revalidateWarranty(data.caseCodes, result.documentCode);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
