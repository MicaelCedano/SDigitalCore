import assert from "node:assert/strict";
import { decodeStoredAvatar } from "@/lib/auth/avatar-image";
import { profileSchema } from "@/lib/validation/profile";

const b64 = (text: string) => Buffer.from(text).toString("base64");
const base = { name: "Prueba", email: "prueba@example.com", username: "prueba" };
const svg = `data:image/svg+xml;base64,${b64('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>')}`;
const png = `data:image/png;base64,${b64("PNGDATA")}`;

// El perfil rechaza SVG, HTML y URLs externas como foto.
assert.equal(profileSchema.safeParse({ ...base, avatarUrl: svg }).success, false);
assert.equal(profileSchema.safeParse({ ...base, avatarUrl: `data:text/html;base64,${b64("<b>x</b>")}` }).success, false);
assert.equal(profileSchema.safeParse({ ...base, avatarUrl: "https://example.com/a.png" }).success, false);
assert.equal(profileSchema.safeParse({ ...base, avatarUrl: png }).success, true);
assert.equal(profileSchema.safeParse({ ...base, avatarUrl: "" }).success, true);
assert.equal(profileSchema.safeParse(base).success, true);

// Aunque un SVG ya estuviera guardado, la ruta del avatar no lo sirve.
assert.equal(decodeStoredAvatar(svg), null);
assert.equal(decodeStoredAvatar(png)?.kind, "bytes");

console.log("Fotos de perfil: SVG y tipos activos rechazados al guardar y al servir.");
