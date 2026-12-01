-- =====================================================================
-- USUARIOS_ROLES (USUARIOS N:N ROLES) y CREDENCIALES (el hash de la API).
--
-- Aditiva: no cambia USUARIOS.ROL_Codigo ni las funciones que lo leen
-- (FN_TIENE_PERMISO, FN_ADMIN_YO, FN_USUARIOS_GUARDAR, FN_ADMIN_EMPLEADO_*,
-- FN_EMPLEADO_JSON, VW_USUARIOS). La reversa está en
-- supabase/reversas/20261201120000_usuarios_roles_y_credenciales.sql.
--
-- Decidido el 1 de diciembre de 2026 (MIGRACION_ANGULAR.md, sección 9):
-- - ROL_Codigo es el rol principal y la base sigue autorizando con él.
--   USUARIOS_ROLES lo copia (trigger) y es la fuente de los roles del JWT.
-- - El hash vive en CREDENCIALES, no en USUARIOS: así no pasa por
--   VW_USUARIOS ni por AUDITORIAS ni por ningún JSON. Es 1:N (historial),
--   porque el modelo no admite 1:1: una sola vigente por usuario.
-- - Mientras el sitio React use Supabase Auth, dos triggers copian a
--   CREDENCIALES el hash que pone Auth (cuenta nueva y cambio de contraseña).
-- =====================================================================


-- ---- 1. USUARIOS_ROLES ----------------------------------------------

-- Débil: resuelve USUARIOS N:N ROLES, como ROLES_PERMISOS.
CREATE TABLE USUARIOS_ROLES (
    USU_Codigo          CHAR(10)    NOT NULL,
    ROL_Codigo          CHAR(6)     NOT NULL,
    URO_FechaAsignacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT PK_USUARIOS_ROLES PRIMARY KEY (USU_Codigo, ROL_Codigo),
    CONSTRAINT FK_USUARIOS_ROLES_USUARIOS FOREIGN KEY (USU_Codigo)
        REFERENCES USUARIOS (USU_Codigo) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT FK_USUARIOS_ROLES_ROLES FOREIGN KEY (ROL_Codigo)
        REFERENCES ROLES (ROL_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE INDEX IX_USUARIOS_ROLES_Rol ON USUARIOS_ROLES (ROL_Codigo);

-- Como las demás tablas: RLS sin políticas, solo entra la API.
ALTER TABLE USUARIOS_ROLES ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE USUARIOS_ROLES FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE USUARIOS_ROLES TO service_role;

CREATE TRIGGER TG_USUARIOS_ROLES_AUDITORIA AFTER INSERT OR UPDATE OR DELETE ON USUARIOS_ROLES
FOR EACH ROW EXECUTE FUNCTION FN_AUDITORIAS_REGISTRAR('usu_codigo', 'rol_codigo');

-- El rol principal no se quita desde aquí: se cambia en USUARIOS.ROL_Codigo
-- y el trigger de sincronía arregla esta tabla. (Al borrar el usuario, la
-- cascada sí pasa: cuando corre, su fila en USUARIOS ya no existe.)
CREATE FUNCTION FN_USUARIOS_ROLES_PRINCIPAL()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM USUARIOS
                WHERE USU_Codigo = OLD.USU_Codigo AND ROL_Codigo = OLD.ROL_Codigo) THEN
        RAISE EXCEPTION 'No se quita el rol principal de una cuenta: se cambia en USUARIOS.'
              USING ERRCODE = '22023';
    END IF;
    RETURN OLD;
END;
$$;
CREATE TRIGGER TG_USUARIOS_ROLES_PRINCIPAL BEFORE DELETE ON USUARIOS_ROLES
FOR EACH ROW EXECUTE FUNCTION FN_USUARIOS_ROLES_PRINCIPAL();

-- Carga inicial: el rol que cada usuario tiene hoy.
INSERT INTO USUARIOS_ROLES (USU_Codigo, ROL_Codigo)
SELECT USU_Codigo, ROL_Codigo
  FROM USUARIOS
ON CONFLICT (USU_Codigo, ROL_Codigo) DO NOTHING;

-- Sincronía: al crear la cuenta o cambiar su rol principal, USUARIOS_ROLES
-- lo sigue. El rol principal anterior se quita; los adicionales se quedan.
CREATE FUNCTION FN_USUARIOS_ROLES_SINCRONIZAR()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    INSERT INTO USUARIOS_ROLES (USU_Codigo, ROL_Codigo)
    VALUES (NEW.USU_Codigo, NEW.ROL_Codigo)
    ON CONFLICT (USU_Codigo, ROL_Codigo) DO NOTHING;
    IF TG_OP = 'UPDATE' AND OLD.ROL_Codigo <> NEW.ROL_Codigo THEN
        DELETE FROM USUARIOS_ROLES
         WHERE USU_Codigo = NEW.USU_Codigo AND ROL_Codigo = OLD.ROL_Codigo;
    END IF;
    RETURN NULL;
END;
$$;
CREATE TRIGGER TG_USUARIOS_ROLES_SINCRONIZAR AFTER INSERT OR UPDATE OF ROL_Codigo ON USUARIOS
FOR EACH ROW EXECUTE FUNCTION FN_USUARIOS_ROLES_SINCRONIZAR();


-- ---- 2. CREDENCIALES -------------------------------------------------

-- Fuerte, 1:N con USUARIOS: el historial de contraseñas, una vigente.
-- CRE_Hash: bcrypt ($2a$/$2b$/$2y$, costo 04-31, 60 caracteres).
-- CRE_Origen: 'AUT' copiado de Supabase Auth, 'API' calculado por la API.
-- Sin trigger de auditoría a propósito: el hash no debe llegar a AUDITORIAS.
CREATE SEQUENCE SEQ_CREDENCIALES;
CREATE TABLE CREDENCIALES (
    CRE_Codigo      CHAR(10)    NOT NULL DEFAULT 'CRE' || LPAD(nextval('SEQ_CREDENCIALES')::TEXT, 7, '0'),
    USU_Codigo      CHAR(10)    NOT NULL,
    CRE_Hash        CHAR(60)    NOT NULL,
    CRE_Origen      CHAR(3)     NOT NULL,
    CRE_FechaCambio TIMESTAMPTZ NOT NULL DEFAULT now(),
    CRE_Vigente     BOOLEAN     NOT NULL DEFAULT TRUE,
    CONSTRAINT PK_CREDENCIALES PRIMARY KEY (CRE_Codigo),
    CONSTRAINT FK_CREDENCIALES_USUARIOS FOREIGN KEY (USU_Codigo)
        REFERENCES USUARIOS (USU_Codigo) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT CK_CREDENCIALES_Codigo CHECK (CRE_Codigo ~ '^CRE[0-9]{7}$'),
    CONSTRAINT CK_CREDENCIALES_Hash CHECK (CRE_Hash ~ '^\$2[aby]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$'),
    CONSTRAINT CK_CREDENCIALES_Origen CHECK (CRE_Origen IN ('AUT', 'API'))
);
ALTER SEQUENCE SEQ_CREDENCIALES OWNED BY CREDENCIALES.CRE_Codigo;
CREATE INDEX IX_CREDENCIALES_Usuario ON CREDENCIALES (USU_Codigo);
CREATE UNIQUE INDEX UX_CREDENCIALES_Vigente ON CREDENCIALES (USU_Codigo) WHERE CRE_Vigente;

-- Nadie más que la API (service_role) la ve.
ALTER TABLE CREDENCIALES ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE CREDENCIALES FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE SEQ_CREDENCIALES FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE CREDENCIALES TO service_role;
GRANT USAGE ON SEQUENCE SEQ_CREDENCIALES TO service_role;

-- Guardar una contraseña nueva: la anterior deja de ser vigente.
CREATE FUNCTION FN_CREDENCIALES_GUARDAR(p_usuario CHAR(10), p_hash TEXT, p_origen CHAR(3))
RETURNS VOID
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    UPDATE CREDENCIALES
       SET CRE_Vigente = FALSE
     WHERE USU_Codigo = p_usuario AND CRE_Vigente;
    INSERT INTO CREDENCIALES (USU_Codigo, CRE_Hash, CRE_Origen)
    VALUES (p_usuario, p_hash, p_origen);
END;
$$;

-- Lo que necesita POST /auth/login, en una sola llamada. Los roles salen de
-- USUARIOS_ROLES. El hash nunca sale de la API hacia la página.
CREATE FUNCTION FN_CREDENCIAL_DE(p_correo TEXT)
RETURNS TABLE (codigo CHAR(10), codigo_auth UUID, activo BOOLEAN, hash CHAR(60), roles TEXT[])
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT u.USU_Codigo, u.USU_CodigoAuth, u.USU_Activo, c.CRE_Hash,
           ARRAY(SELECT r.ROL_Nombre::TEXT
                   FROM USUARIOS_ROLES ur
                   JOIN ROLES r ON r.ROL_Codigo = ur.ROL_Codigo
                  WHERE ur.USU_Codigo = u.USU_Codigo
                  ORDER BY r.ROL_Nombre)
      FROM USUARIOS u
      JOIN CREDENCIALES c ON c.USU_Codigo = u.USU_Codigo AND c.CRE_Vigente
     WHERE u.USU_Correo = lower(btrim(p_correo));
$$;

-- Un token propio sigue valiendo si la cuenta está activa y la contraseña
-- vigente no cambió después de emitirlo (cambiar o recuperar la contraseña
-- cierra las otras sesiones). La API lo pregunta en cada petición.
-- Tolerancia de 5 segundos: el iat del JWT va en segundos enteros y la API
-- lo firma justo después de guardar la contraseña, así que el token recién
-- emitido puede quedar unos milisegundos "antes" que CRE_FechaCambio.
CREATE FUNCTION FN_SESION_VALIDA(p_auth UUID, p_emitido TIMESTAMPTZ)
RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT EXISTS (
        SELECT 1
          FROM USUARIOS u
          JOIN CREDENCIALES c ON c.USU_Codigo = u.USU_Codigo AND c.CRE_Vigente
         WHERE u.USU_CodigoAuth = p_auth
           AND u.USU_Activo
           AND c.CRE_FechaCambio <= p_emitido + INTERVAL '5 seconds');
$$;

-- Transición, 1/2: una cuenta creada desde el sitio React (FN_USUARIOS_GUARDAR)
-- recibe el hash que puso Supabase Auth. SECURITY DEFINER porque service_role
-- no lee auth.users. Si algo falla, avisa y no impide crear la cuenta.
CREATE FUNCTION FN_CREDENCIALES_DESDE_USUARIO()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    v_hash TEXT;
BEGIN
    SELECT encrypted_password INTO v_hash
      FROM auth.users
     WHERE id = NEW.USU_CodigoAuth;
    IF v_hash ~ '^\$2[aby]\$' THEN
        PERFORM FN_CREDENCIALES_GUARDAR(NEW.USU_Codigo, v_hash, 'AUT');
    END IF;
    RETURN NULL;
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'CREDENCIALES no se copió para %: %', NEW.USU_Codigo, SQLERRM;
    RETURN NULL;
END;
$$;
CREATE TRIGGER TG_USUARIOS_CREDENCIAL AFTER INSERT ON USUARIOS
FOR EACH ROW EXECUTE FUNCTION FN_CREDENCIALES_DESDE_USUARIO();

-- Transición, 2/2: si la contraseña cambia en Supabase Auth (Recuperar en el
-- sitio React, o la API al cambiarla), la vigente de CREDENCIALES la sigue.
-- Corre como el rol de Auth: SECURITY DEFINER para escribir en public. Si
-- algo falla, avisa y no impide el cambio de contraseña.
CREATE FUNCTION FN_CREDENCIALES_DESDE_AUTH()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    v_usuario CHAR(10);
BEGIN
    IF NEW.encrypted_password IS DISTINCT FROM OLD.encrypted_password
       AND NEW.encrypted_password ~ '^\$2[aby]\$' THEN
        SELECT USU_Codigo INTO v_usuario
          FROM USUARIOS
         WHERE USU_CodigoAuth = NEW.id;
        IF FOUND THEN
            PERFORM FN_CREDENCIALES_GUARDAR(v_usuario, NEW.encrypted_password, 'AUT');
        END IF;
    END IF;
    RETURN NULL;
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'CREDENCIALES no se sincronizó para %: %', NEW.id, SQLERRM;
    RETURN NULL;
END;
$$;
CREATE TRIGGER tg_auth_users_credencial AFTER UPDATE OF encrypted_password ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.FN_CREDENCIALES_DESDE_AUTH();

-- Carga inicial: los hashes de las cuentas que ya tienen fila en USUARIOS
-- (las de Auth sin verificar no tienen fila y no se copian).
INSERT INTO CREDENCIALES (USU_Codigo, CRE_Hash, CRE_Origen, CRE_FechaCambio)
SELECT u.USU_Codigo, a.encrypted_password, 'AUT', COALESCE(a.updated_at, now())
  FROM USUARIOS u
  JOIN auth.users a ON a.id = u.USU_CodigoAuth
 WHERE a.encrypted_password ~ '^\$2[aby]\$';


-- ---- 3. Quién puede ejecutar qué --------------------------------------
-- Las funciones nuevas no se ejecutan desde la página (anon/authenticated).
-- Las de trigger no necesitan EXECUTE para dispararse.
REVOKE EXECUTE ON FUNCTION
    FN_USUARIOS_ROLES_PRINCIPAL(),
    FN_USUARIOS_ROLES_SINCRONIZAR(),
    FN_CREDENCIALES_GUARDAR(CHAR, TEXT, CHAR),
    FN_CREDENCIAL_DE(TEXT),
    FN_SESION_VALIDA(UUID, TIMESTAMPTZ),
    FN_CREDENCIALES_DESDE_USUARIO(),
    FN_CREDENCIALES_DESDE_AUTH()
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
    FN_CREDENCIALES_GUARDAR(CHAR, TEXT, CHAR),
    FN_CREDENCIAL_DE(TEXT),
    FN_SESION_VALIDA(UUID, TIMESTAMPTZ)
TO service_role;


-- ---- 4. Comprobación: si algo no cuadra, la migración entera se deshace --
DO $$
BEGIN
    IF EXISTS (SELECT 1
                 FROM USUARIOS u
                WHERE NOT EXISTS (SELECT 1 FROM USUARIOS_ROLES ur
                                   WHERE ur.USU_Codigo = u.USU_Codigo
                                     AND ur.ROL_Codigo = u.ROL_Codigo)) THEN
        RAISE EXCEPTION 'Hay usuarios sin su rol principal en USUARIOS_ROLES';
    END IF;
    IF (SELECT count(*) FROM CREDENCIALES WHERE CRE_Vigente)
       <> (SELECT count(*)
             FROM USUARIOS u
             JOIN auth.users a ON a.id = u.USU_CodigoAuth
            WHERE a.encrypted_password ~ '^\$2[aby]\$') THEN
        RAISE EXCEPTION 'No se copiaron todos los hashes a CREDENCIALES';
    END IF;
END $$;
