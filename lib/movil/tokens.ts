import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_DAYS = 30;
export const WIDGET_TTL_DAYS = 180;

export type AccessClaims = { sid: string; uid: string; exp: number };

/** Clave propia derivada de AUTH_SECRET: un token móvil nunca sirve como cookie web. */
function signingKey() {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Falta AUTH_SECRET en el servidor.");
  return createHmac("sha256", secret).update("sdigitalcore:movil:access:v1").digest();
}

const sign = (payload: string) => createHmac("sha256", signingKey()).update(payload).digest("base64url");

export function signAccessToken(sid: string, uid: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + ACCESS_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ sid, uid, exp })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyAccessToken(token: string, now = Date.now()): AccessClaims | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AccessClaims;
    if (typeof claims.sid !== "string" || typeof claims.uid !== "string" || typeof claims.exp !== "number") return null;
    return claims.exp * 1000 > now ? claims : null;
  } catch {
    return null;
  }
}

export const newSecret = () => randomBytes(32).toString("base64url");

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/**
 * Valor guardado en la tabla `session`. El hash de la contraseña forma parte del
 * refresh: al cambiar la clave, las sesiones móviles anteriores dejan de renovar.
 */
export const storedRefreshToken = (token: string, passwordHash: string) => `m:${sha256(`${token}|${passwordHash}`)}`;
export const storedWidgetToken = (token: string) => `w:${sha256(token)}`;
