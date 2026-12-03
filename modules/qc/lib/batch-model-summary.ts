/**
 * Resumen y orden de los equipos de un lote QC por modelo.
 * Sin dependencias para poder probarlo en scripts/*.test.mjs.
 */

export type BatchDeviceLike = {
  model?: string | null;
  storageGb?: number | null;
  inspections?: Array<{ status?: string | null; result?: string | null }> | null;
};

export type QcOutcome = "FUNCTIONAL" | "NON_FUNCTIONAL" | "PENDING";

export type ModelSummary = {
  model: string;
  total: number;
  functional: number;
  nonFunctional: number;
  pending: number;
};

const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

export function modelLabel(device: BatchDeviceLike) {
  const clean = device.model?.replace(/\s+/g, " ").trim();
  return clean || "Sin modelo";
}

export function qcOutcome(device: BatchDeviceLike): QcOutcome {
  const last = device.inspections?.[0];
  if (!last || last.status !== "COMPLETED") return "PENDING";
  return last.result === "FUNCTIONAL" ? "FUNCTIONAL" : "NON_FUNCTIONAL";
}

export function compareModels(a: string, b: string) {
  return collator.compare(a, b);
}

/** Ordena por modelo (iPhone 12 antes que iPhone 14) y luego por capacidad; conserva el orden original en empates. */
export function sortDevicesByModel<T extends BatchDeviceLike>(devices: readonly T[]): T[] {
  return devices
    .map((device, index) => ({ device, index }))
    .sort((a, b) =>
      compareModels(modelLabel(a.device), modelLabel(b.device)) ||
      (a.device.storageGb ?? 0) - (b.device.storageGb ?? 0) ||
      a.index - b.index,
    )
    .map(({ device }) => device);
}

/** Cuenta equipos por modelo, separando funcionales, defectuosos y pendientes. */
export function summarizeByModel(devices: readonly BatchDeviceLike[]): ModelSummary[] {
  const byModel = new Map<string, ModelSummary>();
  for (const device of devices) {
    const label = modelLabel(device);
    const key = label.toLocaleLowerCase("es");
    let entry = byModel.get(key);
    if (!entry) {
      entry = { model: label, total: 0, functional: 0, nonFunctional: 0, pending: 0 };
      byModel.set(key, entry);
    }
    entry.total += 1;
    const outcome = qcOutcome(device);
    if (outcome === "FUNCTIONAL") entry.functional += 1;
    else if (outcome === "NON_FUNCTIONAL") entry.nonFunctional += 1;
    else entry.pending += 1;
  }
  return [...byModel.values()].sort((a, b) => compareModels(a.model, b.model));
}
