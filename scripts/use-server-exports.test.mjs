import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Toda función exportada desde un archivo "use server" se puede invocar desde el
// navegador como Server Action. Las funciones que reciben el actor o una
// transacción como parámetro confían en que quien llama ya validó la sesión, así
// que deben vivir en archivos de servidor sin esa directiva.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const roots = ["app", "lib", "modules"];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const offenders = [];
for (const base of roots) {
  for (const file of walk(path.join(root, base))) {
    const source = fs.readFileSync(file, "utf8");
    if (!/^\s*["']use server["'];?/.test(source)) continue;
    const exported = source.matchAll(/export\s+async\s+function\s+(\w+)\s*\(([^)]*)/g);
    for (const [, name, params] of exported) {
      const trusted = /ForActor$/.test(name) || /^\s*tx\s*:/.test(params) || /^\s*(actor|actorId)\s*:/.test(params);
      if (trusted) offenders.push(`${path.relative(root, file)}: ${name}`);
    }
  }
}

assert.deepEqual(offenders, [], `Funciones internas expuestas como Server Actions:\n${offenders.join("\n")}`);
console.log("Server Actions: ninguna función que recibe el actor está exportada desde un archivo \"use server\".");
