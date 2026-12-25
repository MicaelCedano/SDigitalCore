import { z } from "zod";
import { movilJson, readJson, unauthorized } from "@/lib/movil/http";
import { refreshMobileSession } from "@/lib/movil/session";

const schema = z.object({ refreshToken: z.string().min(20).max(300) });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request, 2048));
  if (!parsed.success) return unauthorized();
  try {
    const session = await refreshMobileSession(parsed.data.refreshToken);
    return session ? movilJson(session) : unauthorized();
  } catch (error) {
    console.error("[movil] No se pudo renovar la sesión", error instanceof Error ? error.message : error);
    return movilJson({ error: "No se pudo renovar la sesión. Inténtalo de nuevo." }, 503);
  }
}
