import { NextResponse } from "next/server";
import { latestAndroidRelease } from "@/lib/movil/release";

export async function GET() {
  try {
    return NextResponse.json({ release: await latestAndroidRelease() });
  } catch (error) {
    console.error("[movil] No se pudo consultar la versión", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "No se pudo consultar la versión." }, { status: 503 });
  }
}
