import assert from "node:assert/strict";
import {
  RATE_LIMITS,
  clientIpFrom,
  rateLimitKey,
  reserveRateLimitedAttempt,
  type RateLimitStore,
} from "@/lib/security/rate-limit";

type Row = { id: string; action: string; module: string; entityId: string | null; ipAddress: string | null; createdAt: Date };

// Cede el turno entre operaciones para que las solicitudes concurrentes se
// intercalen como lo harían contra la base de datos.
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

function fakeStore(rows: Row[]): RateLimitStore {
  let nextId = 0;
  return {
    auditLog: {
      async count({ where }) {
        await tick();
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
        await tick();
        const row = { ...(data as Omit<Row, "id" | "createdAt">), id: String(nextId++), createdAt: new Date() };
        rows.push(row);
        return { id: row.id };
      },
      async deleteMany({ where }) {
        await tick();
        const index = rows.findIndex((row) => row.id === where.id);
        if (index >= 0) rows.splice(index, 1);
        return { count: index >= 0 ? 1 : 0 };
      },
    },
  };
}

assert.equal(rateLimitKey(" Admin "), rateLimitKey("admin"));
assert.notEqual(rateLimitKey("admin"), "admin");
assert.equal(clientIpFrom(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" })), "1.2.3.4");
assert.equal(clientIpFrom(new Headers({ "x-real-ip": "5.6.7.8" })), "5.6.7.8");
assert.equal(clientIpFrom(new Headers()), null);

const rule = RATE_LIMITS.loginFailure;

// Límite por usuario, aunque cambie la IP.
{
  const store = fakeStore([]);
  for (let i = 0; i < rule.maxPerKey; i++) {
    assert.equal((await reserveRateLimitedAttempt(store, rule, "admin", `10.0.0.${i}`)).allowed, true, `intento ${i + 1} permitido`);
  }
  assert.equal((await reserveRateLimitedAttempt(store, rule, "Admin", "9.9.9.9")).allowed, false, "bloquea al pasar el límite por usuario");
  assert.equal((await reserveRateLimitedAttempt(store, rule, "otro", "9.9.9.8")).allowed, true, "otro usuario no queda bloqueado");
  const later = new Date(Date.now() + rule.windowMs + 1000);
  assert.equal((await reserveRateLimitedAttempt(store, rule, "admin", "1.1.1.1", later)).allowed, true, "la ventana vence");
}

// Límite por IP con usuarios distintos.
{
  const store = fakeStore([]);
  for (let i = 0; i < rule.maxPerIp; i++) await reserveRateLimitedAttempt(store, rule, `user${i}`, "3.3.3.3");
  assert.equal((await reserveRateLimitedAttempt(store, rule, "nuevo", "3.3.3.3")).allowed, false, "límite por IP");
}

// Los logins correctos liberan su reserva y no cuentan.
{
  const store = fakeStore([]);
  for (let i = 0; i < rule.maxPerKey * 3; i++) {
    const attempt = await reserveRateLimitedAttempt(store, rule, "cajero", "4.4.4.4");
    assert.equal(attempt.allowed, true, "los logins correctos nunca bloquean");
    await attempt.release();
  }
}

// Solicitudes simultáneas: nunca se admiten más que el máximo.
{
  const reset = RATE_LIMITS.passwordReset;
  const store = fakeStore([]);
  const results = await Promise.all(
    Array.from({ length: 40 }, () => reserveRateLimitedAttempt(store, reset, "victima@example.com", "5.5.5.5")),
  );
  const admitted = results.filter((result) => result.allowed).length;
  assert.ok(admitted <= reset.maxPerKey, `40 solicitudes simultáneas admitieron ${admitted}, máximo ${reset.maxPerKey}`);
}

console.log("Límite de intentos: por usuario, por IP, ventana de tiempo, liberación y concurrencia verificados.");
