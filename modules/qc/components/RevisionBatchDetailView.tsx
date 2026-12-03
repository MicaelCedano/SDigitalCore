"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  updateRevisionBatchStatusAction,
  getRevisionBatchDetailAction,
  deleteRevisionBatchAction,
} from "../actions/revision-batch";
import { ReviewDeviceModal } from "./ReviewDeviceModal";
import { AssignDeviceModal } from "./AssignDeviceModal";
import { FisicoVerifierModal } from "./FisicoVerifierModal";
import { NoFuncionalesModal } from "./NoFuncionalesModal";
import { AddDevicesModal } from "./AddDevicesModal";
import { PurchaseDeviceEditModal } from "./PurchaseDeviceEditModal";
import { qcPdfScopes, type QcPdfScope } from "../lib/revision-batch-report";
import { modelLabel, sortDevicesByModel, summarizeByModel } from "../lib/batch-model-summary";
import {
  ArrowLeft,
  Package,
  Calendar,
  Layers,
  CheckCircle2,
  XCircle,
  Clock,
  ScanSearch,
  Search,
  Check,
  AlertTriangle,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  Printer,
  ClipboardCheck,
  UserCheck,
  Fingerprint,
  Trash2,
  Loader2,
  Plus,
  Pencil,
} from "lucide-react";

interface RevisionBatchDetailViewProps {
  batch: any;
  isAdmin?: boolean;
}

type ReportAction = "excel" | "pdf" | "print";

export function RevisionBatchDetailView({ batch: initialBatch, isAdmin = false }: RevisionBatchDetailViewProps) {
  const [batch, setBatch] = useState(initialBatch);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [reviewDevice, setReviewDevice] = useState<any>(null);
  const [assignDevice, setAssignDevice] = useState<any>(null);
  const [showVerifier, setShowVerifier] = useState(false);
  const [showNoFuncionales, setShowNoFuncionales] = useState(false);
  const [showAddDevices, setShowAddDevices] = useState(false);
  const [editDevice, setEditDevice] = useState<any>(null);
  const [pdfScope, setPdfScope] = useState<QcPdfScope>("all");
  const [reportAction, setReportAction] = useState<ReportAction | null>(null);
  const [reportError, setReportError] = useState("");
  const [sortMode, setSortMode] = useState<"model" | "entry">("model");
  const [modelFilter, setModelFilter] = useState<string | null>(null);
  const router = useRouter();
  const reportCounts = {
    all: batch.devices?.length ?? 0,
    FUNCTIONAL: batch.functionalCount ?? 0,
    NON_FUNCTIONAL: batch.nonFunctionalCount ?? 0,
  };
  const canExportPdf = reportCounts[pdfScope] > 0 && reportAction === null;

  const refreshBatch = async () => {
    const res = await getRevisionBatchDetailAction(batch.id);
    if (res.success && res.data) setBatch(res.data);
  };

  const handleStatusChange = async (newStatus: "PENDING_REVIEW" | "IN_REVIEW" | "COMPLETED" | "CANCELLED") => {
    if (!confirm(`¿Desea cambiar el estado del Lote ${batch.batchNumber} a "${newStatus}"?`)) return;

    setLoadingStatus(true);
    const res = await updateRevisionBatchStatusAction({ id: batch.id, status: newStatus });
    setLoadingStatus(false);

    if (res.success && "data" in res && res.data) {
      const { status, completedAt } = res.data;
      setBatch((prev: any) => ({ ...prev, status, completedAt }));
    } else {
      alert(res.error || "No se pudo actualizar el estado del lote.");
    }
  };

  const handleDelete = async () => {
    if (!confirm(`¿Eliminar la compra ${batch.batchNumber} por completo? Esta acción no se puede deshacer.`)) return;
    setDeleting(true);
    const res = await deleteRevisionBatchAction({ id: batch.id });
    setDeleting(false);
    if (res.success) {
      alert(res.message ?? "Compra eliminada.");
      router.push("/qc/lotes");
      router.refresh();
    } else {
      alert(res.error || "No se pudo eliminar la compra.");
    }
  };

  const handleReport = async (action: ReportAction) => {
    setReportError("");
    // La pestaña debe abrirse durante el clic para que el navegador permita mostrar el PDF.
    const preview = action === "print" ? window.open("", "_blank") : null;
    if (action === "print" && !preview) {
      setReportError("El navegador bloqueó la vista previa. Puedes descargar el PDF y abrirlo para imprimir.");
      return;
    }
    if (preview) preview.opener = null;

    const report = {
      batchNumber: batch.batchNumber,
      supplierName: batch.supplierName,
      branch: batch.branch,
      receivedAt: batch.receivedAt || batch.createdAt,
      status: batch.status,
      devices: batch.devices || [],
    };
    setReportAction(action);
    try {
      if (action === "excel") {
        const { exportRevisionBatchToExcel } = await import("../lib/excel-export");
        await exportRevisionBatchToExcel(report);
        return;
      }

      const { createRevisionBatchPdf } = await import("../lib/pdf-export");
      const pdf = createRevisionBatchPdf(report, pdfScope);
      if (preview) {
        if (preview.closed) return;
        const url = URL.createObjectURL(pdf.output("blob"));
        window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
        preview.location.replace(url);
      } else {
        await pdf.save(`Compra_QC_${report.batchNumber}${qcPdfScopes[pdfScope].suffix}.pdf`, { returnPromise: true });
      }
    } catch (error) {
      preview?.close();
      console.error("Error al exportar el lote QC:", error);
      setReportError(action === "excel"
        ? "No se pudo exportar el Excel. Intenta de nuevo."
        : "No se pudo preparar el PDF. Intenta de nuevo.");
    } finally {
      setReportAction(null);
    }
  };

  // Resumen por modelo (sobre todo el lote, sin filtros)
  const modelSummary = useMemo(() => summarizeByModel(batch.devices || []), [batch.devices]);
  const activeModelFilter = modelFilter && modelSummary.some((m) => m.model === modelFilter) ? modelFilter : null;

  // Filtrar y ordenar equipos del lote
  const filteredDevices = (batch.devices || []).filter((dev: any) => {
    if (activeModelFilter && modelLabel(dev).toLocaleLowerCase("es") !== activeModelFilter.toLocaleLowerCase("es")) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (dev.imei && dev.imei.toLowerCase().includes(q)) ||
      (dev.serialNumber && dev.serialNumber.toLowerCase().includes(q)) ||
      (dev.model && dev.model.toLowerCase().includes(q)) ||
      (dev.brand && dev.brand.toLowerCase().includes(q)) ||
      (dev.color && dev.color.toLowerCase().includes(q))
    );
  });
  const devices = sortMode === "model" ? sortDevicesByModel(filteredDevices) : filteredDevices;
  const groupByModel = sortMode === "model";
  const visibleCountByModel = new Map<string, number>();
  if (groupByModel) {
    for (const dev of devices) {
      const key = modelLabel(dev).toLocaleLowerCase("es");
      visibleCountByModel.set(key, (visibleCountByModel.get(key) ?? 0) + 1);
    }
  }

  const formattedDate = new Date(batch.receivedAt || batch.createdAt).toLocaleDateString("es-DO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const reviewedPercent =
    batch.totalDevices > 0
      ? Math.round(((batch.reviewedDevices || 0) / batch.totalDevices) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Botón Volver */}
      <div>
        <Link
          href="/qc/lotes"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#5750f1] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Volver a Lotes de Revisión
        </Link>
      </div>

      {/* Header del Lote */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3.5 bg-[#5750f1]/10 text-[#5750f1] rounded-2xl border border-[#5750f1]/20 shrink-0">
            <Package className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight font-mono">
                {batch.batchNumber}
              </h1>
              <span
                className={`px-3 py-1 text-xs font-bold rounded-full border ${
                  batch.status === "COMPLETED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : batch.status === "SUBMITTED"
                    ? "bg-violet-50 text-violet-700 border-violet-200"
                    : batch.status === "IN_REVIEW"
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : batch.status === "PENDING_REVIEW"
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-red-50 text-red-700 border-red-200"
                }`}
              >
                {batch.status === "COMPLETED"
                  ? "COMPLETADO"
                  : batch.status === "SUBMITTED"
                  ? "ENVIADO A APROBACIÓN"
                  : batch.status === "IN_REVIEW"
                  ? "EN REVISIÓN"
                  : batch.status === "PENDING_REVIEW"
                  ? "PENDIENTE QC"
                  : "CANCELADO"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
              <span className="font-semibold text-slate-700">Proveedor: {batch.supplierName}</span>
              <span>•</span>
              <span>Sucursal: {batch.branch}</span>
              <span>•</span>
              <span>Fecha: {formattedDate}</span>
              <span>•</span>
              <span>Registrado por: {batch.receivedBy}</span>
            </p>
            {batch.notes && (
              <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-xl mt-2 border border-slate-200">
                <span className="font-bold">Notas:</span> {batch.notes}
              </p>
            )}
          </div>
        </div>

        {/* Acciones administrativas y herramientas de control físico del lote. */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
          {isAdmin ? (
            <>
              <button
                onClick={() => setShowVerifier(true)}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2"
              >
                <Fingerprint className="w-4 h-4" /> Verificador Físico
              </button>
              <button
                onClick={() => setShowNoFuncionales(true)}
                className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs rounded-xl border border-rose-100 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4" /> No Funcionales
                {batch.nonFunctionalCount > 0 ? (
                  <span className="rounded-full bg-rose-600 text-white text-[10px] font-black px-1.5 min-w-[18px] text-center">{batch.nonFunctionalCount}</span>
                ) : null}
              </button>
              <button
                onClick={() => setShowAddDevices(true)}
                className="px-4 py-2.5 bg-[#5750f1] hover:bg-[#463ec5] text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-[#5750f1]/20 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Agregar Equipos
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting || batch.status === "COMPLETED"}
                title={batch.status === "COMPLETED" ? "No se puede eliminar un lote completado" : "Eliminar la compra por completo"}
                className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-xl border border-red-100 flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} Eliminar Compra
              </button>
            </>
          ) : (
            <>
              {batch.status === "PENDING_REVIEW" && (
                <button
                  onClick={() => handleStatusChange("IN_REVIEW")}
                  disabled={loadingStatus}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-blue-600/20 flex items-center gap-2"
                >
                  <Clock className="w-4 h-4" /> Iniciar Revisión
                </button>
              )}

              {batch.status !== "CANCELLED" && batch.status !== "SUBMITTED" && batch.status !== "COMPLETED" && (
                <button
                  onClick={() => handleStatusChange("CANCELLED")}
                  disabled={loadingStatus}
                  className="px-3 py-2.5 bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-600 font-bold text-xs rounded-xl transition-colors"
                >
                  Anular Lote
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tarjetas de Resumen & Avance QC */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <span className="text-xs text-slate-500 font-medium block">Total Equipos</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-bold text-slate-800">{batch.totalDevices}</span>
            <span className="text-xs font-bold text-slate-400">100%</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <span className="text-xs text-slate-500 font-medium block">Equipos Revisados</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-bold text-[#5750f1]">
              {batch.reviewedDevices || 0} / {batch.totalDevices}
            </span>
            <span className="text-xs font-bold text-[#5750f1]">{reviewedPercent}%</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
            <div
              className="bg-[#5750f1] h-full transition-all duration-300"
              style={{ width: `${reviewedPercent}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <span className="text-xs text-slate-500 font-medium block">Funcionales (Aprobados)</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-bold text-emerald-600">{batch.functionalCount || 0}</span>
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <span className="text-xs text-slate-500 font-medium block">Defectuosos (Fallas)</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-bold text-red-600">{batch.nonFunctionalCount || 0}</span>
            <XCircle className="w-5 h-5 text-red-500" />
          </div>
        </div>
      </div>

      {/* Resumen por Modelo */}
      {modelSummary.length > 0 ? (
        <section aria-labelledby="model-summary-title" className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 id="model-summary-title" className="text-xs font-bold text-slate-700 inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#5750f1]" /> Resumen por modelo
            </h2>
            {activeModelFilter ? (
              <button
                type="button"
                onClick={() => setModelFilter(null)}
                className="text-[11px] font-semibold text-[#5750f1] hover:underline"
              >
                Ver todos los modelos
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">Toca un modelo para ver solo esos equipos</span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {modelSummary.map((m) => {
              const selected = activeModelFilter === m.model;
              return (
                <button
                  key={m.model}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setModelFilter(selected ? null : m.model)}
                  className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${
                    selected
                      ? "border-[#5750f1] bg-indigo-50"
                      : "border-slate-200 bg-slate-50 hover:border-[#5750f1]/50"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 truncate">{m.model}</span>
                    <span className="text-lg font-bold text-slate-800">{m.total}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-semibold">
                    <span className="text-emerald-700">{m.functional} funcionales</span>
                    <span className="text-red-700">{m.nonFunctional} defectuosos</span>
                    {m.pending > 0 ? <span className="text-amber-700">{m.pending} pendientes</span> : null}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Barra de Búsqueda de Equipos dentro del Lote */}
      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar dentro del lote por IMEI, Serie o Modelo..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#5750f1]"
          />
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white pl-3 text-xs font-semibold text-slate-700">
          <span className="text-slate-500">Ordenar</span>
          <select
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as "model" | "entry")}
            className="min-h-9 rounded-xl bg-white py-2 pr-2 text-xs font-semibold text-slate-700"
          >
            <option value="model">Por modelo</option>
            <option value="entry">Orden de ingreso</option>
          </select>
        </label>

        <div className="text-xs text-slate-500 font-medium">
          Mostrando <span className="font-bold text-slate-800">{devices.length}</span> de {batch.totalDevices} equipos
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-busy={reportAction !== null}>
          <button
            type="button"
            onClick={() => void handleReport("excel")}
            disabled={!reportCounts.all || reportAction !== null}
            className="px-3 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet className="w-4 h-4" /> {reportAction === "excel" ? "Preparando Excel…" : "Exportar Excel"}
          </button>
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white pl-3 text-xs font-semibold text-slate-700">
            <span className="sr-only">Contenido del PDF</span>
            <span aria-hidden="true" className="text-slate-500">PDF</span>
            <select
              value={pdfScope}
              onChange={(event) => {
                setPdfScope(event.target.value as QcPdfScope);
                setReportError("");
              }}
              disabled={!reportCounts.all || reportAction !== null}
              className="min-h-9 rounded-xl bg-white py-2 pr-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
            >
              <option value="all">{qcPdfScopes.all.label}</option>
              <option value="FUNCTIONAL" disabled={!reportCounts.FUNCTIONAL}>
                {qcPdfScopes.FUNCTIONAL.label} ({reportCounts.FUNCTIONAL})
              </option>
              <option value="NON_FUNCTIONAL" disabled={!reportCounts.NON_FUNCTIONAL}>
                {qcPdfScopes.NON_FUNCTIONAL.label} ({reportCounts.NON_FUNCTIONAL})
              </option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => void handleReport("pdf")}
            disabled={!canExportPdf}
            className="px-3 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4" /> {reportAction === "pdf" ? "Preparando PDF…" : "Descargar PDF"}
          </button>
          <button
            type="button"
            onClick={() => void handleReport("print")}
            disabled={!canExportPdf}
            title="Abre el PDF en otra pestaña para imprimirlo"
            className="px-3 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Printer className="w-4 h-4" /> {reportAction === "print" ? "Abriendo PDF…" : "Ver e imprimir PDF"}
          </button>
        </div>
        {reportError ? <p role="alert" className="w-full text-xs font-medium text-red-700">{reportError}</p> : null}
      </div>

      {/* Tabla de Equipos del Lote */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        {devices.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <p className="text-xs font-semibold">No hay equipos que coincidan con la búsqueda.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-600 font-bold text-[11px] uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">IMEI / Serie</th>
                  <th className="px-4 py-3.5">Marca</th>
                  <th className="px-4 py-3.5">Modelo</th>
                  <th className="px-4 py-3.5">Color / Capacidad</th>
                  <th className="px-4 py-3.5 text-center">Estado Operativo</th>
                  <th className="px-4 py-3.5 text-center">Resultado QC</th>
                  <th className="px-4 py-3.5 text-center">Grado / Batería</th>
                  <th className="px-4 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {devices.map((dev: any, index: number) => {
                  const lastInspection = dev.inspections?.[0];
                  const hasQC = lastInspection && lastInspection.status === "COMPLETED";
                  const label = modelLabel(dev);
                  const startsGroup = groupByModel && (index === 0 || modelLabel(devices[index - 1]).toLocaleLowerCase("es") !== label.toLocaleLowerCase("es"));

                  return (
                    <Fragment key={dev.id}>
                    {startsGroup ? (
                      <tr className="bg-slate-50/80">
                        <th colSpan={8} scope="colgroup" className="px-4 py-2 text-left text-[11px] font-bold text-slate-600">
                          {label} · {visibleCountByModel.get(label.toLocaleLowerCase("es")) ?? 0} equipos
                        </th>
                      </tr>
                    ) : null}
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-4 font-mono font-bold text-slate-800">
                        {dev.imei || dev.serialNumber || "Sin Identificador"}
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-600">
                        {dev.brand || "—"}
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-800">
                        {dev.model}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {dev.color || "—"} {dev.storageGb ? `/ ${dev.storageGb}GB` : ""}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                            {dev.status}
                          </span>
                          {dev.hasPreviousQC ? (
                            <span
                              title="Equipo reingresado: conserva historial de revisiones anteriores, se revisa desde cero en este lote"
                              className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200"
                            >
                              REINGRESADO
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        {hasQC ? (
                          <span
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-full border ${
                              lastInspection.result === "FUNCTIONAL"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-red-50 text-red-700 border-red-200"
                            }`}
                          >
                            {lastInspection.result === "FUNCTIONAL" ? "FUNCIONAL" : "DEFECTUOSO"}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            PENDIENTE
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center text-slate-600 font-medium">
                        {hasQC ? (
                          <span>
                            Grado {lastInspection.grade || "A"} • {lastInspection.batteryHealth || "--"}%
                          </span>
                        ) : (
                          " — "
                        )}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAssignDevice(dev)}
                            title={dev.assignedToId ? "Cambiar asignación" : "Asignar IMEI a QC"}
                            className="p-1.5 bg-slate-100 hover:bg-[#5750f1] hover:text-white text-slate-700 rounded-lg text-xs transition-colors inline-flex items-center"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin ? (
                            <button
                              type="button"
                              onClick={() => setEditDevice(dev)}
                              title="Editar marca y modelo"
                              className="p-1.5 bg-slate-100 hover:bg-amber-500 hover:text-white text-slate-700 rounded-lg text-xs transition-colors inline-flex items-center"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setReviewDevice(dev)}
                            className="px-2.5 py-1.5 bg-[#5750f1] hover:bg-[#463ec5] text-white font-bold rounded-lg text-xs transition-colors inline-flex items-center gap-1"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" /> Revisar
                          </button>
                          <Link
                            href={`/qc/equipos-revisados?q=${dev.imei || dev.serialNumber || ""}`}
                            title="Ver en equipos revisados"
                            className="p-1.5 bg-slate-100 hover:bg-[#5750f1] hover:text-white text-slate-700 rounded-lg text-xs transition-colors inline-flex items-center"
                          >
                            <ScanSearch className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de revisión QC */}
      {reviewDevice && (
        <ReviewDeviceModal
          device={reviewDevice}
          onClose={() => setReviewDevice(null)}
          onSaved={() => {
            setReviewDevice(null);
            refreshBatch();
          }}
        />
      )}

      {/* Modal de asignación de IMEI a QC */}
      {assignDevice && (
        <AssignDeviceModal
          device={assignDevice}
          onClose={() => setAssignDevice(null)}
          onAssigned={() => {
            setAssignDevice(null);
            refreshBatch();
          }}
        />
      )}

      {/* Verificador Físico (pistola de IMEIs) */}
      {showVerifier && (
        <FisicoVerifierModal
          batchNumber={batch.batchNumber}
          devices={(batch.devices || []).map((dev: any) => ({
            id: dev.id,
            imei: dev.imei ?? null,
            serialNumber: dev.serialNumber ?? null,
            brand: dev.brand ?? null,
            model: dev.model,
            color: dev.color ?? null,
            storageGb: dev.storageGb ?? null,
            status: dev.status,
            result: dev.inspections?.[0]?.status === "COMPLETED" ? dev.inspections[0].result : null,
          }))}
          onClose={() => setShowVerifier(false)}
        />
      )}

      {/* No Funcionales — recuperación (marcar funcional) */}
      {showNoFuncionales && (
        <NoFuncionalesModal
          batchNumber={batch.batchNumber}
          devices={(batch.devices || []).map((dev: any) => ({
            id: dev.id,
            imei: dev.imei ?? null,
            serialNumber: dev.serialNumber ?? null,
            brand: dev.brand ?? null,
            model: dev.model,
            color: dev.color ?? null,
            storageGb: dev.storageGb ?? null,
            status: dev.status,
            result: dev.inspections?.[0]?.status === "COMPLETED" ? dev.inspections[0].result : null,
            grade: dev.inspections?.[0]?.grade ?? null,
            batteryHealth: dev.inspections?.[0]?.batteryHealth ?? null,
            functionalityNotes: dev.inspections?.[0]?.functionalityNotes ?? null,
            reviewedAt: dev.inspections?.[0]?.reviewedAt ?? null,
          }))}
          onClose={() => setShowNoFuncionales(false)}
          onChanged={() => refreshBatch()}
        />
      )}

      {/* Agregar Equipos a la compra */}
      {showAddDevices && (
        <AddDevicesModal
          batchId={batch.id}
          batchNumber={batch.batchNumber}
          existingModels={[]}
          onClose={() => setShowAddDevices(false)}
          onChanged={() => refreshBatch()}
        />
      )}

      {editDevice && (
        <PurchaseDeviceEditModal
          batchId={batch.id}
          device={editDevice}
          onClose={() => setEditDevice(null)}
          onSaved={(data) => {
            setBatch((current: any) => ({
              ...current,
              devices: current.devices.map((candidate: any) => candidate.id === editDevice.id ? { ...candidate, ...data } : candidate),
            }));
            setEditDevice(null);
          }}
        />
      )}
    </div>
  );
}
