import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Ruta de salud pública. Un ping programado (pg_cron en Supabase, cada 5
 * minutos en horario laboral) la llama para que la función de Vercel y el
 * pool de conexiones sigan activos y la primera visita no pague el arranque
 * en frío. No lee ni devuelve datos del negocio.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
