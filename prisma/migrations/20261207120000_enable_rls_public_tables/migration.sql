-- Activa Row Level Security en TODAS las tablas del esquema public que aún no la tengan.
--
-- NO SE APLICA SOLO: Micael la ejecuta a mano en el SQL Editor de Supabase de SDigitalCore.
--
-- ANTES de ejecutarla, comprueba que la app conecta con un rol que ignora RLS
-- (propietario de las tablas, normalmente `postgres.<ref>`), porque sin políticas
-- un rol sin ese privilegio dejaría de ver filas:
--   SELECT rolname, rolbypassrls, rolsuper FROM pg_roles WHERE rolname = current_user;
--   -- Ejecútala conectado con el mismo usuario de DATABASE_URL. Debe verse
--   -- rolbypassrls = true (o ser el dueño de las tablas).
--   SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = false;
--
-- Es idempotente: las tablas que ya tienen RLS no cambian. No borra datos ni
-- cambia columnas. Para deshacerla en una tabla: ALTER TABLE public."tabla" DISABLE ROW LEVEL SECURITY;
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '_prisma_migrations'
      AND rowsecurity = false
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
