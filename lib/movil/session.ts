import { prisma } from "@/lib/db/prisma";
import {
  ACCESS_TTL_SECONDS,
  REFRESH_TTL_DAYS,
  WIDGET_TTL_DAYS,
  newSecret,
  signAccessToken,
  storedRefreshToken,
  storedWidgetToken,
  verifyAccessToken,
} from "./tokens";

/*
 * Las sesiones móviles reutilizan la tabla `session` de Auth.js (la web usa JWT y
 * no la toca), así que no hace falta ninguna migración.
 */

const days = (amount: number) => new Date(Date.now() + amount * 86_400_000);

export type MobileUser = {
  id: string;
  name: string | null;
  email: string;
  roleCode: string;
  allowedModules: string[];
};

const userSelect = {
  id: true,
  name: true,
  email: true,
  roleCode: true,
  allowedModules: true,
  status: true,
  passwordHash: true,
} as const;

export async function createMobileSession(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userSelect });
  if (!user || user.status !== "ACTIVE" || !user.passwordHash) return null;

  await prisma.session.deleteMany({
    where: { userId, expires: { lt: new Date() }, OR: [{ sessionToken: { startsWith: "m:" } }, { sessionToken: { startsWith: "w:" } }] },
  });

  const refreshToken = `${user.id}.${newSecret()}`;
  const session = await prisma.session.create({
    data: { userId: user.id, sessionToken: storedRefreshToken(refreshToken, user.passwordHash), expires: days(REFRESH_TTL_DAYS) },
    select: { id: true },
  });
  const widgetToken = `${session.id}.${newSecret()}`;
  await prisma.session.create({
    data: { userId: user.id, sessionToken: storedWidgetToken(widgetToken), expires: days(WIDGET_TTL_DAYS) },
  });

  return {
    accessToken: signAccessToken(session.id, user.id),
    expiresIn: ACCESS_TTL_SECONDS,
    refreshToken,
    widgetToken,
    user: publicUser(user),
  };
}

const publicUser = (user: MobileUser): MobileUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  roleCode: user.roleCode,
  allowedModules: user.allowedModules,
});

/** Rota el refresh token. El anterior deja de servir en la misma escritura. */
export async function refreshMobileSession(refreshToken: string) {
  const userId = refreshToken.split(".")[0];
  if (!userId) return null;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userSelect });
  if (!user || user.status !== "ACTIVE" || !user.passwordHash) return null;

  const current = await prisma.session.findUnique({
    where: { sessionToken: storedRefreshToken(refreshToken, user.passwordHash) },
    select: { id: true, userId: true, expires: true },
  });
  if (!current || current.userId !== user.id || current.expires < new Date()) return null;

  const next = `${user.id}.${newSecret()}`;
  const rotated = await prisma.session.updateMany({
    where: { id: current.id, sessionToken: storedRefreshToken(refreshToken, user.passwordHash) },
    data: { sessionToken: storedRefreshToken(next, user.passwordHash), expires: days(REFRESH_TTL_DAYS) },
  });
  if (rotated.count !== 1) return null;

  // El widget y la revisión de avisos viven mientras se use la app. Alargar todos
  // los del usuario es seguro: cada uno exige además su sesión principal vigente.
  await prisma.session.updateMany({
    where: { userId: user.id, sessionToken: { startsWith: "w:" }, expires: { gt: new Date() } },
    data: { expires: days(WIDGET_TTL_DAYS) },
  });

  return {
    accessToken: signAccessToken(current.id, user.id),
    expiresIn: ACCESS_TTL_SECONDS,
    refreshToken: next,
    user: publicUser(user),
  };
}

/** Usuario del access token: firma vigente, sesión sin cerrar y cuenta activa. */
export async function mobileActor(accessToken: string) {
  const claims = verifyAccessToken(accessToken);
  if (!claims) return null;
  const session = await prisma.session.findUnique({
    where: { id: claims.sid },
    select: { id: true, userId: true, expires: true, user: { select: userSelect } },
  });
  if (!session || session.userId !== claims.uid || session.expires < new Date()) return null;
  if (session.user.status !== "ACTIVE") return null;
  return { sessionId: session.id, user: publicUser(session.user) };
}

export async function widgetActor(widgetToken: string) {
  const sid = widgetToken.split(".")[0];
  if (!sid) return null;
  const [widget, parent] = await Promise.all([
    prisma.session.findUnique({
      where: { sessionToken: storedWidgetToken(widgetToken) },
      select: { userId: true, expires: true, user: { select: userSelect } },
    }),
    prisma.session.findUnique({ where: { id: sid }, select: { userId: true, expires: true } }),
  ]);
  // Si la sesión principal se cerró o venció, el widget también queda fuera.
  if (!widget || !parent || parent.userId !== widget.userId || parent.expires < new Date()) return null;
  if (widget.expires < new Date() || widget.user.status !== "ACTIVE") return null;
  return { user: publicUser(widget.user) };
}

export async function closeMobileSession(sessionId: string, userId: string, widgetToken?: string, pushToken?: string) {
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { id: sessionId, userId } }),
    ...(widgetToken ? [prisma.session.deleteMany({ where: { userId, sessionToken: storedWidgetToken(widgetToken) } })] : []),
    ...(pushToken ? [prisma.pushDevice.deleteMany({ where: { userId, token: pushToken } })] : []),
  ]);
}
