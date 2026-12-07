import "server-only";

import sharp from "sharp";

const MAX_ANIMATED_IMAGE_BYTES = 1_500_000;

const ALLOWED_FORMATS = new Set(["png", "jpeg", "webp", "gif"]);

function parseDataUrl(value: string) {
  const match = value.match(/^data:image\/(?:png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/i);
  if (!match) return null;
  return Buffer.from(match[1], "base64");
}

/**
 * Valida el contenido real de la foto de perfil (no el tipo que declara el
 * navegador). Las imágenes estáticas se re-codifican a WebP, lo que elimina
 * cualquier carga oculta; GIF/WebP animados conservan la animación y se
 * comprimen si superan el límite.
 */
export async function fitAnimatedProfileImage(value: string): Promise<string> {
  const buffer = parseDataUrl(value);
  if (!buffer || buffer.byteLength === 0) throw new Error("Usa una foto PNG, JPEG, WebP o GIF.");

  let format: string | undefined;
  let frameCountProbe = 1;
  try {
    const probe = await sharp(buffer, { animated: true, limitInputPixels: 40_000_000, failOn: "error" }).metadata();
    format = probe.format;
    frameCountProbe = probe.pages ?? 1;
  } catch {
    throw new Error("La foto no es una imagen válida.");
  }
  if (!format || !ALLOWED_FORMATS.has(format)) throw new Error("Usa una foto PNG, JPEG, WebP o GIF.");

  if (frameCountProbe <= 1) {
    const output = await sharp(buffer, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
    return `data:image/webp;base64,${output.toString("base64")}`;
  }

  const parsed = { mimeType: `image/${format}`, buffer };
  if (parsed.buffer.byteLength <= MAX_ANIMATED_IMAGE_BYTES) {
    return `data:${parsed.mimeType};base64,${buffer.toString("base64")}`;
  }

  const source = sharp(parsed.buffer, { animated: true, failOn: "error" });
  const metadata = await source.metadata();
  const originalWidth = metadata.width ?? 512;
  const originalHeight = metadata.height ?? 512;
  const frameCount = metadata.pages ?? 1;
  const loop = metadata.loop ?? 0;
  const delay = metadata.delay;

  for (const scale of [0.9, 0.75, 0.6, 0.5, 0.4, 0.3]) {
    const width = Math.max(96, Math.round(originalWidth * scale));
    const height = Math.max(96, Math.round(originalHeight * scale));

    for (const quality of [72, 60, 48, 38]) {
      const pipeline = sharp(parsed.buffer, { animated: frameCount > 1, failOn: "error" }).resize(width, height, {
        fit: "inside",
        withoutEnlargement: true,
      });

      const output = parsed.mimeType === "image/gif"
        ? await pipeline.gif({ effort: 10, colours: Math.max(32, Math.round(quality * 2.5)) }).toBuffer()
        : await pipeline.webp({ quality, effort: 6, loop, delay }).toBuffer();

      if (output.byteLength <= MAX_ANIMATED_IMAGE_BYTES) {
        return `data:${parsed.mimeType};base64,${output.toString("base64")}`;
      }
    }
  }

  throw new Error("No se pudo comprimir el GIF o WebP por debajo de 1.5 MB.");
}
