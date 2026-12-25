import assert from "node:assert/strict";
import { MONEY_KINDS } from "@/lib/movil/contract";
import { pickAndroidRelease } from "@/lib/movil/release";

process.env.AUTH_SECRET = "secreto-de-prueba";

async function main() {
  const tokens = await import("@/lib/movil/tokens");

  // El access token solo vale firmado, completo y sin vencer.
  const access = tokens.signAccessToken("sesion", "usuario");
  assert.deepEqual(tokens.verifyAccessToken(access)?.sid, "sesion");
  assert.equal(tokens.verifyAccessToken(access.slice(0, -2)), null);
  assert.equal(tokens.verifyAccessToken("x.y.z"), null);
  const now = Date.now;
  Date.now = () => now() + (tokens.ACCESS_TTL_SECONDS + 5) * 1000;
  assert.equal(tokens.verifyAccessToken(access), null);
  Date.now = now;

  // Lo guardado no es el token, y cambiar la clave invalida la renovación.
  const stored = tokens.storedRefreshToken("refresco", "hash-a");
  assert.ok(!stored.includes("refresco"));
  assert.notEqual(stored, tokens.storedRefreshToken("refresco", "hash-b"));
  assert.notEqual(tokens.storedWidgetToken("refresco"), stored);

  // Todo lo que mueve dinero pide huella en la app.
  assert.deepEqual([...MONEY_KINDS].sort(), ["desbloqueo", "qc", "reparacion", "retiro"]);

  const release = (tag: string, extra = {}) => ({
    tag_name: tag, name: tag, body: null, draft: false, prerelease: false,
    assets: [{ name: "app.apk", browser_download_url: `https://example.test/${tag}.apk`, digest: "sha256:abc" }],
    ...extra,
  });
  const found = pickAndroidRelease([release("v0.1.1"), release("android-v101"), release("android-v110"), release("android-v200", { draft: true })]);
  assert.equal(found?.versionCode, 110);
  assert.equal(found?.sha256, "abc");
  assert.equal(pickAndroidRelease([release("v1")]), null);

  console.log("movil: ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
