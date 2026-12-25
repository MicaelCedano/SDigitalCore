import { requestActor } from "@/lib/auth/actor-context";
import { bearer, movilJson, unauthorized } from "@/lib/movil/http";
import { moneyChart } from "@/lib/movil/inicio";
import { listPending } from "@/lib/movil/pendientes";
import { PENDING_LABELS } from "@/lib/movil/contract";
import { widgetActor } from "@/lib/movil/session";

/** Solo lectura, para el widget y la revisión periódica de avisos. */
export async function GET(request: Request) {
  const token = bearer(request);
  if (!token) return unauthorized();
  try {
    const actor = await widgetActor(token);
    if (!actor) return unauthorized();
    const { id, email, name } = actor.user;
    const pending = await requestActor.run({ id, email, name }, () => listPending(actor.user));
    const chart = actor.user.roleCode === "ADMIN" ? moneyChart(pending.items) : null;
    return movilJson({
      chart,
      count: pending.items.length,
      // Sin nombres ni montos: es lo que puede terminar en una notificación.
      items: pending.items.map((item) => ({ kind: item.kind, id: item.id, label: PENDING_LABELS[item.kind] })),
      complete: pending.errors.length === 0,
    });
  } catch (error) {
    console.error("[movil] No se pudo preparar el widget", error instanceof Error ? error.message : error);
    return movilJson({ error: "No disponible." }, 503);
  }
}
