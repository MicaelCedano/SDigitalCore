export type RepairClientModelCount = { modelo: string; cantidad: number };

export type RepairClientRow = {
  cliente: string;
  pagados: number;
  noPagados: number;
  monto: number;
  modelos: RepairClientModelCount[];
};

type SummaryItem = {
  cliente?: string | null;
  marca?: string | null;
  modelo?: string | null;
  resultado: string;
};

const NO_CLIENT = "Sin cliente";

function normalize(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function clientKey(value: string) {
  return normalize(value).toLocaleLowerCase("es");
}

function clientLabel(value?: string | null) {
  return normalize(value ?? "") || NO_CLIENT;
}

function modelLabel(item: SummaryItem) {
  return normalize(item.modelo || item.marca || "") || "Sin modelo";
}

function addModel(models: RepairClientModelCount[], modelo: string, cantidad: number) {
  const key = clientKey(modelo);
  const found = models.find((m) => clientKey(m.modelo) === key);
  if (found) found.cantidad += cantidad;
  else models.push({ modelo, cantidad });
}

function sortClientRows(rows: RepairClientRow[]) {
  for (const row of rows) row.modelos.sort((a, b) => b.cantidad - a.cantidad || a.modelo.localeCompare(b.modelo, "es"));
  return rows.sort((a, b) => b.pagados - a.pagados || a.cliente.localeCompare(b.cliente, "es"));
}

/** Agrupa los equipos de un trabajo por cliente. Solo los REPARADOS generan monto. */
export function summarizeItemsByClient(items: SummaryItem[], montoPorEquipo: number): RepairClientRow[] {
  const rows = new Map<string, RepairClientRow>();
  for (const item of items) {
    const label = clientLabel(item.cliente);
    const key = clientKey(label);
    const row = rows.get(key) ?? { cliente: label, pagados: 0, noPagados: 0, monto: 0, modelos: [] };
    if (item.resultado === "UNREPAIRED") {
      row.noPagados += 1;
    } else {
      row.pagados += 1;
      row.monto += montoPorEquipo;
      addModel(row.modelos, modelLabel(item), 1);
    }
    rows.set(key, row);
  }
  return sortClientRows([...rows.values()]);
}

/** Une filas de clientes de varios trabajos o lotes sumando por cliente. */
export function mergeClientRows(...groups: RepairClientRow[][]): RepairClientRow[] {
  const rows = new Map<string, RepairClientRow>();
  for (const group of groups) {
    for (const incoming of group) {
      const key = clientKey(incoming.cliente);
      const row = rows.get(key) ?? { cliente: incoming.cliente, pagados: 0, noPagados: 0, monto: 0, modelos: [] };
      row.pagados += incoming.pagados;
      row.noPagados += incoming.noPagados;
      row.monto += incoming.monto;
      for (const m of incoming.modelos) addModel(row.modelos, m.modelo, m.cantidad);
      rows.set(key, row);
    }
  }
  return sortClientRows([...rows.values()]);
}
