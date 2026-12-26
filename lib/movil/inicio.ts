import { getAdminOperationsOverview } from "@/lib/dashboard/admin-operations";
import { getDashboardHeaderSummary } from "@/lib/dashboard/header-summary";
import { getUserOperationsOverview } from "@/lib/dashboard/user-operations";
import type { ChartBar, Home, PendingItem, PendingKind } from "./contract";
import { listPending } from "./pendientes";
import type { MobileUser } from "./session";

const MONEY_BARS: { key: PendingKind; label: string; color: string }[] = [
  { key: "reparacion", label: "Reparaciones", color: "#e11d48" },
  { key: "desbloqueo", label: "Desbloqueos", color: "#d97706" },
  { key: "qc", label: "Lotes QC", color: "#4f46e5" },
  { key: "retiro", label: "Retiros", color: "#059669" },
];

/** La gráfica y el widget salen de los mismos pendientes que se pueden aprobar. */
export function moneyChart(items: PendingItem[]): NonNullable<Home["chart"]> {
  const bars: ChartBar[] = MONEY_BARS.map((bar) => ({
    ...bar,
    value: items.filter((item) => item.kind === bar.key).reduce((sum, item) => sum + (item.amount ?? 0), 0),
  }));
  return {
    title: "Pagos por autorizar",
    unit: "DOP",
    total: bars.reduce((sum, bar) => sum + bar.value, 0),
    count: items.filter((item) => MONEY_BARS.some((bar) => bar.key === item.kind)).length,
    bars,
  };
}

const kpi = (key: string, label: string, value: number | string) => ({ key, label, value: String(value) });
const pesos = (value: number) => `RD$ ${value.toLocaleString("es-DO")}`;

export async function readHome(user: MobileUser): Promise<Home> {
  const name = { greetingName: user.name?.split(" ")[0] || "usuario", fetchedAt: new Date().toISOString() };
  const isAdmin = user.roleCode === "ADMIN";
  const header = getDashboardHeaderSummary(user.id, isAdmin);

  if (isAdmin) {
    const [{ walletBalance }, overview, pending] = await Promise.all([
      header,
      getAdminOperationsOverview(user.id),
      listPending(user),
    ]);
    const base = { ...name, walletBalance };
    return {
      ...base,
      isAdmin: true,
      chart: moneyChart(pending.items),
      kpis: overview
        ? [
            kpi("garantias", "Casos activos garantías", overview.warrantyCounts.totalActive ?? 0),
            kpi("reparacion", "Reparaciones por aprobar", pending.items.filter((item) => item.kind === "reparacion").length),
            kpi("desbloqueo", "Desbloqueos", pending.items.filter((item) => item.kind === "desbloqueo").length),
            kpi("almacen", "Solicitudes almacén", overview.pendingWarehouseRequestCount),
            kpi("acceso", "Solicitudes de acceso", overview.pendingAccessRequestCount),
            kpi("centro-trabajo", "Tareas activas", overview.workCenter.totalActive),
          ]
        : [],
    };
  }

  const [{ walletBalance }, overview] = await Promise.all([
    header,
    getUserOperationsOverview(user.id, user.allowedModules, user.roleCode),
  ]);
  const kpis: Home["kpis"] = [];
  if (overview.wallet) kpis.push(kpi("wallet", "Saldo en wallet", pesos(overview.wallet.balance)));
  if (overview.workCenter) kpis.push(kpi("centro-trabajo", "Mis tareas pendientes", overview.workCenter.totalPending));
  if (overview.warranties) kpis.push(kpi("garantias", "Casos activos garantías", overview.warranties.totalActive));
  if (overview.qc) kpis.push(kpi("qc", "Equipos QC por revisar", overview.qc.assignedPendingCount));
  if (overview.repairs) kpis.push(kpi("reparaciones", "Reparaciones por cobrar", pesos(overview.repairs.totalPendingAmount)));
  if (overview.unlocks) kpis.push(kpi("desbloqueos", "Desbloqueos pendientes", overview.unlocks.pendingCount));
  if (overview.warehouse) kpis.push(kpi("almacen", "Solicitudes pendientes", overview.warehouse.pendingRequestsCount));
  if (overview.sales) kpis.push(kpi("facturas", "Facturas de hoy", overview.sales.invoicesCountToday));
  return { ...name, walletBalance, isAdmin: false, chart: null, kpis };
}
