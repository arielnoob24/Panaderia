-- =====================================================================
-- REVERSA de supabase/migrations/20261207120000_inventario_compras_pagos_kardex.sql
--
-- No es una migración (por eso no está en supabase/migrations/): se corre a
-- mano. Deja el esquema public como estaba antes (lo comprueba
-- supabase/pruebas-locales/inventario.mjs con pg_dump). Lo que se pierde:
-- las órdenes de pago y las unidades nuevas. No corre si ya se registró un
-- abono (es dinero pagado) o si un material usa una unidad nueva.
-- Las recepciones recibidas mientras estuvo aplicada conservan su asiento
-- (origen COM, referencia la recepción): sigue siendo correcto.
--
-- Si la migración se aplicó con el CLI, después de correr esto:
--   npx supabase migration repair --status reverted 20261207120000
-- =====================================================================

BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM ABONOS) THEN
        RAISE EXCEPTION 'Ya hay abonos registrados: la reversa no borra pagos';
    END IF;
END $$;

DROP TRIGGER IF EXISTS TG_RECEPCIONES_RECIBIR ON RECEPCIONES;
DROP TRIGGER IF EXISTS TG_MATERIALES_UNIDADES ON MATERIALES;
DROP TRIGGER IF EXISTS TG_UNIDADES_MEDIDA_BASE ON UNIDADES_MEDIDA;

DROP FUNCTION FN_ADMIN_ABONO_CREAR(UUID, TEXT, JSONB);
DROP FUNCTION FN_ADMIN_PAGOS(UUID);
DROP FUNCTION FN_ORDEN_PAGO_JSON(CHAR);
DROP FUNCTION FN_ADMIN_KARDEX_FILTRAR(UUID, JSONB);
DROP FUNCTION FN_ADMIN_UNIDAD_CREAR(UUID, JSONB);
DROP FUNCTION FN_ADMIN_METODO_POR_TIPO(UUID, TEXT, TEXT);
DROP FUNCTION FN_ADMIN_MATERIAL_GUARDAR(UUID, TEXT, JSONB);
DROP FUNCTION FN_ADMIN_MATERIALES(UUID);
DROP FUNCTION FN_MATERIAL_JSON(CHAR);
DROP FUNCTION FN_ADMIN_RECETA_GUARDAR(UUID, TEXT, TEXT, JSONB);
DROP FUNCTION FN_ADMIN_RECETAS(UUID);
DROP FUNCTION FN_RECETA_JSON(CHAR, CHAR);
DROP FUNCTION FN_ADMIN_RECEPCION_CANCELAR(UUID, TEXT, TEXT);
DROP FUNCTION FN_ADMIN_PROVEEDOR_CONDICIONES(UUID, TEXT, INTEGER);
DROP FUNCTION FN_RECEPCIONES_RECIBIR();
DROP FUNCTION FN_MATERIALES_UNIDADES();
DROP FUNCTION FN_UNIDADES_MEDIDA_BASE();

-- Las funciones como estaban (texto de bd/BD_EL_TRADICIONAL.sql).
CREATE OR REPLACE FUNCTION FN_ORDENES_COMPRA_APROBAR()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
    v_subtotal NUMERIC(12,2);
    v_iva      NUMERIC(12,2);
    v_asiento  CHAR(10);
BEGIN
    IF NEW.OCO_Estado <> 'APR' OR OLD.OCO_Estado = 'APR' THEN
        RETURN NULL;
    END IF;
    SELECT OCO_Subtotal, OCO_Iva INTO v_subtotal, v_iva
      FROM VW_ORDENES_COMPRA_TOTALES
     WHERE OCO_Codigo = NEW.OCO_Codigo;
    IF v_subtotal = 0 THEN
        RAISE EXCEPTION 'La orden de compra % no tiene materiales', NEW.OCO_Codigo;
    END IF;

    INSERT INTO RECEPCIONES (OCO_Codigo) VALUES (NEW.OCO_Codigo);

    v_asiento := FN_ASIENTO_NUEVO('COM', NEW.OCO_Codigo, 'Compra de materiales, orden ' || NEW.OCO_Codigo);
    PERFORM FN_ASIENTO_LINEA(v_asiento, '1.1.03.01', v_subtotal, 0);
    PERFORM FN_ASIENTO_LINEA(v_asiento, '1.1.04.01', v_iva, 0);
    PERFORM FN_ASIENTO_LINEA(v_asiento, '2.1.01.01', 0, v_subtotal + v_iva);
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION FN_PROVEEDOR_JSON(p_proveedor CHAR(10))
RETURNS JSONB
LANGUAGE sql STABLE AS $$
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

CREATE OR REPLACE FUNCTION FN_ADMIN_PROVEEDOR_CREAR(p_auth UUID, p_datos JSONB)
RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
    v_tipo     TEXT := btrim(COALESCE(p_datos->>'tipo', ''));
    v_ident    TEXT := btrim(COALESCE(p_datos->>'identificacion', ''));
    v_razon    TEXT := btrim(COALESCE(p_datos->>'razonSocial', ''));
    v_correo   TEXT := lower(btrim(COALESCE(p_datos->>'correo', '')));
    v_telefono TEXT := NULLIF(btrim(COALESCE(p_datos->>'telefono', '')), '');
    v_celular  TEXT := NULLIF(btrim(COALESCE(p_datos->>'celular', '')), '');
    v_dir      TEXT := btrim(COALESCE(p_datos->>'direccion', ''));
    v_canton   TEXT := btrim(COALESCE(p_datos->>'canton', ''));
    v_codigo   CHAR(10);
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'compras.aprobar');
    IF v_razon = '' OR length(v_razon) > 150 THEN
        RAISE EXCEPTION 'Escribe el nombre o razón social (hasta 150 letras).' USING ERRCODE = '22023';
    END IF;
    IF v_tipo NOT IN ('04', '05') THEN
        RAISE EXCEPTION 'Elige si factura con RUC o con cédula.' USING ERRCODE = '22023';
    END IF;
    IF NOT FN_IDENTIFICACION_VALIDA(v_tipo, v_ident) THEN
        RAISE EXCEPTION 'La cédula o el RUC no es válido.' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM PROVEEDORES WHERE TID_Codigo = v_tipo AND PVD_Identificacion = v_ident) THEN
        RAISE EXCEPTION 'Ya hay un proveedor con esa cédula o RUC.' USING ERRCODE = '22023';
    END IF;
    IF v_correo !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' OR length(v_correo) > 254 THEN
        RAISE EXCEPTION 'El correo no es válido.' USING ERRCODE = '22023';
    END IF;
    IF v_celular IS NOT NULL AND v_celular !~ '^09[0-9]{8}$' THEN
        RAISE EXCEPTION 'El celular son 10 números y empieza con 09.' USING ERRCODE = '22023';
    END IF;
    IF v_telefono IS NOT NULL AND v_telefono !~ '^0[2-7][0-9]{7}$' THEN
        RAISE EXCEPTION 'El teléfono fijo son 9 números: 0, el código de provincia (2 a 7) y 7 cifras.' USING ERRCODE = '22023';
    END IF;
    IF v_dir = '' OR length(v_dir) > 200 THEN
        RAISE EXCEPTION 'Escribe la dirección (hasta 200 letras).' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM CANTONES WHERE CAN_Codigo = v_canton) THEN
        RAISE EXCEPTION 'Elige el cantón.' USING ERRCODE = '22023';
    END IF;
    INSERT INTO PROVEEDORES (TID_Codigo, CAN_Codigo, PVD_Identificacion, PVD_RazonSocial, PVD_Telefono, PVD_Celular, PVD_Correo, PVD_Direccion)
    VALUES (v_tipo, v_canton, v_ident, v_razon, v_telefono, v_celular, v_correo, v_dir)
    RETURNING PVD_Codigo INTO v_codigo;
    RETURN FN_PROVEEDOR_JSON(v_codigo);
END;
$$;

CREATE OR REPLACE FUNCTION FN_ORDEN_JSON(p_orden CHAR(10))
RETURNS JSONB
LANGUAGE sql STABLE AS $$
    SELECT jsonb_build_object(
        'codigo',          o.OCO_Codigo,
        'proveedorCodigo', o.PVD_Codigo,
        'proveedor',       t.PVD_RazonSocial,
        'fecha',           o.OCO_Fecha,
        'entrega',         o.OCO_FechaEntrega,
        'estado',          CASE o.OCO_Estado WHEN 'ABI' THEN 'Abierta' WHEN 'APR' THEN 'Aprobada' ELSE 'Anulada' END,
        'observacion',     o.OCO_Observacion,
        'subtotal',        t.OCO_Subtotal,
        'iva',             t.OCO_Iva,
        'total',           t.OCO_Total,
        'recepcion',       (SELECT jsonb_build_object('codigo', r.RCP_Codigo,
                                   'estado', CASE r.RCP_Estado WHEN 'PEN' THEN 'Pendiente' WHEN 'REC' THEN 'Recibida' ELSE 'Cancelada' END)
                              FROM RECEPCIONES r WHERE r.OCO_Codigo = o.OCO_Codigo
                             ORDER BY r.RCP_Fecha DESC LIMIT 1),
        'lineas',          COALESCE((SELECT jsonb_agg(jsonb_build_object(
                                'codigo', d.MAT_Codigo, 'nombre', m.MAT_Nombre, 'unidad', rc.UMI_Compra,
                                'cantidad', d.DOC_Cantidad, 'precio', d.DOC_PrecioUnitario, 'iva', d.DOC_PorcentajeIva,
                                'recibido', rc.DOC_Recibido) ORDER BY m.MAT_Nombre)
                              FROM DETALLES_ORDEN_COMPRA d
                              JOIN MATERIALES m ON m.MAT_Codigo = d.MAT_Codigo
                              JOIN VW_ORDENES_COMPRA_RECIBIDO rc ON rc.OCO_Codigo = d.OCO_Codigo AND rc.MAT_Codigo = d.MAT_Codigo
                             WHERE d.OCO_Codigo = o.OCO_Codigo), '[]'))
      FROM ORDENES_COMPRA o
      JOIN VW_ORDENES_COMPRA_TOTALES t ON t.OCO_Codigo = o.OCO_Codigo
     WHERE o.OCO_Codigo = p_orden;
$$;

CREATE OR REPLACE FUNCTION FN_ADMIN_ORDEN_CREAR(p_auth UUID, p_datos JSONB)
RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
    v_usu     CHAR(10);
    v_emp     CHAR(10);
    v_prov    TEXT := btrim(COALESCE(p_datos->>'proveedor', ''));
    v_obs     TEXT := NULLIF(btrim(COALESCE(p_datos->>'observacion', '')), '');
    v_entrega DATE;
    v_hoy     DATE := (now() AT TIME ZONE 'America/Guayaquil')::DATE;
    v_lineas  JSONB := p_datos->'lineas';
    v_l       JSONB;
    v_mat     TEXT;
    v_nombre  TEXT;
    v_vistos  TEXT[] := '{}';
    v_orden   CHAR(10);
BEGIN
    v_usu := FN_EXIGIR_PERMISO(p_auth, 'compras.aprobar');
    SELECT EMP_Codigo INTO v_emp FROM USUARIOS WHERE USU_Codigo = v_usu;
    IF v_emp IS NULL THEN
        RAISE EXCEPTION 'Tu cuenta no está ligada a un empleado, y una orden de compra lo necesita.' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM PROVEEDORES WHERE PVD_Codigo = v_prov AND PVD_Activo) THEN
        RAISE EXCEPTION 'Elige un proveedor activo.' USING ERRCODE = '22023';
    END IF;
    BEGIN
        v_entrega := (p_datos->>'entrega')::DATE;
    EXCEPTION WHEN OTHERS THEN
        v_entrega := NULL;
    END;
    IF v_entrega IS NULL OR v_entrega < v_hoy OR v_entrega > v_hoy + 365 THEN
        RAISE EXCEPTION 'La fecha de entrega va de hoy a un año.' USING ERRCODE = '22023';
    END IF;
    IF v_obs IS NOT NULL AND length(v_obs) > 250 THEN
        RAISE EXCEPTION 'La observación llega a 250 letras.' USING ERRCODE = '22023';
    END IF;
    IF v_lineas IS NULL OR jsonb_typeof(v_lineas) <> 'array' OR jsonb_array_length(v_lineas) = 0 THEN
        RAISE EXCEPTION 'Agrega al menos un material a la orden.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO ORDENES_COMPRA (PVD_Codigo, EMP_Codigo, OCO_FechaEntrega, OCO_Observacion)
    VALUES (v_prov, v_emp, v_entrega, v_obs)
    RETURNING OCO_Codigo INTO v_orden;

    FOR v_l IN SELECT jsonb_array_elements(v_lineas) LOOP
        v_mat := btrim(COALESCE(v_l->>'material', ''));
        SELECT MAT_Nombre INTO v_nombre FROM MATERIALES WHERE MAT_Codigo = v_mat;
        IF v_nombre IS NULL OR NOT EXISTS (SELECT 1 FROM PROVEEDORES_MATERIALES WHERE PVD_Codigo = v_prov AND MAT_Codigo = v_mat) THEN
            RAISE EXCEPTION 'Ese proveedor no vende uno de los materiales.' USING ERRCODE = '22023';
        END IF;
        IF v_mat = ANY (v_vistos) THEN
            RAISE EXCEPTION '% está dos veces en la orden.', v_nombre USING ERRCODE = '22023';
        END IF;
        v_vistos := v_vistos || v_mat;
        IF COALESCE(v_l->>'cantidad', '') !~ '^[0-9]{1,6}([.][0-9]{1,2})?$' OR (v_l->>'cantidad')::NUMERIC <= 0 THEN
            RAISE EXCEPTION 'La cantidad de % tiene que ser mayor que 0 (hasta 2 decimales).', v_nombre USING ERRCODE = '22023';
        END IF;
        INSERT INTO DETALLES_ORDEN_COMPRA (OCO_Codigo, MAT_Codigo, DOC_Cantidad)
        VALUES (v_orden, v_mat, (v_l->>'cantidad')::NUMERIC);
    END LOOP;
    RETURN FN_ORDEN_JSON(v_orden);
END;
$$;

CREATE OR REPLACE FUNCTION FN_ADMIN_PRODUCCION(p_auth UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_costos BOOLEAN;
BEGIN
    IF NOT FN_TIENE_PERMISO(p_auth, 'produccion.registrar') THEN
        RAISE EXCEPTION 'No tienes permiso para esto.' USING ERRCODE = '42501';
    END IF;
    v_costos := FN_TIENE_PERMISO(p_auth, 'reportes.ver');
    RETURN jsonb_build_object(
        'costos', v_costos,
        'ordenes', (SELECT COALESCE(jsonb_agg(x.j ORDER BY x.f DESC), '[]')
              FROM (SELECT o.ORP_Fecha AS f, jsonb_build_object(
                        'codigo',   o.ORP_Codigo,
                        'fecha',    o.ORP_Fecha,
                        'producto', p.PRO_Nombre,
                        'tamano',   t.TAM_Descripcion,
                        'cantidad', o.ORP_Cantidad,
                        'estado',   CASE o.ORP_Estado WHEN 'ABI' THEN 'Abierta' WHEN 'APR' THEN 'Producida' ELSE 'Anulada' END,
                        'hizo',     e.EMP_PrimerNombre || ' ' || e.EMP_PrimerApellido,
                        'costoTotal',    CASE WHEN v_costos THEN c.ORP_CostoTotal END,
                        'costoUnitario', CASE WHEN v_costos THEN c.ORP_CostoUnitario END) AS j
                      FROM ORDENES_PRODUCCION o
                      JOIN PRODUCTOS p  ON p.PRO_Codigo = o.PRO_Codigo
                      JOIN TAMANOS t    ON t.TAM_Codigo = o.TAM_Codigo
                      JOIN EMPLEADOS e  ON e.EMP_Codigo = o.EMP_Codigo
                      LEFT JOIN VW_COSTO_PRODUCCION c ON c.ORP_Codigo = o.ORP_Codigo
                     ORDER BY o.ORP_Fecha DESC LIMIT 50) x),
        'productos', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                        'producto', x.PRO_Codigo, 'tamano', x.TAM_Codigo,
                        'nombre', x.PRO_Nombre || CASE WHEN x.TAM_Descripcion = 'Único' THEN '' ELSE ' ' || x.TAM_Descripcion END)
                        ORDER BY x.PRO_Nombre, x.TAM_Codigo), '[]')
              FROM (SELECT DISTINCT r.PRO_Codigo, r.TAM_Codigo, p.PRO_Nombre, t.TAM_Descripcion
                      FROM RECETAS r
                      JOIN PRODUCTOS p ON p.PRO_Codigo = r.PRO_Codigo
                      JOIN TAMANOS t   ON t.TAM_Codigo = r.TAM_Codigo) x));
END;
$$;

CREATE OR REPLACE FUNCTION FN_ADMIN_PRODUCCION_REGISTRAR(p_auth UUID, p_producto TEXT, p_tamano TEXT, p_cantidad INTEGER)
RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
    v_usu   CHAR(10);
    v_emp   CHAR(10);
    v_orden CHAR(10);
BEGIN
    v_usu := FN_EXIGIR_PERMISO(p_auth, 'produccion.registrar');
    SELECT EMP_Codigo INTO v_emp FROM USUARIOS WHERE USU_Codigo = v_usu;
    IF v_emp IS NULL THEN
        RAISE EXCEPTION 'Tu cuenta no está ligada a un empleado, y registrar una tanda lo necesita.' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM RECETAS WHERE PRO_Codigo = p_producto AND TAM_Codigo = p_tamano) THEN
        RAISE EXCEPTION 'Ese producto no tiene receta.' USING ERRCODE = '22023';
    END IF;
    IF p_cantidad IS NULL OR p_cantidad < 1 OR p_cantidad > 9999 THEN
        RAISE EXCEPTION 'La cantidad va de 1 a 9999.' USING ERRCODE = '22023';
    END IF;
    BEGIN
        INSERT INTO ORDENES_PRODUCCION (PRO_Codigo, TAM_Codigo, EMP_Codigo, ORP_Cantidad)
        VALUES (p_producto, p_tamano, v_emp, p_cantidad)
        RETURNING ORP_Codigo INTO v_orden;
        UPDATE ORDENES_PRODUCCION SET ORP_Estado = 'APR' WHERE ORP_Codigo = v_orden;
    EXCEPTION WHEN raise_exception THEN
        RAISE EXCEPTION '%', SQLERRM USING ERRCODE = '22023';
    END;
    RETURN jsonb_build_object('codigo', v_orden);
END;
$$;

ALTER FUNCTION FN_ORDENES_COMPRA_APROBAR() SET search_path = public;
ALTER FUNCTION FN_PROVEEDOR_JSON(CHAR) SET search_path = public;
ALTER FUNCTION FN_ADMIN_PROVEEDOR_CREAR(UUID, JSONB) SET search_path = public;
ALTER FUNCTION FN_ORDEN_JSON(CHAR) SET search_path = public;
ALTER FUNCTION FN_ADMIN_ORDEN_CREAR(UUID, JSONB) SET search_path = public;
ALTER FUNCTION FN_ADMIN_PRODUCCION(UUID) SET search_path = public;
ALTER FUNCTION FN_ADMIN_PRODUCCION_REGISTRAR(UUID, TEXT, TEXT, INTEGER) SET search_path = public;

DROP FUNCTION FN_ADMIN_RECEPCION_CONFIRMAR(UUID, TEXT, JSONB, TEXT, BOOLEAN);
CREATE FUNCTION FN_ADMIN_RECEPCION_CONFIRMAR(p_auth UUID, p_recepcion TEXT, p_lineas JSONB, p_observacion TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
    v_usu    CHAR(10);
    v_emp    CHAR(10);
    v_orden  CHAR(10);
    v_estado CHAR(3);
    v_obs    TEXT := NULLIF(btrim(COALESCE(p_observacion, '')), '');
    v_hoy    DATE := (now() AT TIME ZONE 'America/Guayaquil')::DATE;
    v_l      JSONB;
    v_mat    TEXT;
    v_nombre TEXT;
    v_falta  NUMERIC;
    v_cant   NUMERIC;
    v_cad    DATE;
    v_per    BOOLEAN;
    v_dias   SMALLINT;
    v_vistos TEXT[] := '{}';
    v_hay    INTEGER := 0;
BEGIN
    v_usu := FN_EXIGIR_PERMISO(p_auth, 'bodega.recibir');
    SELECT EMP_Codigo INTO v_emp FROM USUARIOS WHERE USU_Codigo = v_usu;
    IF v_emp IS NULL THEN
        RAISE EXCEPTION 'Tu cuenta no está ligada a un empleado, y recibir una compra lo necesita.' USING ERRCODE = '22023';
    END IF;
    SELECT OCO_Codigo, RCP_Estado INTO v_orden, v_estado FROM RECEPCIONES WHERE RCP_Codigo = p_recepcion FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Esa recepción no existe.' USING ERRCODE = '22023';
    END IF;
    IF v_estado <> 'PEN' THEN
        RAISE EXCEPTION 'Esa recepción ya no está pendiente.' USING ERRCODE = '22023';
    END IF;
    IF v_obs IS NOT NULL AND length(v_obs) > 250 THEN
        RAISE EXCEPTION 'El motivo llega a 250 letras.' USING ERRCODE = '22023';
    END IF;
    IF p_lineas IS NULL OR jsonb_typeof(p_lineas) <> 'array' THEN
        RAISE EXCEPTION 'Faltan las cantidades recibidas.' USING ERRCODE = '22023';
    END IF;

    FOR v_l IN SELECT jsonb_array_elements(p_lineas) LOOP
        v_mat := btrim(COALESCE(v_l->>'material', ''));
        SELECT rc.MAT_Nombre, rc.DOC_Diferencia, m.MAT_Perecible, m.MAT_DiasVidaUtil
          INTO v_nombre, v_falta, v_per, v_dias
          FROM VW_ORDENES_COMPRA_RECIBIDO rc JOIN MATERIALES m ON m.MAT_Codigo = rc.MAT_Codigo
         WHERE rc.OCO_Codigo = v_orden AND rc.MAT_Codigo = v_mat;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'La orden no pidió uno de los materiales.' USING ERRCODE = '22023';
        END IF;
        IF v_mat = ANY (v_vistos) THEN
            RAISE EXCEPTION '% está dos veces.', v_nombre USING ERRCODE = '22023';
        END IF;
        v_vistos := v_vistos || v_mat;
        IF COALESCE(v_l->>'cantidad', '0') !~ '^[0-9]{1,6}([.][0-9]{1,2})?$' THEN
            RAISE EXCEPTION 'La cantidad de % no es válida (hasta 2 decimales).', v_nombre USING ERRCODE = '22023';
        END IF;
        v_cant := (v_l->>'cantidad')::NUMERIC;
        CONTINUE WHEN v_cant = 0;
        IF v_cant > v_falta THEN
            RAISE EXCEPTION 'De % no puede llegar más de lo que falta (%).', v_nombre, v_falta USING ERRCODE = '22023';
        END IF;
        BEGIN
            v_cad := NULLIF(btrim(COALESCE(v_l->>'caducidad', '')), '')::DATE;
        EXCEPTION WHEN OTHERS THEN
            RAISE EXCEPTION 'La fecha de caducidad de % no es válida.', v_nombre USING ERRCODE = '22023';
        END;
        IF v_cad IS NOT NULL AND v_cad < v_hoy THEN
            RAISE EXCEPTION 'La caducidad de % ya pasó.', v_nombre USING ERRCODE = '22023';
        END IF;
        IF v_per AND v_cad IS NULL AND v_dias IS NULL THEN
            RAISE EXCEPTION '% es perecible: pon su fecha de caducidad.', v_nombre USING ERRCODE = '22023';
        END IF;
        INSERT INTO LOTES_MATERIAL (MAT_Codigo, RCP_Codigo, OCO_Codigo, LMA_FechaCaducidad, LMA_CantidadRecibida)
        VALUES (v_mat, p_recepcion, v_orden, v_cad, v_cant);
        v_hay := v_hay + 1;
    END LOOP;

    IF v_hay = 0 THEN
        RAISE EXCEPTION 'Pon cuánto llegó de al menos un material.' USING ERRCODE = '22023';
    END IF;
    IF v_obs IS NULL AND EXISTS (
        SELECT 1 FROM DETALLES_ORDEN_COMPRA d
         WHERE d.OCO_Codigo = v_orden
           AND d.DOC_Cantidad > COALESCE((SELECT SUM(l.LMA_CantidadRecibida) FROM LOTES_MATERIAL l
                                           WHERE l.OCO_Codigo = d.OCO_Codigo AND l.MAT_Codigo = d.MAT_Codigo), 0)) THEN
        RAISE EXCEPTION 'Llegó menos de lo pedido: escribe el motivo.' USING ERRCODE = '22023';
    END IF;
    UPDATE RECEPCIONES SET EMP_Codigo = v_emp, RCP_Estado = 'REC', RCP_Fecha = now(), RCP_Observacion = v_obs
     WHERE RCP_Codigo = p_recepcion;
    RETURN jsonb_build_object('codigo', p_recepcion, 'orden', v_orden, 'lotes', v_hay);
END;
$$;

ALTER FUNCTION FN_ADMIN_RECEPCION_CONFIRMAR(UUID, TEXT, JSONB, TEXT) SET search_path = public;
REVOKE ALL ON FUNCTION FN_ADMIN_RECEPCION_CONFIRMAR(UUID, TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION FN_ADMIN_RECEPCION_CONFIRMAR(UUID, TEXT, JSONB, TEXT) TO service_role;

DROP VIEW VW_ORDENES_COMPRA_ESTADO;
DROP VIEW VW_ORDENES_PAGO;
DROP VIEW VW_KARDEX;
CREATE VIEW VW_KARDEX AS
WITH movimientos AS (
    SELECT l.MAT_Codigo, l.LMA_Codigo, l.LMA_FechaIngreso AS fecha,
           CASE WHEN l.RCP_Codigo IS NULL THEN 'Inventario inicial' ELSE 'Compra' END AS tipo,
           COALESCE(l.RCP_Codigo, l.LMA_Codigo) AS documento,
           l.LMA_CantidadInicial AS cantidad, l.LMA_CostoUnitario AS costo
      FROM LOTES_MATERIAL l
      LEFT JOIN RECEPCIONES r ON r.RCP_Codigo = l.RCP_Codigo
     WHERE r.RCP_Codigo IS NULL OR r.RCP_Estado = 'REC'
    UNION ALL
    SELECT l.MAT_Codigo, d.LMA_Codigo, a.AJU_Fecha, 'Ajuste', a.AJU_Codigo,
           d.DAJ_Cantidad, l.LMA_CostoUnitario
      FROM DETALLES_AJUSTE d
      JOIN AJUSTES_INVENTARIO a ON a.AJU_Codigo = d.AJU_Codigo
      JOIN LOTES_MATERIAL l     ON l.LMA_Codigo = d.LMA_Codigo
     WHERE a.AJU_Estado = 'APR'
    UNION ALL
    SELECT l.MAT_Codigo, c.LMA_Codigo, o.ORP_Fecha, 'Producción', o.ORP_Codigo,
           -c.CPR_Cantidad, c.CPR_CostoUnitario
      FROM CONSUMOS_PRODUCCION c
      JOIN ORDENES_PRODUCCION o ON o.ORP_Codigo = c.ORP_Codigo
      JOIN LOTES_MATERIAL l     ON l.LMA_Codigo = c.LMA_Codigo
)
SELECT mv.MAT_Codigo,
       m.MAT_Nombre,
       mv.fecha                          AS KAR_Fecha,
       mv.tipo                           AS KAR_Tipo,
       mv.documento                      AS KAR_Documento,
       mv.LMA_Codigo,
       mv.cantidad                       AS KAR_Cantidad,
       mv.costo                          AS KAR_CostoUnitario,
       ROUND(mv.cantidad * mv.costo, 2)  AS KAR_Valor,
       SUM(mv.cantidad) OVER (PARTITION BY mv.MAT_Codigo
                              ORDER BY mv.fecha, mv.documento, mv.LMA_Codigo
                              ROWS UNBOUNDED PRECEDING) AS KAR_Saldo
  FROM movimientos mv
  JOIN MATERIALES m ON m.MAT_Codigo = mv.MAT_Codigo;

ALTER VIEW VW_KARDEX SET (security_invoker = true);

-- Se llevan sus índices, triggers y secuencias (OWNED BY).
DROP TABLE ABONOS;
DROP TABLE ORDENES_PAGO;
DROP FUNCTION FN_ABONOS_ASIENTO();
DROP FUNCTION FN_ABONOS_REVISAR();

ALTER TABLE ASIENTOS DROP CONSTRAINT CK_ASIENTOS_Origen;
ALTER TABLE ASIENTOS ADD CONSTRAINT CK_ASIENTOS_Origen
    CHECK (ASI_Origen IN ('MAN', 'COM', 'INV', 'PRO', 'VEN', 'NOM'));

DELETE FROM ROLES_PERMISOS
 WHERE PER_Codigo IN (SELECT PER_Codigo FROM PERMISOS
                       WHERE PER_Nombre IN ('pagos.registrar', 'recetas.gestionar', 'materiales.gestionar'));
DELETE FROM PERMISOS WHERE PER_Nombre IN ('pagos.registrar', 'recetas.gestionar', 'materiales.gestionar');

ALTER TABLE PROVEEDORES DROP COLUMN PVD_DiasCredito;
ALTER TABLE CATEGORIAS DROP COLUMN CAT_ConReceta;
DROP INDEX UQ_MATERIALES_NombreSinMayusculas;

DELETE FROM UNIDADES_MEDIDA WHERE UMI_Abreviatura IN ('paq500', 'bot20');
ALTER TABLE UNIDADES_MEDIDA DROP COLUMN UMI_Contenido, DROP COLUMN UMI_CodigoBase;

COMMIT;
