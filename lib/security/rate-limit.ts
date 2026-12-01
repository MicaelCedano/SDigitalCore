import { createHash } from "node:crypto";

/**
 * Límite de intentos para acciones públicas (login, recuperación de contraseña,
 * solicitud de acceso). Usa la tabla audit_log como almacenamiento para no
 * depender de memoria del proceso (Vercel levanta varias instancias) ni de una
 * migración nueva. Cada intento queda registrado con su acción, una clave
 * derivada del identificador y la IP.
 */

export type RateLimitRule = {
  /** Valor de audit_log.action con el que se registran los intentos. */
  action: string;
  windowMs: number;
  maxPerKey: number;
  maxPerIp: number;
};

export type RateLimitStore = {
  auditLog: {
    count(args: { where: Record<string, unknown> }): Promise<number>;
    create(args: { data: Record<string, unknown> }): Promise<unknown>;
  };
};

export const RATE_LIMITS = {
  loginFailure: { action: "auth.login.failed", windowMs: 15 * 60 * 1000, maxPerKey: 5, maxPerIp: 30 },
  passwordReset: { action: "auth.password_reset.attempt", windowMs: 60 * 60 * 1000, maxPerKey: 3, maxPerIp: 10 },
  accessRequest: { action: "auth.access_request.attempt", windowMs: 60 * 60 * 1000, maxPerKey: 3, maxPerIp: 5 },
} satisfies Record<string, RateLimitRule>;

/** Clave estable y no reversible para un usuario o correo. */
export function rateLimitKey(identifier: string) {
  return createHash("sha256").update(identifier.trim().toLowerCase()).digest("hex").slice(0, 40);
}

export function clientIpFrom(headers: Pick<Headers, "get"> | null | undefined): string | null {
  if (!headers) return null;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headers.get("x-real-ip")?.trim() || null;
  return ip ? ip.slice(0, 64) : null;
}

export async function isRateLimited(
  store: RateLimitStore,
  rule: RateLimitRule,
  identifier: string | null,
  ip: string | null,
  now = new Date(),
) {
  const since = new Date(now.getTime() - rule.windowMs);
  const base = { action: rule.action, module: "auth", createdAt: { gte: since } };
  const [byKey, byIp] = await Promise.all([
    identifier ? store.auditLog.count({ where: { ...base, entityId: rateLimitKey(identifier) } }) : Promise.resolve(0),
    ip ? store.auditLog.count({ where: { ...base, ipAddress: ip } }) : Promise.resolve(0),
  ]);
  return byKey >= rule.maxPerKey || byIp >= rule.maxPerIp;
}

export async function recordRateLimitedAttempt(
  store: RateLimitStore,
  rule: RateLimitRule,
  identifier: string | null,
  ip: string | null,
) {
  await store.auditLog.create({
    data: {
      action: rule.action,
      module: "auth",
      entityType: "rate_limit",
      entityId: identifier ? rateLimitKey(identifier) : null,
      ipAddress: ip,
    },
  });
}
