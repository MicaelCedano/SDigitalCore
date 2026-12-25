import assert from "node:assert/strict";
import { mergeClientRows, summarizeItemsByClient } from "@/modules/reparaciones/lib/client-summary";

const items = [
  { cliente: "Doble Play", modelo: "iPhone 11", resultado: "REPAIRED" },
  { cliente: " doble  play ", modelo: "iPhone 11", resultado: "REPAIRED" },
  { cliente: "Doble Play", modelo: "A12", resultado: "UNREPAIRED" },
  { cliente: "Yacelltech", marca: "Samsung", resultado: "REPAIRED" },
  { cliente: "", modelo: "Y9", resultado: "REPAIRED" },
];

const rows = summarizeItemsByClient(items, 50);
const doble = rows.find((r) => r.cliente === "Doble Play");
assert.equal(doble?.pagados, 2);
assert.equal(doble?.noPagados, 1);
assert.equal(doble?.monto, 100);
assert.deepEqual(doble?.modelos, [{ modelo: "iPhone 11", cantidad: 2 }]);
assert.equal(rows.find((r) => r.cliente === "Sin cliente")?.pagados, 1);

const merged = mergeClientRows(rows, summarizeItemsByClient(items.slice(0, 2), 60));
const dobleMerged = merged.find((r) => r.cliente === "Doble Play");
assert.equal(dobleMerged?.pagados, 4);
assert.equal(dobleMerged?.monto, 220);

console.log("repair-client-summary tests passed");
