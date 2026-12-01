// Sin "use server": recibe el actor como parámetro y solo debe llamarse desde
// código de servidor que ya validó sesión y permisos.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { logAudit } from "@/lib/audit";
import { sendPushToUsers } from "@/lib/mobile/push";

export const statusSchema = z.enum(["PENDING", "IN_PROGRESS", "IN_REVIEW", "COMPLETED", "CANCELLED"]);

export function canAccessTask(user: { id: string; roleCode: string; allowedModules: string[] }, task: { creatorId: string; assigneeId: string | null; sourceModule: string }) {
  return user.roleCode === "ADMIN" || task.creatorId === user.id || task.assigneeId === user.id || user.allowedModules.includes(task.sourceModule);
}

export function parseDueDate(value: string | undefined) {
  if (!value) return null;
  const dateOnly = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) throw new Error("La fecha límite no es válida.");
  const parsed = new Date(`${dateOnly}T23:59:59.999-04:00`);
  if (Number.isNaN(parsed.getTime())) throw new Error("La fecha límite no es válida.");
  return parsed;
}

const taskPatchSchema = z.object({
  titulo: z.string().trim().min(3).max(160).optional(),
  descripcion: z.string().trim().max(5000).nullable().optional(),
  prioridad: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  vence: z.string().nullable().optional(),
  estado: statusSchema.optional(),
  comentario: z.string().trim().min(1).max(2000).optional(),
}).strict();

export async function applyWorkTaskPatchForActor(
  user: { id: string; roleCode: string; allowedModules: string[] },
  taskId: string,
  input: unknown,
) {
  const parsed = taskPatchSchema.parse(input);
  const task = await prisma.workTask.findUnique({ where: { id: taskId } });
  if (!task || !canAccessTask(user, task)) throw new Error("No puedes modificar esta tarea.");
  const touchesContent = parsed.titulo !== undefined || parsed.descripcion !== undefined || parsed.prioridad !== undefined || parsed.vence !== undefined;
  if (task.kind === "AUTOMATIC" && touchesContent) {
    throw new Error("Las tareas automáticas solo admiten estado y comentario desde esta vía.");
  }
  const dueAt = parsed.vence === undefined ? undefined : parsed.vence ? parseDueDate(parsed.vence) : null;
  const status = parsed.estado;
  const completedAt = status === undefined ? undefined : status === "COMPLETED" ? new Date() : null;
  const events = [
    ...(status && status !== task.status
      ? [{
          actorId: user.id,
          type: status === "COMPLETED" ? "COMPLETED" as const : "STATUS_CHANGED" as const,
          beforeData: { status: task.status },
          afterData: { status },
        }]
      : []),
    ...(parsed.prioridad && parsed.prioridad !== task.priority
      ? [{ actorId: user.id, type: "PRIORITY_CHANGED" as const, beforeData: { priority: task.priority }, afterData: { priority: parsed.prioridad } }]
      : []),
    ...(dueAt !== undefined && dueAt?.toISOString() !== task.dueAt?.toISOString()
      ? [{ actorId: user.id, type: "DUE_DATE_CHANGED" as const, beforeData: { dueAt: task.dueAt }, afterData: { dueAt } }]
      : []),
    ...(parsed.comentario
      ? [{ actorId: user.id, type: "COMMENTED" as const, note: parsed.comentario }]
      : []),
  ];
  const updated = await prisma.workTask.update({
    where: { id: taskId },
    data: {
      title: parsed.titulo,
      description: parsed.descripcion === undefined ? undefined : parsed.descripcion || null,
      priority: parsed.prioridad,
      dueAt,
      status,
      startedAt: status === "IN_PROGRESS" && !task.startedAt ? new Date() : undefined,
      completedAt,
      ...(events.length ? { events: { create: events } } : {}),
    },
    include: { events: { where: { type: "COMMENTED" as const }, orderBy: { createdAt: "desc" }, take: 1 } },
  });
  await logAudit({
    userId: user.id,
    action: "work_task.patch",
    module: "centro-trabajo",
    entityType: "work_task",
    entityId: task.id,
    beforeData: { title: task.title, description: task.description, priority: task.priority, dueAt: task.dueAt, status: task.status },
    afterData: { title: updated.title, description: updated.description, priority: updated.priority, dueAt: updated.dueAt, status: updated.status, comentario: parsed.comentario ?? null },
  });
  if (status && status !== task.status) {
    const recipients = [task.creatorId, task.assigneeId].filter((id): id is string => Boolean(id && id !== user.id));
    if (recipients.length) {
      await sendPushToUsers(recipients, {
        title: updated.status === "COMPLETED" ? "Tarea completada" : "Estado de tarea actualizado",
        body: `${task.title}: ${updated.status === "COMPLETED" ? "completada" : updated.status.toLowerCase().replaceAll("_", " ")}.`,
        route: task.sourceUrl || "/centro-trabajo",
        type: updated.status === "COMPLETED" ? "work_task.completed" : "work_task.status_changed",
      });
    }
  }
  revalidatePath("/centro-trabajo");
  return { success: true as const, id: updated.id, commentEventId: parsed.comentario ? updated.events[0]?.id ?? null : null };
}
