-- 002_seguridad_rls.sql
-- Cierra el acceso directo a la bodega desde la clave pública de Supabase.
--
-- El navegador nunca habla con Supabase: todo pasa por la API (FastAPI), que
-- usa la clave secreta (service_role). Por eso las claves públicas (anon y
-- authenticated) no necesitan ningún permiso. Con este script:
--   · RLS queda activo en las cuatro tablas, sin políticas: anon y
--     authenticated no pueden leer ni escribir nada.
--   · Las vistas respetan RLS (security_invoker) y no sirven de atajo.
--   · Las funciones RPC solo se pueden ejecutar con la clave secreta.
--   · Las tablas, vistas y funciones nuevas nacen sin permisos públicos.
-- La clave service_role ignora RLS, así que la API y load_to_supabase.py
-- siguen funcionando igual.
--
-- ANTES de ejecutarlo: SUPABASE_KEY (Render y api/.env) debe ser la clave
-- secreta, no la pública. Con la clave pública la API quedaría sin datos.
--
-- Ejecutar en el editor SQL de Supabase después de schema.sql y
-- create_functions.sql. Es idempotente.

BEGIN;

-- 1. RLS en todas las tablas (sin políticas = acceso denegado a anon/authenticated)
ALTER TABLE dim_municipio ENABLE ROW LEVEL SECURITY;
ALTER TABLE dim_punto     ENABLE ROW LEVEL SECURITY;
ALTER TABLE dim_tiempo    ENABLE ROW LEVEL SECURITY;
ALTER TABLE fact_medicion ENABLE ROW LEVEL SECURITY;

-- 2. Las vistas se evalúan con los permisos de quien consulta, no del dueño
ALTER VIEW vw_kpis       SET (security_invoker = true);
ALTER VIEW vw_municipios SET (security_invoker = true);

-- 3. Quitar permisos a las claves públicas y dejarlos solo a service_role
REVOKE ALL     ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL     ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT ALL     ON ALL TABLES    IN SCHEMA public TO service_role;
GRANT ALL     ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- 4. Lo que se cree después en public tampoco queda abierto
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL     ON TABLES    FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL     ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

COMMIT;

-- Comprobación (debe mostrar rowsecurity = true en las cuatro tablas):
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';
