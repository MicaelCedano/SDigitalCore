import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(new URL("../modules/qc/lib/batch-model-summary.ts", import.meta.url), "utf8");
const exports = {};
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText, { exports, Intl, Map });
const { sortDevicesByModel, summarizeByModel, modelLabel } = exports;

const ok = [{ status: "COMPLETED", result: "FUNCTIONAL" }];
const bad = [{ status: "COMPLETED", result: "NON_FUNCTIONAL" }];
const devices = [
  { id: "a", model: "iPhone 14", storageGb: 128, inspections: ok },
  { id: "b", model: "iPhone 12", storageGb: 64, inspections: bad },
  { id: "c", model: "iPhone 15 Pro", storageGb: 256, inspections: [] },
  { id: "d", model: "iPhone 12", storageGb: 64, inspections: ok },
  { id: "e", model: "iphone 14 ", storageGb: 128, inspections: [{ status: "IN_PROGRESS", result: null }] },
  { id: "f", model: "iPhone 12", storageGb: 128, inspections: ok },
  { id: "g", model: null, storageGb: null },
];

assert.deepEqual([...sortDevicesByModel(devices).map((d) => d.id)], ["d", "b", "f", "a", "e", "c", "g"]);
assert.equal(devices[0].id, "a", "no muta el arreglo original");
assert.equal(modelLabel({ model: "  " }), "Sin modelo");

const summary = JSON.parse(JSON.stringify(summarizeByModel(devices)));
assert.deepEqual(summary.map((s) => [s.model, s.total, s.functional, s.nonFunctional, s.pending]), [
  ["iPhone 12", 3, 2, 1, 0],
  ["iPhone 14", 2, 1, 0, 1],
  ["iPhone 15 Pro", 1, 0, 0, 1],
  ["Sin modelo", 1, 0, 0, 1],
]);
console.log("QC lote: equipos ordenados por modelo y resumen por modelo con funcionales/defectuosos/pendientes.");
