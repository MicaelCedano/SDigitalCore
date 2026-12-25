import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { PENDING_KINDS } from "@/lib/movil/contract";
import { movilJson, readJson, withActor } from "@/lib/movil/http";
import { PendingError, decidePending, pendingDetail } from "@/lib/movil/pendientes";

const params = z.object({ kind: z.enum(PENDING_KINDS), id: z.string().min(1).max(300) });
const body = z.object({
  decision: z.enum(["approve", "reject"]),
  version: z.string().length(24),
  observation: z.string().trim().max(1000).optional(),
  roleCode: z.string().max(32).optional(),
});
type Context = { params: Promise<{ kind: string; id: string }> };

const failure = (error: unknown) => {
  if (error instanceof PendingError) return movilJson({ error: error.message }, error.status);
  throw error;
};

export async function GET(request: Request, context: Context) {
  return withActor(request, async ({ user }) => {
    const parsed = params.safeParse(await context.params);
    if (!parsed.success) return movilJson({ error: "Pendiente inválido." }, 400);
    try {
      return movilJson(await pendingDetail(parsed.data.kind, parsed.data.id, user));
    } catch (error) {
      return failure(error);
    }
  });
}

export async function POST(request: Request, context: Context) {
  return withActor(request, async ({ user }) => {
    const target = params.safeParse(await context.params);
    const input = body.safeParse(await readJson(request));
    if (!target.success || !input.success) return movilJson({ error: "Solicitud inválida." }, 400);
    const { kind, id } = target.data;
    try {
      const result = await decidePending(kind, id, input.data, user);
      // La acción web ya audita la operación; esto deja constancia de que salió del teléfono.
      await logAudit({
        userId: user.id,
        action: `mobile.${input.data.decision}`,
        module: "mobile",
        entityType: kind,
        entityId: id,
      });
      return movilJson(result);
    } catch (error) {
      return failure(error);
    }
  });
}
