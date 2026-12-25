import { NextResponse } from "next/server";
import { latestAndroidRelease } from "@/lib/movil/release";

/** Link fijo (y destino del QR) al último APK publicado. */
export async function GET() {
  try {
    const release = await latestAndroidRelease();
    if (release) return NextResponse.redirect(release.url, 302);
    return NextResponse.json({ error: "Todavía no hay una versión publicada." }, { status: 404 });
  } catch (error) {
    console.error("[movil] No se pudo consultar la versión", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "No se pudo preparar la descarga. Inténtalo en unos minutos." }, { status: 503 });
  }
}
