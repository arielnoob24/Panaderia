-- Equipo: un Administrador puede ligar SU cuenta a su ficha de empleado (7-dic-2026).
-- Antes la base rechazaba todo cambio a la cuenta propia ("No puedes cambiar el
-- acceso de tu propia cuenta"), así que un Administrador sin ficha no podía
-- crear órdenes de compra, recibirlas, producir ni pagar, y nadie más podía
-- ligarlo si era el único Administrador. Ahora la cuenta propia se puede ligar
-- a una ficha si el rol no cambia. Quitarse el acceso sigue sin poderse
-- (FN_ADMIN_EMPLEADO_QUITAR_CUENTA no cambia). Reversa:
-- supabase/reversas/20261207180000_ligar_la_cuenta_propia.sql
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_admin_empleado_cuenta(p_auth uuid, p_empleado text, p_correo text, p_rol text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
    v_usu    CHAR(10);
    v_correo TEXT := lower(btrim(COALESCE(p_correo, '')));
    v_cuenta CHAR(10);
    v_de     CHAR(10);
BEGIN
    v_usu := FN_EXIGIR_PERMISO(p_auth, 'usuarios.gestionar');
    IF NOT EXISTS (SELECT 1 FROM EMPLEADOS WHERE EMP_Codigo = p_empleado AND EMP_Activo) THEN
        RAISE EXCEPTION 'Ese empleado no existe o ya no está activo.' USING ERRCODE = '22023';
    END IF;
    IF p_rol NOT IN ('Empleado', 'Administrador') THEN
        RAISE EXCEPTION 'El acceso es de Empleado o de Administrador.' USING ERRCODE = '22023';
    END IF;
    SELECT USU_Codigo, EMP_Codigo INTO v_cuenta, v_de FROM USUARIOS WHERE USU_Correo = v_correo AND USU_Activo;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'No hay una cuenta con ese correo. La persona tiene que crearla primero en el sitio.' USING ERRCODE = '22023';
    END IF;
    -- La cuenta propia solo se liga a una ficha manteniendo su rol: así un
    -- Administrador sin ficha puede ligarse a la suya, pero nadie se quita
    -- ni se cambia el acceso a sí mismo.
    IF v_cuenta = v_usu AND p_rol IS DISTINCT FROM (SELECT r.ROL_Nombre FROM USUARIOS u JOIN ROLES r ON r.ROL_Codigo = u.ROL_Codigo WHERE u.USU_Codigo = v_usu) THEN
        RAISE EXCEPTION 'No puedes cambiar el rol de tu propia cuenta: solo ligarla a tu ficha con el rol que ya tiene.' USING ERRCODE = '22023';
    END IF;
    IF v_de IS NOT NULL AND v_de <> p_empleado THEN
        RAISE EXCEPTION 'Esa cuenta ya es de otro empleado.' USING ERRCODE = '22023';
    END IF;
    UPDATE USUARIOS SET ROL_Codigo = (SELECT ROL_Codigo FROM ROLES WHERE ROL_Nombre = p_rol), EMP_Codigo = p_empleado
     WHERE USU_Codigo = v_cuenta;
    RETURN FN_EMPLEADO_JSON(p_empleado);
END;
$function$;

DO $$
BEGIN
    IF NOT has_function_privilege('service_role', 'fn_admin_empleado_cuenta(uuid,text,text,text)', 'EXECUTE')
       OR has_function_privilege('anon', 'fn_admin_empleado_cuenta(uuid,text,text,text)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Los permisos de FN_ADMIN_EMPLEADO_CUENTA no quedaron como antes.';
    END IF;
END
$$;

COMMIT;
