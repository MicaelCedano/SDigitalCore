import assert from "node:assert/strict";
import {
  RATE_LIMITS,
  clientIpFrom,
  isRateLimited,
  rateLimitKey,
  recordRateLimitedAttempt,
  type RateLimitStore,
} from "@/lib/security/rate-limit";

type Row = { action: string; module: string; entityId: string | null; ipAddress: string | null; createdAt: Date };

function fakeStore(rows: Row[]): RateLimitStore {
  return {
    auditLog: {
      async count({ where }) {
        const w = where as { action: string; createdAt: { gte: Date }; entityId?: string; ipAddress?: string };
        return rows.filter(
          (row) =>
            row.action === w.action &&
            row.createdAt >= w.createdAt.gte &&
            (w.entityId === undefined || row.entityId === w.entityId) &&
            (w.ipAddress === undefined || row.ipAddress === w.ipAddress),
        ).length;
      },
      async create({ data }) {
        rows.push({ ...(data as Omit<Row, "createdAt">), createdAt: new Date() });
        return data;
      },
    },
  };
}

const rule = RATE_LIMITS.loginFailure;
const rows: Row[] = [];
const store = fakeStore(rows);

assert.equal(rateLimitKey(" Admin "), rateLimitKey("admin"));
assert.notEqual(rateLimitKey("admin"), "admin");
assert.equal(clientIpFrom(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" })), "1.2.3.4");
assert.equal(clientIpFrom(new Headers({ "x-real-ip": "5.6.7.8" })), "5.6.7.8");
assert.equal(clientIpFrom(new Headers()), null);

for (let i = 0; i < rule.maxPerKey - 1; i++) await recordRateLimitedAttempt(store, rule, "admin", "1.1.1.1");
assert.equal(await isRateLimited(store, rule, "admin", "1.1.1.1"), false, "por debajo del límite");
await recordRateLimitedAttempt(store, rule, "Admin", "2.2.2.2");
assert.equal(await isRateLimited(store, rule, "admin", "9.9.9.9"), true, "límite por usuario aunque cambie la IP");
assert.equal(await isRateLimited(store, rule, "otro", "9.9.9.9"), false, "otro usuario no queda bloqueado");

const later = new Date(Date.now() + rule.windowMs + 1000);
assert.equal(await isRateLimited(store, rule, "admin", "1.1.1.1", later), false, "la ventana vence");

for (let i = 0; i < rule.maxPerIp; i++) await recordRateLimitedAttempt(store, rule, `user${i}`, "3.3.3.3");
assert.equal(await isRateLimited(store, rule, "nuevo", "3.3.3.3"), true, "límite por IP con usuarios distintos");

console.log("Límite de intentos: por usuario, por IP y por ventana de tiempo verificados.");
