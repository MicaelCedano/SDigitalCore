import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { verifyUserCredentials } from "@/lib/auth/credentials";
import { prisma } from "@/lib/db/prisma";
import { movilJson, readJson } from "@/lib/movil/http";
import { createMobileSession } from "@/lib/movil/session";
import { RATE_LIMITS, clientIpFrom, reserveRateLimitedAttempt } from "@/lib/security/rate-limit";
import { loginSchema } from "@/lib/validation/auth";

const schema = loginSchema.extend({ deviceName: z.string().trim().max(80).optional() });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request, 4096));
  if (!parsed.success) return movilJson({ error: "Escribe tu usuario y contraseña." }, 400);
  const { username, password, deviceName } = parsed.data;
  try {
    const ip = clientIpFrom(request.headers);
    // Mismo límite de intentos que el login de la web.
    const attempt = await reserveRateLimitedAttempt(prisma, RATE_LIMITS.loginFailure, username, ip);
    if (!attempt.allowed) return movilJson({ error: "Demasiados intentos. Espera unos minutos y vuelve a probar." }, 429);
    const user = await verifyUserCredentials(username, password);
    if (!user) return movilJson({ error: "Usuario o contraseña incorrectos." }, 401);
    await attempt.release();
    const session = await createMobileSession(user.id);
    if (!session) return movilJson({ error: "Usuario o contraseña incorrectos." }, 401);
    await logAudit({
      userId: user.id,
      action: "auth.mobile.login",
      module: "mobile",
      entityType: "user",
      entityId: user.id,
      afterData: { device: deviceName ?? null },
      ipAddress: ip ?? undefined,
    });
    return movilJson(session);
  } catch (error) {
    console.error("[movil] No se pudo iniciar sesión", error instanceof Error ? error.message : error);
    return movilJson({ error: "No se pudo iniciar sesión. Inténtalo de nuevo." }, 503);
  }
}
