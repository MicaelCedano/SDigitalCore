import { z } from "zod";

const AVATAR_DATA_URL = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i;

export const profileSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(120),
  email: z.string().trim().email("El correo no es válido").max(180),
  username: z.string().trim().min(3, "El usuario debe tener al menos 3 caracteres").max(60),
  phone: z.string().trim().max(30).optional().default(""),
  // Omitir el campo conserva la foto actual. "" la quita. Un data URL la reemplaza.
  // El servidor comprime GIF/WebP animados antes de persistirlos.
  // Solo imágenes PNG, JPEG, WebP o GIF en Data URL; el servidor verifica el contenido real.
  avatarUrl: z
    .string()
    .max(12_000_000, "La foto es demasiado grande. Selecciona otra foto.")
    .refine((value) => value === "" || AVATAR_DATA_URL.test(value), "Usa una foto PNG, JPEG, WebP o GIF.")
    .optional(),
});

export type ProfileInput = z.infer<typeof profileSchema>;
