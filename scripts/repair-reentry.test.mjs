import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);

function load(relativePath, dependencies = {}) {
  const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("require", "exports", outputText)((name) => dependencies[name] ?? require(name), exports);
  return exports;
}

const reentry = load("../modules/reparaciones/lib/reentry.ts");
const date = (day) => new Date(`2026-11-${day}T12:00:00Z`);
const identifier = "SN-TEST-123";
const earlier = {
  imei: identifier.toLowerCase(), warrantyCaseId: null, createdAt: date(10), resultado: "REPAIRED",
  job: { jobCode: "REP-ANTERIOR", status: "PAID" },
};

function fixture({ status = "RECEIVED", createdById = "mostrador", history = [earlier] } = {}) {
  let actor = { id: "qc", roleCode: "QC", name: "Control de Calidad" };
  const warranty = {
    id: "nuevo", caseCode: "GAR-NUEVO", imei: identifier, problem: "Falla en el micrófono",
    model: "Equipo de prueba", clientName: "Cliente de prueba", createdAt: date(20), updatedAt: date(20),
    createdById, archivedAt: null, status, assignedTechnicianId: status === "IN_REPAIR" ? "tec" : null,
  };
  let job;
  let balance = 0;
  const events = [];
  const reports = [...history];
  const audits = [];
  const tx = {
    warrantyCase: {
      findMany: async ({ where }) => {
        if (where.caseCode) return where.caseCode.in.includes(warranty.caseCode) ? [{ ...warranty }] : [];
        return where.id.in.includes(warranty.id) && where.assignedTechnicianId === warranty.assignedTechnicianId && where.status === warranty.status
          ? [{ ...warranty, events: events.filter((event) => ["ASSIGNED_TO_TECHNICIAN", "STATUS_CHANGED"].includes(event.type)).slice(-1) }]
          : [];
      },
      updateMany: async ({ where, data }) => {
        assert.equal(where.archivedAt, null);
        assert.equal(where.status, warranty.status);
        Object.assign(warranty, data);
        return { count: 1 };
      },
    },
    warrantyDocument: { create: async () => ({ id: "doc", documentCode: "TECN-1" }) },
    warrantyEvent: { create: async ({ data }) => { events.push({ ...data, id: `event-${events.length + 1}` }); } },
    repairJobItem: {
      findMany: async ({ where }) => reports.filter((item) => where.job.status.in.includes(item.job.status) &&
        where.OR.some((filter) => filter.imei?.in.includes(item.imei.toUpperCase()) || filter.warrantyCaseId?.in.includes(item.warrantyCaseId))),
      createMany: async ({ data }) => {
        job.items = data;
        reports.push(...data.map((item) => ({ ...item, job, createdAt: date(21) })));
      },
    },
    repairJob: {
      create: async ({ data }) => (job = { ...data, id: "reporte-nuevo", status: "PENDING_PAYMENT" }),
      findUnique: async () => job,
      update: async ({ data }) => Object.assign(job, data),
    },
    technicianRepairRate: { findUnique: async () => ({ activo: true, montoPorReparacion: 75 }) },
    wallet: {
      findUnique: async () => ({ id: "wallet", accounts: [{ id: "principal" }] }),
      update: async ({ data }) => { balance += data.balance.increment; },
    },
    walletAccount: { update: async () => {} },
    walletLedgerEntry: { findUnique: async () => null, create: async () => {} },
    auditLog: { create: async ({ data }) => { audits.push(data); } },
  };

  const dependencies = {
    "@/lib/auth/helpers": { requirePermission: async () => actor, getPersistedCurrentUser: async () => actor },
    "@/lib/db/prisma": { prisma: {
      $transaction: async (callback, options) => {
        if (actor.roleCode === "TECNICO") assert.equal(options.isolationLevel, "Serializable");
        return callback(tx);
      },
      user: {
        findUnique: async () => actor,
        findFirst: async () => ({ id: "tec", username: "tecnico" }),
      },
    } },
    "@/lib/audit": {},
    "@/lib/db/daily-sequence": { nextOperationalNumber: async () => "REP-NUEVO" },
    "@/lib/validation/warranty": load("../lib/validation/warranty.ts"),
    "@/modules/garantias/lib/document-number": { nextWarrantyNumber: async () => "TECN-1", civilDate: (value) => value, santoDomingoDateString: () => "2026-11-21" },
    "@/modules/garantias/lib/status-machine": { getWarrantyStatusLabel: (value) => value },
    "@/modules/configuracion/actions/business-partner": {},
    "@/modules/reparaciones/lib/reentry": reentry,
    "@/lib/mobile/push": { sendPushToRole: async () => {}, sendPushToUsers: async () => {} },
    "next/cache": { revalidatePath: () => {} },
  };
  const guarantees = load("../modules/garantias/actions/warranty.ts", dependencies);
  const repairs = load("../modules/reparaciones/actions/repairs.ts", { ...dependencies, "@/modules/garantias/actions/warranty": guarantees });

  return {
    warranty, events, audits, get balance() { return balance; },
    assign: (confirm) => guarantees.assignCasesToTechnician({ caseCodes: [warranty.caseCode], technicianId: "tec", newFaultCaseCodes: confirm ? [warranty.caseCode] : undefined }),
    confirm: () => guarantees.confirmAssignedWarrantyNewFault({ caseCodes: [warranty.caseCode] }),
    confirmUsingExternalFlow: () => guarantees.applyWarrantyFlowForActor({ id: "qc", roleCode: "QC" }, {
      caseCodes: [warranty.caseCode], technicianId: "tec", newFaultCaseCodes: [warranty.caseCode],
    }, "assign"),
    actAs: (id, roleCode) => { actor = { id, roleCode, name: id }; },
    report: (overrides) => repairs.reportRepairWorkAction({ items: [{ imei: identifier, problema: warranty.problem, cliente: warranty.clientName, warrantyCaseId: warranty.id, ...overrides }] }),
    approve: () => repairs.approveRepairJobAction({ jobId: "reporte-nuevo" }),
  };
}

let f = fixture();
assert.match((await f.confirmUsingExternalFlow()).error, /Solo Control de Calidad/);
assert.equal((await f.assign(true)).success, true);
assert.equal(f.events[0].afterData.newFault.previousJobCode, "REP-ANTERIOR");
assert.equal(f.events[0].actorId, "qc");
f.actAs("otro-tecnico", "TECNICO");
assert.match((await f.report()).error, /no están asignados a ti/);
f.actAs("tec", "TECNICO");
const report = await f.report({ imei: ` ${identifier.toLowerCase()} ` });
assert.equal(report.success, true);
assert.equal(report.data.montoTotal, 75);
assert.equal(f.audits.at(-1).afterData.confirmedReentries[0].confirmationEventId, f.events[0].id);
assert.equal(f.balance, 0);
f.actAs("admin", "ADMIN");
assert.equal((await f.approve()).success, true);
assert.equal((await f.approve()).success, false);
assert.equal(f.balance, 75);

f = fixture({ status: "IN_REPAIR", history: [{ ...earlier, job: { ...earlier.job, status: "PENDING_PAYMENT" } }] });
f.actAs("tec", "TECNICO");
assert.match((await f.confirm()).error, /Solo Control de Calidad/);
assert.match((await f.report()).error, /Pide a QC/);
assert.match((await f.report({ warrantyCaseId: undefined })).error, /pendiente de pago/);
f.actAs("qc", "QC");
assert.equal((await f.confirm()).success, true);
f.actAs("tec", "TECNICO");
assert.match((await f.report({ imei: "SN-EQUIVOCADO" })).error, /no coincide/);
assert.equal((await f.report({ resultado: "UNREPAIRED" })).data.montoTotal, 0);
f.actAs("admin", "ADMIN");
assert.equal((await f.approve()).data.montoTotal, 0);
assert.equal(f.balance, 0);

f = fixture({ createdById: "tec" });
assert.match((await f.assign(true)).error, /otra persona/);
f = fixture();
assert.equal((await f.assign(true)).success, true);
f.warranty.problem = "Falla en el altavoz";
f.actAs("tec", "TECNICO");
assert.match((await f.report()).error, /Pide a QC/);
f = fixture({ status: "IN_REPAIR", history: [{ ...earlier, warrantyCaseId: "nuevo" }] });
assert.equal((await f.confirm()).success, false);
f = fixture({ history: [earlier, { ...earlier, warrantyCaseId: "nuevo", createdAt: date(21) }] });
assert.equal((await f.assign(true)).success, true);
f.actAs("tec", "TECNICO");
assert.match((await f.report()).error, /ya figura en el reporte/);
f = fixture({ history: [] });
assert.equal((await f.assign(true)).success, false);
assert.equal((await f.assign(false)).success, true);
f.actAs("tec", "TECNICO");
assert.equal((await f.report()).success, true);

console.log("Reingresos de garantía: asignación QC, aprobación, reintentos, duplicados, registro externo y resultado sin pago verificados.");
