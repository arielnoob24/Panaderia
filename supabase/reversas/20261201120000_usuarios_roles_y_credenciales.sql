-- =====================================================================
-- REVERSA de supabase/migrations/20261201120000_usuarios_roles_y_credenciales.sql
--
-- No es una migración (por eso no está en supabase/migrations/): se corre a
-- mano, y solo después de que la API deje de usar /auth/*. Las cuentas que
-- se crearon desde Angular también tienen contraseña en Supabase Auth, así
-- que nadie se queda sin entrar al sitio React.
--
-- Si la migración se aplicó con el CLI, después de correr esto:
--   npx supabase migration repair --status reverted 20261201120000
--
-- Las filas que USUARIOS_ROLES dejó en AUDITORIAS se quedan: es historial y
-- TG_AUDITORIAS_FIJO no deja borrarlas.
-- =====================================================================

BEGIN;

DROP TRIGGER IF EXISTS tg_auth_users_credencial ON auth.users;
DROP TRIGGER IF EXISTS TG_USUARIOS_CREDENCIAL ON USUARIOS;
DROP TRIGGER IF EXISTS TG_USUARIOS_ROLES_SINCRONIZAR ON USUARIOS;

DROP FUNCTION IF EXISTS FN_CREDENCIALES_DESDE_AUTH();
DROP FUNCTION IF EXISTS FN_CREDENCIALES_DESDE_USUARIO();
DROP FUNCTION IF EXISTS FN_SESION_VALIDA(UUID, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS FN_CREDENCIAL_DE(TEXT);
DROP FUNCTION IF EXISTS FN_CREDENCIALES_GUARDAR(CHAR, TEXT, CHAR);
DROP FUNCTION IF EXISTS FN_USUARIOS_ROLES_SINCRONIZAR();

-- Se lleva sus índices y SEQ_CREDENCIALES (OWNED BY).
DROP TABLE IF EXISTS CREDENCIALES;
DROP SEQUENCE IF EXISTS SEQ_CREDENCIALES;

-- Se lleva sus índices y sus dos triggers.
DROP TABLE IF EXISTS USUARIOS_ROLES;
DROP FUNCTION IF EXISTS FN_USUARIOS_ROLES_PRINCIPAL();

COMMIT;
