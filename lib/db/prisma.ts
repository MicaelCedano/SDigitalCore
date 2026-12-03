import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  const configuredConnectionString =
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/sdigitalcore";

  const connectionString = resolveSupabaseConnectionString(
    configuredConnectionString,
  );

  const pool = new Pool({
    connectionString,
    max: 15,
    // Conexiones ociosas se conservan 5 minutos: con 30 s cada pausa corta
    // obligaba a renegociar TLS y autenticación con el pooler de Supabase.
    idleTimeoutMillis: 5 * 60 * 1000,
    connectionTimeoutMillis: 5000,
    ...(connectionString.includes(".pooler.supabase.com")
      ? { ssl: { rejectUnauthorized: false } }
      : {}),
  });
  // Si el pooler cierra una conexión ociosa, pg emite "error" en el pool;
  // sin este manejador el proceso se caería. La conexión se descarta sola.
  pool.on("error", (error) => {
    console.warn("[db] Conexión ociosa cerrada por el servidor", error.message);
  });
  const adapter = new PrismaPg(pool);

  return new PrismaClient({
    adapter,
    log: ["error", "warn"],
  });
}

function resolveSupabaseConnectionString(connectionString: string): string {
  if (process.env.NODE_ENV !== "production") return connectionString;

  try {
    const url = new URL(connectionString);
    const directHostMatch = url.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/i);
    if (!directHostMatch) return connectionString;

    const projectRef = directHostMatch[1];
    const region = process.env.SUPABASE_DB_REGION || "us-west-1";
    url.hostname = `aws-0-${region}.pooler.supabase.com`;
    url.port = "6543";
    url.username = `postgres.${projectRef}`;
    url.searchParams.set("pgbouncer", "true");
    url.searchParams.delete("sslmode");
    return url.toString();
  } catch {
    return connectionString;
  }
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
