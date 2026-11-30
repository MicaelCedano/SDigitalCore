import type { Prisma } from "@prisma/client";

export function normalizeRepairIdentifier(value: string) {
  return value.trim().toUpperCase();
}

export function findActiveRepairItems(tx: Prisma.TransactionClient, identifiers: string[], caseIds: string[]) {
  return tx.repairJobItem.findMany({
    where: {
      job: { status: { in: ["PENDING_PAYMENT", "PAID"] } },
      OR: [
        { imei: { in: identifiers, mode: "insensitive" } },
        ...(caseIds.length ? [{ warrantyCaseId: { in: caseIds } }] : []),
      ],
    },
    select: {
      imei: true,
      warrantyCaseId: true,
      createdAt: true,
      resultado: true,
      job: { select: { jobCode: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

type RepairHistoryItem = Awaited<ReturnType<typeof findActiveRepairItems>>[number];
type ReentryCase = { id: string; imei: string; problem: string; createdAt: Date; createdById: string | null };

export function isEarlierRepair(item: RepairHistoryItem, warranty: ReentryCase) {
  return item.warrantyCaseId !== warranty.id && item.createdAt < warranty.createdAt;
}

export function getNewFaultConfirmation(warranty: ReentryCase, technicianId: string, qcId: string, history: RepairHistoryItem[]) {
  if (!warranty.createdById || warranty.createdById === technicianId || qcId === technicianId) return null;
  const imei = normalizeRepairIdentifier(warranty.imei);
  const previous = history.find((item) =>
    item.resultado === "REPAIRED" && normalizeRepairIdentifier(item.imei) === imei && isEarlierRepair(item, warranty),
  );
  if (!previous) return null;
  return { technicianId, imei, problem: warranty.problem, previousJobCode: previous.job.jobCode };
}

export const newFaultEventFilter = {
  type: { in: ["ASSIGNED_TO_TECHNICIAN", "STATUS_CHANGED"] },
} satisfies Prisma.WarrantyEventWhereInput;

export function matchesNewFaultConfirmation(data: Prisma.JsonValue | null, warranty: ReentryCase, technicianId: string) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const confirmation = data.newFault;
  if (!confirmation || typeof confirmation !== "object" || Array.isArray(confirmation)) return false;
  return confirmation.technicianId === technicianId &&
    confirmation.imei === normalizeRepairIdentifier(warranty.imei) &&
    confirmation.problem === warranty.problem &&
    Boolean(warranty.createdById && warranty.createdById !== technicianId);
}
