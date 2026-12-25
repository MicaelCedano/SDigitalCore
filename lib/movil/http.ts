import { NextResponse } from "next/server";
import { requestActor } from "@/lib/auth/actor-context";
import { mobileActor, type MobileUser } from "./session";

export const noStore = { "Cache-Control": "private, no-store", Vary: "Authorization" };

export const movilJson = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });

export const bearer = (request: Request) => /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";

export const unauthorized = () => movilJson({ error: "Tu sesión venció. Vuelve a iniciar sesión.", code: "SESSION" }, 401);

export type MovilContext = { user: MobileUser; sessionId: string };

/**
 * Autentica el Bearer y ejecuta el manejador con ese usuario como actor, para
 * que las acciones y lectores de la web apliquen sus mismos permisos.
 */
export async function withActor(request: Request, handler: (context: MovilContext) => Promise<Response>): Promise<Response> {
  const token = bearer(request);
  if (!token) return unauthorized();
  try {
    const actor = await mobileActor(token);
    if (!actor) return unauthorized();
    const { id, email, name } = actor.user;
    return await requestActor.run({ id, email, name }, () => handler(actor));
  } catch (error) {
    console.error("[movil] Error en la solicitud", error instanceof Error ? error.message : error);
    return movilJson({ error: "No se pudo completar la solicitud. Inténtalo de nuevo." }, 503);
  }
}

export async function readJson(request: Request, limit = 16_384): Promise<unknown> {
  const text = await request.text();
  if (text.length > limit) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
