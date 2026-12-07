-- =====================================================================
-- Reversa de 20261208120000_venta_con_existencia_y_factura_al_pagar.
-- Deja el esquema como estaba (las definiciones salen del volcado de
-- producción del 7 de diciembre de 2026). Lo que no vuelve atrás, porque son
-- hechos: las facturas anuladas siguen anuladas (con sus asientos), y los
-- pedidos ya registrados no recuperan su factura. Se pierden los ajustes de
-- existencia de productos y lo guardado de cada cuenta.
-- =====================================================================

DROP TRIGGER IF EXISTS TG_PEDIDOS_FACTURA ON PEDIDOS;
DROP FUNCTION IF EXISTS FN_PEDIDOS_FACTURA();
DROP FUNCTION IF EXISTS FN_FACTURA_EMITIR(CHAR);
DROP FUNCTION IF EXISTS FN_TIENDA_EXISTENCIAS();
DROP FUNCTION IF EXISTS FN_ADMIN_PRODUCTO_AJUSTAR(UUID, TEXT, TEXT, INTEGER, TEXT);
DROP FUNCTION IF EXISTS FN_ADMIN_PROVEEDOR_EDITAR(UUID, TEXT, JSONB);
DROP FUNCTION IF EXISTS FN_CUENTA_GUARDAR(UUID, JSONB);
DROP FUNCTION IF EXISTS FN_CUENTA_GUARDADO(UUID);
DROP FUNCTION IF EXISTS FN_ADMIN_FACTURA_ANULAR(UUID, TEXT, TEXT);

-- Las bebidas de reventa dejan de entrar solas al recibir su compra (lo ya
-- registrado se queda: son tandas de producción como cualquier otra).
DROP TRIGGER IF EXISTS TG_RECEPCIONES_REVENTA ON RECEPCIONES;
DROP FUNCTION IF EXISTS FN_RECEPCIONES_REVENTA();

-- FN_ADMIN_INVENTARIO vuelve a listar solo lo producido o vendido.
DO $$
DECLARE
    v_def TEXT := pg_get_functiondef('public.fn_admin_inventario(uuid)'::regprocedure);
    v_nuevo CONSTANT TEXT := 'WHERE x.PTA_Producido > 0 OR x.PTA_Vendido > 0 OR x.PTA_Ajustado <> 0';
BEGIN
    IF position(v_nuevo IN v_def) > 0 THEN
        v_def := replace(v_def, v_nuevo, 'WHERE x.PTA_Producido > 0 OR x.PTA_Vendido > 0');
        EXECUTE replace(v_def,
            $t$'producto', x.PRO_Codigo, 'tamanoCodigo', x.TAM_Codigo, 'ajustado', x.PTA_Ajustado, 'nombre',     x.PRO_Nombre,$t$,
            $t$'nombre',     x.PRO_Nombre,$t$);
    END IF;
END $$;

CREATE OR REPLACE FUNCTION "public"."fn_admin_factura_anular"("p_auth" "uuid", "p_factura" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_anulada TIMESTAMPTZ;
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'facturas.anular');
    SELECT FAC_FechaAnulacion INTO v_anulada FROM FACTURAS WHERE FAC_Codigo = p_factura;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Esa factura no existe.' USING ERRCODE = '22023';
    ELSIF v_anulada IS NOT NULL THEN
        RAISE EXCEPTION 'Esa factura ya estaba anulada.' USING ERRCODE = '22023';
    END IF;
    UPDATE FACTURAS SET FAC_FechaAnulacion = now() WHERE FAC_Codigo = p_factura;
    RETURN FN_FACTURA_JSON(p_factura);
END;
$$;


ALTER FUNCTION "public"."fn_admin_factura_anular"("p_auth" "uuid", "p_factura" "text") OWNER TO "postgres";
REVOKE ALL ON FUNCTION "public"."fn_admin_factura_anular"("p_auth" "uuid", "p_factura" "text") FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."fn_admin_factura_anular"("p_auth" "uuid", "p_factura" "text") FROM "anon", "authenticated";  -- al recrearla, Supabase se la da por defecto
GRANT ALL ON FUNCTION "public"."fn_admin_factura_anular"("p_auth" "uuid", "p_factura" "text") TO "service_role";

CREATE OR REPLACE FUNCTION "public"."fn_pedidos_registrar"("p_auth" "uuid", "p_pedido" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $_$
DECLARE
    v_usuario    CHAR(10);
    v_domicilio  BOOLEAN := p_pedido ->> 'modo' = 'domicilio';
    v_tarjeta    BOOLEAN := p_pedido ->> 'metodo' = 'tarjeta';
    v_calle      TEXT    := btrim(COALESCE(p_pedido ->> 'direccion', ''));
    v_referencia TEXT    := NULLIF(concat_ws(' · ', NULLIF(btrim(p_pedido ->> 'piso'), ''),
                                                    NULLIF(btrim(p_pedido ->> 'referencia'), '')), '');
    v_ultimos    TEXT    := right(regexp_replace(COALESCE(p_pedido ->> 'ultimos', ''), '\D', '', 'g'), 4);
    v_factura    JSONB   := COALESCE(p_pedido -> 'factura', '{}');
    v_ident      TEXT    := regexp_replace(COALESCE(v_factura ->> 'ident', ''), '\D', '', 'g');
    v_correo     TEXT    := lower(btrim(COALESCE(v_factura ->> 'correo', '')));
    v_clave      UUID    := CASE WHEN p_pedido ->> 'clave' ~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
                                 THEN (p_pedido ->> 'clave')::UUID END;
    v_direccion  CHAR(10);
    v_pedido     CHAR(10);
    v_numero     CHAR(7);
    v_cliente    CHAR(10);
    v_linea      JSONB;
    v_nombre     TEXT;
    v_cantidad   INTEGER;
    v_pro        CHAR(6);
    v_tam        CHAR(6);
    v_total      NUMERIC(10,2);
BEGIN
    SELECT USU_Codigo INTO v_usuario FROM USUARIOS WHERE USU_CodigoAuth = p_auth AND USU_Activo;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tu cuenta todavía no tiene datos. Entra a Mis datos y guárdalos.' USING ERRCODE = '22023';
    END IF;
    PERFORM set_config('app.usuario', v_usuario, TRUE);

    SELECT PED_Codigo INTO v_pedido FROM PEDIDOS WHERE PED_ClaveEnvio = v_clave AND USU_Codigo = v_usuario;
    IF FOUND THEN
        RETURN FN_PEDIDOS_JSON(v_pedido);
    END IF;

    IF jsonb_typeof(p_pedido -> 'lineas') IS DISTINCT FROM 'array' OR jsonb_array_length(p_pedido -> 'lineas') = 0 THEN
        RAISE EXCEPTION 'Tu canasta está vacía.' USING ERRCODE = '22023';
    END IF;
    IF v_tarjeta AND v_ultimos !~ '^[0-9]{4}$' THEN
        RAISE EXCEPTION 'Faltan los números de la tarjeta.' USING ERRCODE = '22023';
    END IF;

    IF v_domicilio THEN
        IF v_calle = '' THEN
            RAISE EXCEPTION 'Escribe la dirección para poder llevarlo.' USING ERRCODE = '22023';
        ELSIF length(v_calle) > 80 OR length(COALESCE(v_referencia, '')) > 150 THEN
            RAISE EXCEPTION 'La dirección es demasiado larga.' USING ERRCODE = '22023';
        END IF;
        SELECT DIR_Codigo INTO v_direccion
          FROM DIRECCIONES
         WHERE USU_Codigo = v_usuario AND DIR_CallePrincipal = v_calle
           AND DIR_Referencia IS NOT DISTINCT FROM v_referencia
         LIMIT 1;
        IF NOT FOUND THEN
            INSERT INTO DIRECCIONES (USU_Codigo, CAN_Codigo, DIR_Alias, DIR_CallePrincipal, DIR_Referencia)
            VALUES (v_usuario, '1501',
                    'Entrega ' || (SELECT count(*) + 1 FROM DIRECCIONES WHERE USU_Codigo = v_usuario),
                    v_calle, v_referencia)
            RETURNING DIR_Codigo INTO v_direccion;
        END IF;
    END IF;

    LOOP
        v_numero := 'ET-' || (SELECT string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 32)::INTEGER, 1), '')
                                FROM generate_series(1, 4));
        EXIT WHEN NOT EXISTS (SELECT 1 FROM PEDIDOS WHERE PED_Numero = v_numero);
    END LOOP;

    INSERT INTO PEDIDOS (USU_Codigo, TEN_Codigo, DIR_Codigo, EPE_Codigo, PED_Numero, PED_Observacion, PED_ClaveEnvio)
    VALUES (v_usuario,
            (SELECT TEN_Codigo FROM TIPOS_ENTREGA WHERE TEN_PideDireccion = v_domicilio ORDER BY TEN_Codigo LIMIT 1),
            v_direccion,
            (SELECT EPE_Codigo FROM ESTADOS_PEDIDO
              WHERE EPE_Nombre = CASE WHEN v_tarjeta THEN 'Pagado' ELSE 'Pendiente de pago' END),
            v_numero,
            CASE WHEN v_domicilio THEN NULLIF(left(btrim(COALESCE(p_pedido ->> 'notas', '')), 250), '') END,
            v_clave)
    RETURNING PED_Codigo INTO v_pedido;

    FOR v_linea IN SELECT * FROM jsonb_array_elements(p_pedido -> 'lineas') LOOP
        v_nombre := btrim(COALESCE(v_linea ->> 'nombre', ''));
        v_cantidad := CASE WHEN v_linea ->> 'cantidad' ~ '^[0-9]{1,3}$' THEN (v_linea ->> 'cantidad')::INTEGER END;
        IF v_cantidad IS NULL OR v_cantidad NOT BETWEEN 1 AND 100 THEN
            RAISE EXCEPTION 'De % se pueden pedir de 1 a 100.', v_nombre USING ERRCODE = '22023';
        END IF;
        SELECT pt.PRO_Codigo, pt.TAM_Codigo INTO v_pro, v_tam
          FROM PRODUCTOS_TAMANOS pt
          JOIN PRODUCTOS p ON p.PRO_Codigo = pt.PRO_Codigo
          JOIN TAMANOS t   ON t.TAM_Codigo = pt.TAM_Codigo
         WHERE p.PRO_Disponible
           AND lower(p.PRO_Nombre || CASE WHEN t.TAM_Descripcion = 'Único' THEN '' ELSE ' ' || t.TAM_Descripcion END) = lower(v_nombre);
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Ya no tenemos %. Quítalo de la canasta para seguir.', v_nombre USING ERRCODE = '22023';
        END IF;
        INSERT INTO DETALLES_PEDIDO (PED_Codigo, PRO_Codigo, TAM_Codigo, DPE_Cantidad)
        VALUES (v_pedido, v_pro, v_tam, v_cantidad);
    END LOOP;

    SELECT PED_Total INTO v_total FROM VW_PEDIDOS_TOTALES WHERE PED_Codigo = v_pedido;
    INSERT INTO PAGOS (PED_Codigo, MPA_Codigo, PAG_Monto, PAG_Aprobado, PAG_UltimosDigitos, PAG_Autorizacion)
    VALUES (v_pedido,
            (SELECT MPA_Codigo FROM METODOS_PAGO
              WHERE MPA_Nombre = CASE WHEN v_tarjeta THEN 'Tarjeta de crédito' ELSE 'Efectivo' END),
            v_total, v_tarjeta,
            CASE WHEN v_tarjeta THEN v_ultimos END,
            CASE WHEN v_tarjeta THEN 'SIMULADO' END);

    IF (v_factura ->> 'aOtro')::BOOLEAN IS TRUE THEN
        IF btrim(COALESCE(v_factura ->> 'nombre', '')) = '' THEN
            RAISE EXCEPTION 'Escribe a nombre de quién va la factura.' USING ERRCODE = '22023';
        ELSIF NOT FN_IDENTIFICACION_VALIDA(CASE WHEN length(v_ident) = 13 THEN '04' ELSE '05' END, v_ident) THEN
            RAISE EXCEPTION 'La cédula o el RUC de la factura no es válido.' USING ERRCODE = '22023';
        END IF;
        INSERT INTO CLIENTES (TID_Codigo, CLI_Identificacion, CLI_RazonSocial, CLI_Correo, CLI_Direccion)
        VALUES (CASE WHEN length(v_ident) = 13 THEN '04' ELSE '05' END, v_ident,
                left(btrim(v_factura ->> 'nombre'), 150),
                CASE WHEN v_correo ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN v_correo END,
                NULLIF(left(btrim(COALESCE(v_factura ->> 'direccion', '')), 200), ''))
        ON CONFLICT (TID_Codigo, CLI_Identificacion) DO UPDATE
           SET CLI_RazonSocial = EXCLUDED.CLI_RazonSocial,
               CLI_Correo      = COALESCE(EXCLUDED.CLI_Correo, CLIENTES.CLI_Correo),
               CLI_Direccion   = COALESCE(EXCLUDED.CLI_Direccion, CLIENTES.CLI_Direccion)
        RETURNING CLI_Codigo INTO v_cliente;
    ELSE
        SELECT CLI_Codigo INTO v_cliente FROM CLIENTES WHERE TID_Codigo = '07' ORDER BY CLI_Codigo LIMIT 1;
    END IF;
    INSERT INTO FACTURAS (PED_Codigo, CLI_Codigo) VALUES (v_pedido, v_cliente);

    RETURN FN_PEDIDOS_JSON(v_pedido);
END;
$_$;


ALTER FUNCTION "public"."fn_pedidos_registrar"("p_auth" "uuid", "p_pedido" "jsonb") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."fn_pedidos_json"("p_pedido" character) RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    SELECT jsonb_build_object(
        'numero',    p.PED_Numero,
        'fecha',     p.PED_Fecha,
        'estado',    t.EPE_Nombre,
        'modo',      CASE WHEN p.DIR_Codigo IS NULL THEN 'retiro' ELSE 'domicilio' END,
        'direccion', COALESCE(concat_ws(' · ', d.DIR_CallePrincipal, d.DIR_Referencia), ''),
        'metodo',    CASE WHEN m.MPA_UsaTarjeta THEN 'Tarjeta terminada en ' || g.PAG_UltimosDigitos
                          WHEN p.DIR_Codigo IS NULL THEN 'Efectivo al retirar'
                          ELSE 'Efectivo al recibir' END,
        'subtotal',  t.PED_Total - t.PED_CostoEnvio,
        'envio',     t.PED_CostoEnvio,
        'total',     t.PED_Total,
        'lineas',    (SELECT jsonb_agg(jsonb_build_object(
                                 'nombre',   pr.PRO_Nombre
                                             || CASE WHEN ta.TAM_Descripcion = 'Único' THEN '' ELSE ' ' || ta.TAM_Descripcion END,
                                 'precio',   dp.DPE_PrecioUnitario,
                                 'cantidad', dp.DPE_Cantidad)
                             ORDER BY dp.PRO_Codigo, dp.TAM_Codigo)
                        FROM DETALLES_PEDIDO dp
                        JOIN PRODUCTOS pr ON pr.PRO_Codigo = dp.PRO_Codigo
                        JOIN TAMANOS ta   ON ta.TAM_Codigo = dp.TAM_Codigo
                       WHERE dp.PED_Codigo = p.PED_Codigo))
      FROM PEDIDOS p
      JOIN VW_PEDIDOS_TOTALES t ON t.PED_Codigo = p.PED_Codigo
      LEFT JOIN DIRECCIONES d   ON d.DIR_Codigo = p.DIR_Codigo
      LEFT JOIN LATERAL (SELECT * FROM PAGOS x WHERE x.PED_Codigo = p.PED_Codigo
                          ORDER BY x.PAG_Codigo DESC LIMIT 1) g ON TRUE
      LEFT JOIN METODOS_PAGO m  ON m.MPA_Codigo = g.MPA_Codigo
     WHERE p.PED_Codigo = p_pedido;
$$;


ALTER FUNCTION "public"."fn_pedidos_json"("p_pedido" character) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."fn_factura_json"("p_factura" character) RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    SELECT jsonb_build_object(
               'codigo',   f.FAC_Codigo,
               'numero',   f.FAC_Establecimiento || '-' || f.FAC_PuntoEmision || '-' || f.FAC_Secuencial,
               'pedido',   p.PED_Numero,
               'cliente',  c.CLI_RazonSocial,
               'ident',    c.CLI_Identificacion,
               'fecha',    f.FAC_FechaEmision,
               'total',    t.PED_Total,
               'anulada',  f.FAC_FechaAnulacion)
      FROM FACTURAS f
      JOIN PEDIDOS p ON p.PED_Codigo = f.PED_Codigo
      JOIN CLIENTES c ON c.CLI_Codigo = f.CLI_Codigo
      JOIN VW_PEDIDOS_TOTALES t ON t.PED_Codigo = f.PED_Codigo
     WHERE f.FAC_Codigo = p_factura;
$$;


ALTER FUNCTION "public"."fn_factura_json"("p_factura" character) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."fn_empleado_json"("p_empleado" character) RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    SELECT jsonb_build_object(
        'codigo',    e.EMP_Codigo,
        'nombre',    e.EMP_PrimerNombre || COALESCE(' ' || e.EMP_SegundoNombre, '') || ' ' || e.EMP_PrimerApellido || COALESCE(' ' || e.EMP_SegundoApellido, ''),
        'cedula',    e.EMP_Cedula,
        'cargo',     c.CAR_Nombre,
        'cargoCodigo', e.CAR_Codigo,
        'contrato',  CASE e.EMP_TipoContrato WHEN 'PER' THEN 'Permanente' WHEN 'TEM' THEN 'Temporal' WHEN 'TER' THEN 'Tercerizado' ELSE 'Servicios profesionales' END,
        'sueldo',    e.EMP_Sueldo,
        'correo',    e.EMP_Correo,
        'celular',   e.EMP_Celular,
        'ingreso',   e.EMP_FechaIngreso,
        'activo',    e.EMP_Activo,
        'cuentas',   COALESCE((SELECT jsonb_agg(jsonb_build_object('correo', u.USU_Correo, 'rol', r.ROL_Nombre, 'activa', u.USU_Activo) ORDER BY u.USU_Correo)
                                 FROM USUARIOS u JOIN ROLES r ON r.ROL_Codigo = u.ROL_Codigo
                                WHERE u.EMP_Codigo = e.EMP_Codigo), '[]'))
      FROM EMPLEADOS e JOIN CARGOS c ON c.CAR_Codigo = e.CAR_Codigo
     WHERE e.EMP_Codigo = p_empleado;
$$;


ALTER FUNCTION "public"."fn_empleado_json"("p_empleado" character) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."fn_admin_empleado_editar"("p_auth" "uuid", "p_empleado" "text", "p_datos" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $_$
DECLARE
    v_usu    CHAR(10);
    v_yo     CHAR(10);
    v_cargo  TEXT := NULLIF(btrim(COALESCE(p_datos->>'cargo', '')), '');
    v_sueldo NUMERIC;
    v_activo BOOLEAN;
BEGIN
    v_usu := FN_EXIGIR_PERMISO(p_auth, 'usuarios.gestionar');
    SELECT EMP_Codigo INTO v_yo FROM USUARIOS WHERE USU_Codigo = v_usu;
    IF NOT EXISTS (SELECT 1 FROM EMPLEADOS WHERE EMP_Codigo = p_empleado) THEN
        RAISE EXCEPTION 'Ese empleado no existe.' USING ERRCODE = '22023';
    END IF;
    IF v_cargo IS NOT NULL AND NOT EXISTS (SELECT 1 FROM CARGOS WHERE CAR_Codigo = v_cargo) THEN
        RAISE EXCEPTION 'Elige el cargo.' USING ERRCODE = '22023';
    END IF;
    IF p_datos ? 'sueldo' THEN
        IF COALESCE(p_datos->>'sueldo', '') !~ '^[0-9]{1,4}([.][0-9]{1,2})?$' OR (p_datos->>'sueldo')::NUMERIC <= 0 THEN
            RAISE EXCEPTION 'El sueldo tiene que ser mayor que 0 y menor que 10000, con hasta 2 decimales.' USING ERRCODE = '22023';
        END IF;
        v_sueldo := (p_datos->>'sueldo')::NUMERIC;
    END IF;
    IF p_datos ? 'activo' THEN
        IF jsonb_typeof(p_datos->'activo') <> 'boolean' THEN
            RAISE EXCEPTION 'Falta si el empleado sigue activo.' USING ERRCODE = '22023';
        END IF;
        v_activo := (p_datos->>'activo')::BOOLEAN;
        IF v_activo = FALSE AND p_empleado = v_yo THEN
            RAISE EXCEPTION 'No puedes darte de baja a ti mismo.' USING ERRCODE = '22023';
        END IF;
    END IF;
    UPDATE EMPLEADOS
       SET CAR_Codigo  = COALESCE(v_cargo, CAR_Codigo),
           EMP_Sueldo  = COALESCE(v_sueldo, EMP_Sueldo),
           EMP_Activo  = COALESCE(v_activo, EMP_Activo)
     WHERE EMP_Codigo = p_empleado;
    IF v_activo = FALSE THEN
        UPDATE USUARIOS SET ROL_Codigo = (SELECT ROL_Codigo FROM ROLES WHERE ROL_Nombre = 'Cliente'), EMP_Codigo = NULL
         WHERE EMP_Codigo = p_empleado;
    END IF;
    RETURN FN_EMPLEADO_JSON(p_empleado);
END;
$_$;


ALTER FUNCTION "public"."fn_admin_empleado_editar"("p_auth" "uuid", "p_empleado" "text", "p_datos" "jsonb") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."fn_proveedor_json"("p_proveedor" character) RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    SELECT jsonb_build_object(
        'codigo',         v.PVD_Codigo,
        'razonSocial',    v.PVD_RazonSocial,
        'tipo',           t.TID_Nombre,
        'identificacion', v.PVD_Identificacion,
        'correo',         v.PVD_Correo,
        'telefono',       v.PVD_Telefono,
        'celular',        v.PVD_Celular,
        'direccion',      v.PVD_Direccion,
        'canton',         c.CAN_Nombre,
        'activo',         v.PVD_Activo,
        'diasCredito',    v.PVD_DiasCredito,
        'materiales',     COALESCE((SELECT jsonb_agg(jsonb_build_object(
                                'codigo', m.MAT_Codigo, 'nombre', m.MAT_Nombre, 'unidad', u.UMI_Abreviatura,
                                'precio', pm.PMA_PrecioReferencia, 'dias', pm.PMA_DiasEntrega) ORDER BY m.MAT_Nombre)
                            FROM PROVEEDORES_MATERIALES pm
                            JOIN MATERIALES m      ON m.MAT_Codigo = pm.MAT_Codigo
                            JOIN UNIDADES_MEDIDA u ON u.UMI_Codigo = m.UMI_CodigoCompra
                           WHERE pm.PVD_Codigo = v.PVD_Codigo), '[]'))
      FROM PROVEEDORES v
      JOIN TIPOS_IDENTIFICACION t ON t.TID_Codigo = v.TID_Codigo
      JOIN CANTONES c             ON c.CAN_Codigo = v.CAN_Codigo
     WHERE v.PVD_Codigo = p_proveedor;
$$;


ALTER FUNCTION "public"."fn_proveedor_json"("p_proveedor" character) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."fn_receta_json"("p_producto" character, "p_tamano" character) RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    SELECT jsonb_build_object(
        'producto',  pt.PRO_Codigo,
        'tamano',    pt.TAM_Codigo,
        'nombre',    p.PRO_Nombre || CASE WHEN t.TAM_Descripcion = 'Único' THEN '' ELSE ' ' || t.TAM_Descripcion END,
        'categoria', c.CAT_Nombre,
        'lineas',    COALESCE((SELECT jsonb_agg(jsonb_build_object(
                            'material', r.MAT_Codigo, 'nombre', m.MAT_Nombre, 'cantidad', r.RCT_Cantidad,
                            'unidad', u.UMI_Abreviatura) ORDER BY m.MAT_Nombre)
                        FROM RECETAS r
                        JOIN MATERIALES m      ON m.MAT_Codigo = r.MAT_Codigo
                        JOIN UNIDADES_MEDIDA u ON u.UMI_Codigo = m.UMI_CodigoProduccion
                       WHERE r.PRO_Codigo = pt.PRO_Codigo AND r.TAM_Codigo = pt.TAM_Codigo), '[]'))
      FROM PRODUCTOS_TAMANOS pt
      JOIN PRODUCTOS p  ON p.PRO_Codigo = pt.PRO_Codigo
      JOIN TAMANOS t    ON t.TAM_Codigo = pt.TAM_Codigo
      JOIN CATEGORIAS c ON c.CAT_Codigo = p.CAT_Codigo
     WHERE pt.PRO_Codigo = p_producto AND pt.TAM_Codigo = p_tamano;
$$;


ALTER FUNCTION "public"."fn_receta_json"("p_producto" character, "p_tamano" character) OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."fn_admin_receta_guardar"("p_auth" "uuid", "p_producto" "text", "p_tamano" "text", "p_lineas" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $_$
DECLARE
    v_categoria TEXT;
    v_con       BOOLEAN;
    v_l         JSONB;
    v_mat       TEXT;
    v_nombre    TEXT;
    v_cant      TEXT;
    v_vistos    TEXT[] := '{}';
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'recetas.gestionar');
    SELECT c.CAT_Nombre, c.CAT_ConReceta INTO v_categoria, v_con
      FROM PRODUCTOS_TAMANOS pt
      JOIN PRODUCTOS p  ON p.PRO_Codigo = pt.PRO_Codigo
      JOIN CATEGORIAS c ON c.CAT_Codigo = p.CAT_Codigo
     WHERE pt.PRO_Codigo = p_producto AND pt.TAM_Codigo = p_tamano;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Ese producto no existe en ese tamaño.' USING ERRCODE = '22023';
    END IF;
    IF NOT v_con THEN
        RAISE EXCEPTION 'Las recetas de % no se editan aquí: solo las de las categorías de elaboración propia.', v_categoria USING ERRCODE = '22023';
    END IF;
    IF p_lineas IS NULL OR jsonb_typeof(p_lineas) <> 'array' OR jsonb_array_length(p_lineas) = 0 THEN
        RAISE EXCEPTION 'Una receta lleva al menos un material.' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_lineas) > 40 THEN
        RAISE EXCEPTION 'Una receta lleva hasta 40 materiales.' USING ERRCODE = '22023';
    END IF;

    DELETE FROM RECETAS WHERE PRO_Codigo = p_producto AND TAM_Codigo = p_tamano;
    FOR v_l IN SELECT jsonb_array_elements(p_lineas) LOOP
        v_mat := btrim(COALESCE(v_l->>'material', ''));
        v_nombre := NULL;
        SELECT MAT_Nombre INTO v_nombre FROM MATERIALES WHERE MAT_Codigo = v_mat AND MAT_Activo;
        IF v_nombre IS NULL THEN
            RAISE EXCEPTION 'Uno de los materiales no existe o está inactivo.' USING ERRCODE = '22023';
        END IF;
        IF v_mat = ANY (v_vistos) THEN
            RAISE EXCEPTION '% está dos veces en la receta.', v_nombre USING ERRCODE = '22023';
        END IF;
        v_vistos := v_vistos || v_mat;
        v_cant := btrim(COALESCE(v_l->>'cantidad', ''));
        IF v_cant !~ '^[0-9]{1,7}([.][0-9]{1,3})?$' OR v_cant::NUMERIC <= 0 OR v_cant::NUMERIC > 1000000 THEN
            RAISE EXCEPTION 'La cantidad de % va de más de 0 a 1000000 (hasta 3 decimales).', v_nombre USING ERRCODE = '22023';
        END IF;
        INSERT INTO RECETAS (PRO_Codigo, TAM_Codigo, MAT_Codigo, RCT_Cantidad) VALUES (p_producto, p_tamano, v_mat, v_cant::NUMERIC);
    END LOOP;
    RETURN FN_RECETA_JSON(p_producto, p_tamano);
END;
$_$;


ALTER FUNCTION "public"."fn_admin_receta_guardar"("p_auth" "uuid", "p_producto" "text", "p_tamano" "text", "p_lineas" "jsonb") OWNER TO "postgres";

DROP VIEW VW_EXISTENCIAS_PRODUCTOS;
CREATE OR REPLACE VIEW "public"."vw_existencias_productos" WITH ("security_invoker"='true') AS
 WITH "producido" AS (
         SELECT "vw_costo_produccion"."pro_codigo",
            "vw_costo_produccion"."tam_codigo",
            "sum"("vw_costo_produccion"."orp_cantidad") AS "cantidad",
            "sum"("vw_costo_produccion"."orp_costototal") AS "costo"
           FROM "public"."vw_costo_produccion"
          GROUP BY "vw_costo_produccion"."pro_codigo", "vw_costo_produccion"."tam_codigo"
        ), "vendido" AS (
         SELECT "d"."pro_codigo",
            "d"."tam_codigo",
            "sum"("d"."dpe_cantidad") AS "cantidad"
           FROM (("public"."detalles_pedido" "d"
             JOIN "public"."pedidos" "p_1" ON (("p_1"."ped_codigo" = "d"."ped_codigo")))
             JOIN "public"."estados_pedido" "e" ON (("e"."epe_codigo" = "p_1"."epe_codigo")))
          WHERE (("e"."epe_nombre")::"text" <> 'Cancelado'::"text")
          GROUP BY "d"."pro_codigo", "d"."tam_codigo"
        )
 SELECT "pt"."pro_codigo",
    "pt"."tam_codigo",
    "p"."pro_nombre",
    "t"."tam_descripcion",
    COALESCE("pr"."cantidad", (0)::bigint) AS "pta_producido",
    COALESCE("v"."cantidad", (0)::bigint) AS "pta_vendido",
    (COALESCE("pr"."cantidad", (0)::bigint) - COALESCE("v"."cantidad", (0)::bigint)) AS "pta_existencia",
    "round"(("pr"."costo" / ("pr"."cantidad")::numeric), 4) AS "pta_costopromedio",
    "pt"."pta_precio"
   FROM (((("public"."productos_tamanos" "pt"
     JOIN "public"."productos" "p" ON (("p"."pro_codigo" = "pt"."pro_codigo")))
     JOIN "public"."tamanos" "t" ON (("t"."tam_codigo" = "pt"."tam_codigo")))
     LEFT JOIN "producido" "pr" ON ((("pr"."pro_codigo" = "pt"."pro_codigo") AND ("pr"."tam_codigo" = "pt"."tam_codigo"))))
     LEFT JOIN "vendido" "v" ON ((("v"."pro_codigo" = "pt"."pro_codigo") AND ("v"."tam_codigo" = "pt"."tam_codigo"))));


ALTER VIEW "public"."vw_existencias_productos" OWNER TO "postgres";
GRANT ALL ON TABLE "public"."vw_existencias_productos" TO "anon";
GRANT ALL ON TABLE "public"."vw_existencias_productos" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_existencias_productos" TO "service_role";

CREATE OR REPLACE VIEW "public"."vw_kardex" WITH ("security_invoker"='true') AS
 WITH "movimientos" AS (
         SELECT "l_1"."mat_codigo",
            "l_1"."lma_codigo",
            "l_1"."lma_fechaingreso" AS "fecha",
                CASE
                    WHEN ("l_1"."rcp_codigo" IS NULL) THEN 'Inventario inicial'::"text"
                    ELSE 'Compra'::"text"
                END AS "tipo",
            COALESCE("l_1"."oco_codigo", "l_1"."lma_codigo") AS "documento",
            "l_1"."lma_cantidadinicial" AS "cantidad",
            "l_1"."lma_costounitario" AS "costo"
           FROM ("public"."lotes_material" "l_1"
             LEFT JOIN "public"."recepciones" "r" ON (("r"."rcp_codigo" = "l_1"."rcp_codigo")))
          WHERE (("r"."rcp_codigo" IS NULL) OR ("r"."rcp_estado" = 'REC'::"bpchar"))
        UNION ALL
         SELECT "l_1"."mat_codigo",
            "d"."lma_codigo",
            "a"."aju_fecha",
            'Ajuste'::"text",
            "a"."aju_codigo",
            "d"."daj_cantidad",
            "l_1"."lma_costounitario"
           FROM (("public"."detalles_ajuste" "d"
             JOIN "public"."ajustes_inventario" "a" ON (("a"."aju_codigo" = "d"."aju_codigo")))
             JOIN "public"."lotes_material" "l_1" ON (("l_1"."lma_codigo" = "d"."lma_codigo")))
          WHERE ("a"."aju_estado" = 'APR'::"bpchar")
        UNION ALL
         SELECT "l_1"."mat_codigo",
            "c"."lma_codigo",
            "o_1"."orp_fecha",
            'Producción'::"text",
            "o_1"."orp_codigo",
            (- "c"."cpr_cantidad"),
            "c"."cpr_costounitario"
           FROM (("public"."consumos_produccion" "c"
             JOIN "public"."ordenes_produccion" "o_1" ON (("o_1"."orp_codigo" = "c"."orp_codigo")))
             JOIN "public"."lotes_material" "l_1" ON (("l_1"."lma_codigo" = "c"."lma_codigo")))
        )
 SELECT "mv"."mat_codigo",
    "m"."mat_nombre",
    "mv"."fecha" AS "kar_fecha",
    "mv"."tipo" AS "kar_tipo",
    "mv"."documento" AS "kar_documento",
    "mv"."lma_codigo",
    "mv"."cantidad" AS "kar_cantidad",
    "mv"."costo" AS "kar_costounitario",
    "round"(("mv"."cantidad" * "mv"."costo"), 2) AS "kar_valor",
    "sum"("mv"."cantidad") OVER "w" AS "kar_saldo",
    "round"("sum"(("mv"."cantidad" * "mv"."costo")) OVER "w", 2) AS "kar_saldovalor",
    "mc"."mco_sigla",
    "u"."umi_abreviatura" AS "umi_produccion",
    "l"."oco_codigo",
    "l"."rcp_codigo",
    "o"."pvd_codigo",
    "p"."pvd_razonsocial"
   FROM (((((("movimientos" "mv"
     JOIN "public"."materiales" "m" ON (("m"."mat_codigo" = "mv"."mat_codigo")))
     JOIN "public"."metodos_costeo" "mc" ON (("mc"."mco_codigo" = "m"."mco_codigo")))
     JOIN "public"."unidades_medida" "u" ON (("u"."umi_codigo" = "m"."umi_codigoproduccion")))
     JOIN "public"."lotes_material" "l" ON (("l"."lma_codigo" = "mv"."lma_codigo")))
     LEFT JOIN "public"."ordenes_compra" "o" ON (("o"."oco_codigo" = "l"."oco_codigo")))
     LEFT JOIN "public"."proveedores" "p" ON (("p"."pvd_codigo" = "o"."pvd_codigo")))
  WINDOW "w" AS (PARTITION BY "mv"."mat_codigo" ORDER BY "mv"."fecha", "mv"."documento", "mv"."lma_codigo" ROWS UNBOUNDED PRECEDING);


ALTER VIEW "public"."vw_kardex" OWNER TO "postgres";

DROP TABLE GUARDADOS_CUENTA;
DROP TABLE AJUSTES_PRODUCTOS;
ALTER TABLE PEDIDOS DROP COLUMN CLI_Codigo;
ALTER TABLE FACTURAS DROP COLUMN FAC_MotivoAnulacion;
ALTER TABLE PRODUCTOS DROP COLUMN PRO_Reventa;
UPDATE CATEGORIAS SET CAT_ConReceta = (CAT_Slug = 'panes');
DELETE FROM CANTONES c WHERE c.PRV_Codigo = '17'
   AND NOT EXISTS (SELECT 1 FROM EMPLEADOS e WHERE e.CAN_Codigo = c.CAN_Codigo)
   AND NOT EXISTS (SELECT 1 FROM PROVEEDORES p WHERE p.CAN_Codigo = c.CAN_Codigo)
   AND NOT EXISTS (SELECT 1 FROM DIRECCIONES d WHERE d.CAN_Codigo = c.CAN_Codigo);
DELETE FROM TIPOS_MATERIAL t WHERE t.TMA_Nombre IN ('Carnes y embutidos', 'Agua')
   AND NOT EXISTS (SELECT 1 FROM MATERIALES m WHERE m.TMA_Codigo = t.TMA_Codigo);
