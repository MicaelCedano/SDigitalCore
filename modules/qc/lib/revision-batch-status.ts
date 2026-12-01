// Sin "use server": recibe el actor como parámetro y solo debe llamarse desde
// código de servidor que ya validó sesión y permisos.

import { prisma } from "@/lib/db/prisma";
import { logAudit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import type { QcBatchStatus } from "@prisma/client";
import { updateRevisionBatchStatusSchema, type UpdateRevisionBatchStatusInput } from "@/lib/validation/revision-batch";

/**
 * Actualiza el estado de un Lote de Revisión (ej. PENDING_REVIEW -> IN_REVIEW -> COMPLETED -> CANCELLED)
 */
export async function updateRevisionBatchStatusForActor(actorId: string, input: UpdateRevisionBatchStatusInput) {
  try {
    const validated = updateRevisionBatchStatusSchema.parse(input);
    const existing = await prisma.qcRevisionBatch.findUnique({
      where: { id: validated.id },
      include: { devices: true },
    });

    if (!existing) {
      return { success: false, error: "Lote de Revisión no encontrado" };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.qcRevisionBatch.update({
        where: { id: validated.id },
        data: {
          status: validated.status as QcBatchStatus,
          notes: validated.notes !== undefined ? validated.notes : existing.notes,
          completedAt: validated.status === "COMPLETED" ? new Date() : existing.completedAt,
        },
      });

      // El pago a revisores NO ocurre aquí: solo en approveRevisionBatchAction
      // (el admin acepta el lote SUBMITTED y se acredita el pago).

      return u;
    });

    await logAudit({
      userId: actorId,
      action: "qc_batch.update_status",
      module: "qc",
      entityType: "qc_revision_batch",
      entityId: updated.id,
      beforeData: { status: existing.status },
      afterData: { status: updated.status, notes: updated.notes },
    });

    revalidatePath("/qc/lotes");
    revalidatePath(`/qc/lotes/${updated.id}`);
    revalidatePath("/qc/equipos-revisados");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: updated,
      message: `Estado del Lote ${updated.batchNumber} actualizado a ${updated.status}.`,
    };
  } catch (error) {
    console.error("Error al actualizar estado del lote:", error);
    return { success: false, error: "Error al actualizar el estado del Lote de Revisión" };
  }
}
