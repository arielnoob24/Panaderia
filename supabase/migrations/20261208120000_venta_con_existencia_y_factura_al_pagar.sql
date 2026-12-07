-- =====================================================================
-- Venta con existencia, factura al pagar y lo que falta para vender
-- (8 de diciembre de 2026). La reversa está en supabase/reversas/.
--
--   1. Venta con existencia: un pedido se rechaza entero si de algún
--      producto no alcanza lo que hay (producido − vendido + ajustes). Se
--      comprueba con un candado, así dos pedidos a la vez no venden el
--      mismo pan. AJUSTES_PRODUCTOS registra los ajustes de existencia de
--      producto con su motivo; con él se ponen en 0 los negativos que
--      dejaron las ventas anteriores a esta regla.
--   2. Factura al pagar: el pedido guarda a nombre de quién va
--      (PEDIDOS.CLI_Codigo) y la factura se emite cuando queda Pagado (con
--      tarjeta, al registrarlo; en efectivo, al marcarlo Pagado o
--      Entregado). Al cancelarlo, su factura se anula. Las facturas de
--      pedidos sin pagar se anulan con su motivo (FAC_MotivoAnulacion).
--   3. Cantones de Pichincha; el cantón se cambia al editar un empleado o
--      un proveedor (FN_ADMIN_PROVEEDOR_EDITAR).
--   4. Recetas en Panes, Dulces y Bebidas frías elaboradas (la Avena
--      polaca). Las bebidas de reventa (PRO_Reventa) no tienen receta: solo
--      dicen qué botella comprada son (1 u de un material de reventa).
--   5. Tipos de insumo "Carnes y embutidos" y "Agua" (el agua potable de las recetas).
--   6. La canasta, la canasta predeterminada y los favoritos de cada cuenta
--      (GUARDADOS_CUENTA).
--   7. El correo de la factura se valida (antes se descartaba en silencio).
--   8. VW_KARDEX: el valor de cada movimiento con 4 decimales, para que las
--      filas de una tanda sumen lo que costó.
-- =====================================================================

DO $$
BEGIN
    IF to_regclass('public.ajustes_productos') IS NOT NULL THEN
        RAISE EXCEPTION 'Esta migración ya estaba aplicada (existe AJUSTES_PRODUCTOS)';
    END IF;
END $$;


-- ---- 1. Ajustes de existencia de productos -------------------------------------
CREATE SEQUENCE SEQ_AJUSTES_PRODUCTOS MAXVALUE 9999999;
CREATE TABLE AJUSTES_PRODUCTOS (
    APR_Codigo   CHAR(10)     NOT NULL DEFAULT 'APR' || LPAD(nextval('SEQ_AJUSTES_PRODUCTOS')::TEXT, 7, '0'),
    PRO_Codigo   CHAR(6)      NOT NULL,
    TAM_Codigo   CHAR(6)      NOT NULL,
    USU_Codigo   CHAR(10),
    APR_Fecha    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    APR_Cantidad INTEGER      NOT NULL,
    APR_Motivo   VARCHAR(200) NOT NULL,
    CONSTRAINT PK_AJUSTES_PRODUCTOS PRIMARY KEY (APR_Codigo),
    CONSTRAINT FK_AJUSTES_PRODUCTOS_PRODUCTO FOREIGN KEY (PRO_Codigo, TAM_Codigo)
        REFERENCES PRODUCTOS_TAMANOS (PRO_Codigo, TAM_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT FK_AJUSTES_PRODUCTOS_USUARIO FOREIGN KEY (USU_Codigo)
        REFERENCES USUARIOS (USU_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT CK_AJUSTES_PRODUCTOS_CODIGO CHECK (APR_Codigo ~ '^APR[0-9]{7}$'),
    CONSTRAINT CK_AJUSTES_PRODUCTOS_CANTIDAD CHECK (APR_Cantidad <> 0 AND abs(APR_Cantidad) <= 100000),
    CONSTRAINT CK_AJUSTES_PRODUCTOS_MOTIVO CHECK (btrim(APR_Motivo) <> '')
);
ALTER SEQUENCE SEQ_AJUSTES_PRODUCTOS OWNED BY AJUSTES_PRODUCTOS.APR_Codigo;
CREATE INDEX IX_AJUSTES_PRODUCTOS_PRODUCTO ON AJUSTES_PRODUCTOS (PRO_Codigo, TAM_Codigo);
CREATE TRIGGER TG_AJUSTES_PRODUCTOS_AUDITORIA AFTER INSERT OR UPDATE OR DELETE ON AJUSTES_PRODUCTOS
FOR EACH ROW EXECUTE FUNCTION FN_AUDITORIAS_REGISTRAR('apr_codigo');

-- Las mismas columnas de antes; la existencia ahora suma los ajustes, que
-- van en una columna nueva al final.
CREATE OR REPLACE VIEW VW_EXISTENCIAS_PRODUCTOS WITH (security_invoker = true) AS
WITH producido AS (
    SELECT PRO_Codigo, TAM_Codigo, sum(ORP_Cantidad) AS cantidad, sum(ORP_CostoTotal) AS costo
      FROM VW_COSTO_PRODUCCION
     GROUP BY PRO_Codigo, TAM_Codigo
), vendido AS (
    SELECT d.PRO_Codigo, d.TAM_Codigo, sum(d.DPE_Cantidad) AS cantidad
      FROM DETALLES_PEDIDO d
      JOIN PEDIDOS p        ON p.PED_Codigo = d.PED_Codigo
      JOIN ESTADOS_PEDIDO e ON e.EPE_Codigo = p.EPE_Codigo
     WHERE e.EPE_Nombre <> 'Cancelado'
     GROUP BY d.PRO_Codigo, d.TAM_Codigo
), ajustado AS (
    SELECT PRO_Codigo, TAM_Codigo, sum(APR_Cantidad) AS cantidad
      FROM AJUSTES_PRODUCTOS
     GROUP BY PRO_Codigo, TAM_Codigo
)
SELECT pt.PRO_Codigo,
       pt.TAM_Codigo,
       p.PRO_Nombre,
       t.TAM_Descripcion,
       COALESCE(pr.cantidad, 0::BIGINT) AS PTA_Producido,
       COALESCE(v.cantidad, 0::BIGINT)  AS PTA_Vendido,
       COALESCE(pr.cantidad, 0::BIGINT) - COALESCE(v.cantidad, 0::BIGINT) + COALESCE(a.cantidad, 0::BIGINT) AS PTA_Existencia,
       round(pr.costo / pr.cantidad::NUMERIC, 4) AS PTA_CostoPromedio,
       pt.PTA_Precio,
       COALESCE(a.cantidad, 0::BIGINT)  AS PTA_Ajustado
  FROM PRODUCTOS_TAMANOS pt
  JOIN PRODUCTOS p ON p.PRO_Codigo = pt.PRO_Codigo
  JOIN TAMANOS t   ON t.TAM_Codigo = pt.TAM_Codigo
  LEFT JOIN producido pr ON pr.PRO_Codigo = pt.PRO_Codigo AND pr.TAM_Codigo = pt.TAM_Codigo
  LEFT JOIN vendido v    ON v.PRO_Codigo  = pt.PRO_Codigo AND v.TAM_Codigo  = pt.TAM_Codigo
  LEFT JOIN ajustado a   ON a.PRO_Codigo  = pt.PRO_Codigo AND a.TAM_Codigo  = pt.TAM_Codigo;

-- Los negativos que dejaron las ventas anteriores a esta regla (se vendía sin
-- haber registrado la producción) quedan en 0, cada uno con su motivo.
INSERT INTO AJUSTES_PRODUCTOS (PRO_Codigo, TAM_Codigo, APR_Cantidad, APR_Motivo)
SELECT PRO_Codigo, TAM_Codigo, -PTA_Existencia,
       'Ventas anteriores al 8 de diciembre de 2026 sin producción registrada: la existencia vuelve a 0'
  FROM VW_EXISTENCIAS_PRODUCTOS
 WHERE PTA_Existencia < 0;

-- Lo que la tienda muestra: cuánto queda de cada producto y tamaño.
CREATE FUNCTION FN_TIENDA_EXISTENCIAS() RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
               'producto', PRO_Nombre, 'tamano', TAM_Descripcion, 'existencia', greatest(PTA_Existencia, 0))
             ORDER BY PRO_Codigo, TAM_Codigo), '[]')
      FROM VW_EXISTENCIAS_PRODUCTOS;
$$;

-- Ajustar la existencia de un producto (pan que se dañó, conteo físico):
-- nunca deja la existencia bajo 0.
CREATE FUNCTION FN_ADMIN_PRODUCTO_AJUSTAR(p_auth UUID, p_producto TEXT, p_tamano TEXT, p_cantidad INTEGER, p_motivo TEXT)
RETURNS JSONB LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_usu    CHAR(10);
    v_queda  BIGINT;
    v_motivo TEXT := btrim(COALESCE(p_motivo, ''));
BEGIN
    v_usu := FN_EXIGIR_PERMISO(p_auth, 'inventario.ajustar');
    IF NOT EXISTS (SELECT 1 FROM PRODUCTOS_TAMANOS WHERE PRO_Codigo = p_producto AND TAM_Codigo = p_tamano) THEN
        RAISE EXCEPTION 'Ese producto no existe en ese tamaño.' USING ERRCODE = '22023';
    END IF;
    IF p_cantidad IS NULL OR p_cantidad = 0 OR abs(p_cantidad) > 100000 THEN
        RAISE EXCEPTION 'La cantidad del ajuste es un entero distinto de 0 (hasta 100000).' USING ERRCODE = '22023';
    END IF;
    IF v_motivo = '' OR length(v_motivo) > 200 THEN
        RAISE EXCEPTION 'Escribe el motivo del ajuste (hasta 200 letras).' USING ERRCODE = '22023';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('EXISTENCIAS_PRODUCTOS'));
    INSERT INTO AJUSTES_PRODUCTOS (PRO_Codigo, TAM_Codigo, USU_Codigo, APR_Cantidad, APR_Motivo)
    VALUES (p_producto, p_tamano, v_usu, p_cantidad, v_motivo);
    SELECT PTA_Existencia INTO v_queda FROM VW_EXISTENCIAS_PRODUCTOS WHERE PRO_Codigo = p_producto AND TAM_Codigo = p_tamano;
    IF v_queda < 0 THEN
        RAISE EXCEPTION 'Solo quedan %: no se puede quitar más de lo que hay.', v_queda - p_cantidad USING ERRCODE = '22023';
    END IF;
    RETURN jsonb_build_object('producto', p_producto, 'tamano', p_tamano, 'existencia', v_queda);
END;
$$;


-- ---- 2. Factura al pagar ---------------------------------------------------------
ALTER TABLE PEDIDOS
    ADD COLUMN CLI_Codigo CHAR(10),
    ADD CONSTRAINT FK_PEDIDOS_CLIENTE FOREIGN KEY (CLI_Codigo)
        REFERENCES CLIENTES (CLI_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE PEDIDOS p
   SET CLI_Codigo = (SELECT f.CLI_Codigo FROM FACTURAS f WHERE f.PED_Codigo = p.PED_Codigo
                      ORDER BY f.FAC_FechaEmision DESC, f.FAC_Codigo DESC LIMIT 1);

ALTER TABLE FACTURAS
    ADD COLUMN FAC_MotivoAnulacion VARCHAR(200),
    ADD CONSTRAINT CK_FACTURAS_MOTIVO CHECK (FAC_MotivoAnulacion IS NULL
        OR (FAC_FechaAnulacion IS NOT NULL AND btrim(FAC_MotivoAnulacion) <> ''));

-- Emite la factura de un pedido si no tiene una vigente, a nombre de quien
-- se eligió al pedir (o consumidor final), y da el pago por aprobado.
CREATE FUNCTION FN_FACTURA_EMITIR(p_pedido CHAR(10)) RETURNS VOID
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM FACTURAS WHERE PED_Codigo = p_pedido AND FAC_FechaAnulacion IS NULL) THEN
        RETURN;
    END IF;
    INSERT INTO FACTURAS (PED_Codigo, CLI_Codigo)
    SELECT p.PED_Codigo,
           COALESCE(p.CLI_Codigo, (SELECT CLI_Codigo FROM CLIENTES WHERE TID_Codigo = '07' ORDER BY CLI_Codigo LIMIT 1))
      FROM PEDIDOS p WHERE p.PED_Codigo = p_pedido;
    UPDATE PAGOS SET PAG_Aprobado = TRUE WHERE PED_Codigo = p_pedido AND NOT PAG_Aprobado;
END;
$$;

-- Al cambiar el estado: Pagado o Entregado (en efectivo se cobra al
-- entregar) emiten la factura; Cancelado anula la vigente.
CREATE FUNCTION FN_PEDIDOS_FACTURA() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_estado TEXT;
BEGIN
    IF NEW.EPE_Codigo IS NOT DISTINCT FROM OLD.EPE_Codigo THEN
        RETURN NULL;
    END IF;
    SELECT EPE_Nombre INTO v_estado FROM ESTADOS_PEDIDO WHERE EPE_Codigo = NEW.EPE_Codigo;
    IF v_estado IN ('Pagado', 'Entregado') THEN
        PERFORM FN_FACTURA_EMITIR(NEW.PED_Codigo);
    ELSIF v_estado = 'Cancelado' THEN
        UPDATE FACTURAS SET FAC_FechaAnulacion = now(), FAC_MotivoAnulacion = 'Pedido cancelado'
         WHERE PED_Codigo = NEW.PED_Codigo AND FAC_FechaAnulacion IS NULL;
    END IF;
    RETURN NULL;
END;
$$;
CREATE TRIGGER TG_PEDIDOS_FACTURA AFTER UPDATE OF EPE_Codigo ON PEDIDOS
FOR EACH ROW EXECUTE FUNCTION FN_PEDIDOS_FACTURA();

-- Las facturas que se emitieron antes del pago, o de pedidos cancelados, se
-- anulan (no se borran): cada anulación deja su asiento contrario.
UPDATE FACTURAS f
   SET FAC_FechaAnulacion = greatest(now(), f.FAC_FechaEmision),
       FAC_MotivoAnulacion = CASE e.EPE_Nombre
           WHEN 'Cancelado' THEN 'Pedido cancelado'
           ELSE 'Emitida antes del pago: desde el 8 de diciembre de 2026 la factura se emite al pagar el pedido' END
  FROM PEDIDOS p JOIN ESTADOS_PEDIDO e ON e.EPE_Codigo = p.EPE_Codigo
 WHERE p.PED_Codigo = f.PED_Codigo
   AND f.FAC_FechaAnulacion IS NULL
   AND e.EPE_Nombre IN ('Pendiente de pago', 'Cancelado');

CREATE OR REPLACE FUNCTION FN_FACTURA_JSON(p_factura CHAR) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT jsonb_build_object(
               'codigo',   f.FAC_Codigo,
               'numero',   f.FAC_Establecimiento || '-' || f.FAC_PuntoEmision || '-' || f.FAC_Secuencial,
               'pedido',   p.PED_Numero,
               'cliente',  c.CLI_RazonSocial,
               'ident',    c.CLI_Identificacion,
               'fecha',    f.FAC_FechaEmision,
               'total',    t.PED_Total,
               'anulada',  f.FAC_FechaAnulacion,
               'motivo',   f.FAC_MotivoAnulacion)
      FROM FACTURAS f
      JOIN PEDIDOS p ON p.PED_Codigo = f.PED_Codigo
      JOIN CLIENTES c ON c.CLI_Codigo = f.CLI_Codigo
      JOIN VW_PEDIDOS_TOTALES t ON t.PED_Codigo = f.PED_Codigo
     WHERE f.FAC_Codigo = p_factura;
$$;

-- Anular ahora pide el motivo.
DROP FUNCTION FN_ADMIN_FACTURA_ANULAR(UUID, TEXT);
CREATE FUNCTION FN_ADMIN_FACTURA_ANULAR(p_auth UUID, p_factura TEXT, p_motivo TEXT)
RETURNS JSONB LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_anulada TIMESTAMPTZ;
    v_motivo  TEXT := btrim(COALESCE(p_motivo, ''));
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'facturas.anular');
    SELECT FAC_FechaAnulacion INTO v_anulada FROM FACTURAS WHERE FAC_Codigo = p_factura;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Esa factura no existe.' USING ERRCODE = '22023';
    ELSIF v_anulada IS NOT NULL THEN
        RAISE EXCEPTION 'Esa factura ya estaba anulada.' USING ERRCODE = '22023';
    ELSIF v_motivo = '' OR length(v_motivo) > 200 THEN
        RAISE EXCEPTION 'Escribe por qué se anula (hasta 200 letras).' USING ERRCODE = '22023';
    END IF;
    UPDATE FACTURAS SET FAC_FechaAnulacion = now(), FAC_MotivoAnulacion = v_motivo WHERE FAC_Codigo = p_factura;
    RETURN FN_FACTURA_JSON(p_factura);
END;
$$;

-- El pedido dice su factura vigente (o null: todavía sin pagar).
CREATE OR REPLACE FUNCTION FN_PEDIDOS_JSON(p_pedido CHAR) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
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
        'factura',   (SELECT f.FAC_Establecimiento || '-' || f.FAC_PuntoEmision || '-' || f.FAC_Secuencial
                        FROM FACTURAS f WHERE f.PED_Codigo = p.PED_Codigo AND f.FAC_FechaAnulacion IS NULL),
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

-- Registrar el pedido: lo de antes, más la existencia (con candado), el
-- correo de la factura validado y la factura solo si ya está pagado.
CREATE OR REPLACE FUNCTION FN_PEDIDOS_REGISTRAR(p_auth UUID, p_pedido JSONB) RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $_$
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
    v_faltan     TEXT;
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
    IF v_correo <> '' AND (v_correo !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' OR length(v_correo) > 254) THEN
        RAISE EXCEPTION 'El correo para la factura no es válido. Revísalo o déjalo en blanco.' USING ERRCODE = '22023';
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

    -- Un pedido a la vez mira la existencia: dos no venden el mismo pan.
    PERFORM pg_advisory_xact_lock(hashtext('EXISTENCIAS_PRODUCTOS'));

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

    -- Con este pedido ya contado, nada puede quedar bajo 0. Si algo no
    -- alcanza, se dice qué y cuánto queda, y no se guarda nada.
    SELECT string_agg(e.PRO_Nombre || CASE WHEN e.TAM_Descripcion = 'Único' THEN '' ELSE ' ' || e.TAM_Descripcion END
                      || CASE WHEN e.PTA_Existencia + q.cantidad <= 0 THEN ' (ya no queda)'
                              ELSE ' (quedan ' || (e.PTA_Existencia + q.cantidad) || ')' END,
                      ', ' ORDER BY e.PRO_Nombre)
      INTO v_faltan
      FROM (SELECT PRO_Codigo, TAM_Codigo, sum(DPE_Cantidad) AS cantidad
              FROM DETALLES_PEDIDO WHERE PED_Codigo = v_pedido GROUP BY PRO_Codigo, TAM_Codigo) q
      JOIN VW_EXISTENCIAS_PRODUCTOS e ON e.PRO_Codigo = q.PRO_Codigo AND e.TAM_Codigo = q.TAM_Codigo
     WHERE e.PTA_Existencia < 0;
    IF v_faltan IS NOT NULL THEN
        RAISE EXCEPTION 'No alcanza para tu pedido: %. Cambia la cantidad o quítalo de la canasta.', v_faltan
            USING ERRCODE = '22023';
    END IF;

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
                NULLIF(v_correo, ''),
                NULLIF(left(btrim(COALESCE(v_factura ->> 'direccion', '')), 200), ''))
        ON CONFLICT (TID_Codigo, CLI_Identificacion) DO UPDATE
           SET CLI_RazonSocial = EXCLUDED.CLI_RazonSocial,
               CLI_Correo      = COALESCE(EXCLUDED.CLI_Correo, CLIENTES.CLI_Correo),
               CLI_Direccion   = COALESCE(EXCLUDED.CLI_Direccion, CLIENTES.CLI_Direccion)
        RETURNING CLI_Codigo INTO v_cliente;
    ELSE
        SELECT CLI_Codigo INTO v_cliente FROM CLIENTES WHERE TID_Codigo = '07' ORDER BY CLI_Codigo LIMIT 1;
    END IF;
    UPDATE PEDIDOS SET CLI_Codigo = v_cliente WHERE PED_Codigo = v_pedido;
    -- Con tarjeta ya está pagado: la factura sale ahora. En efectivo, al cobrar.
    IF v_tarjeta THEN
        PERFORM FN_FACTURA_EMITIR(v_pedido);
    END IF;

    RETURN FN_PEDIDOS_JSON(v_pedido);
END;
$_$;


-- ---- 3. Cantones de Pichincha y cambiarlos al editar ----------------------------------
INSERT INTO CANTONES (CAN_Codigo, PRV_Codigo, CAN_Nombre) VALUES
    ('1701', '17', 'Quito'), ('1702', '17', 'Cayambe'), ('1703', '17', 'Mejía'),
    ('1704', '17', 'Pedro Moncayo'), ('1705', '17', 'Rumiñahui'), ('1706', '17', 'San Miguel de los Bancos'),
    ('1707', '17', 'Pedro Vicente Maldonado'), ('1708', '17', 'Puerto Quito')
ON CONFLICT (CAN_Codigo) DO NOTHING;

CREATE OR REPLACE FUNCTION FN_EMPLEADO_JSON(p_empleado CHAR) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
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
        'canton',    ca.CAN_Nombre,
        'cantonCodigo', e.CAN_Codigo,
        'cuentas',   COALESCE((SELECT jsonb_agg(jsonb_build_object('correo', u.USU_Correo, 'rol', r.ROL_Nombre, 'activa', u.USU_Activo) ORDER BY u.USU_Correo)
                                 FROM USUARIOS u JOIN ROLES r ON r.ROL_Codigo = u.ROL_Codigo
                                WHERE u.EMP_Codigo = e.EMP_Codigo), '[]'))
      FROM EMPLEADOS e
      JOIN CARGOS c    ON c.CAR_Codigo = e.CAR_Codigo
      JOIN CANTONES ca ON ca.CAN_Codigo = e.CAN_Codigo
     WHERE e.EMP_Codigo = p_empleado;
$$;

CREATE OR REPLACE FUNCTION FN_ADMIN_EMPLEADO_EDITAR(p_auth UUID, p_empleado TEXT, p_datos JSONB) RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $_$
DECLARE
    v_usu    CHAR(10);
    v_yo     CHAR(10);
    v_cargo  TEXT := NULLIF(btrim(COALESCE(p_datos->>'cargo', '')), '');
    v_canton TEXT := NULLIF(btrim(COALESCE(p_datos->>'canton', '')), '');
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
    IF v_canton IS NOT NULL AND NOT EXISTS (SELECT 1 FROM CANTONES WHERE CAN_Codigo = v_canton) THEN
        RAISE EXCEPTION 'Elige el cantón.' USING ERRCODE = '22023';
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
           CAN_Codigo  = COALESCE(v_canton, CAN_Codigo),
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

CREATE OR REPLACE FUNCTION FN_PROVEEDOR_JSON(p_proveedor CHAR) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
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
        'cantonCodigo',   v.CAN_Codigo,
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

-- Editar los datos de contacto de un proveedor (la cédula o el RUC no cambia:
-- es quien factura). Lo que no viene se queda como estaba.
CREATE FUNCTION FN_ADMIN_PROVEEDOR_EDITAR(p_auth UUID, p_proveedor TEXT, p_datos JSONB) RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $_$
DECLARE
    v_razon    TEXT := btrim(COALESCE(p_datos->>'razonSocial', ''));
    v_correo   TEXT := lower(btrim(COALESCE(p_datos->>'correo', '')));
    v_telefono TEXT := NULLIF(btrim(COALESCE(p_datos->>'telefono', '')), '');
    v_celular  TEXT := NULLIF(btrim(COALESCE(p_datos->>'celular', '')), '');
    v_dir      TEXT := btrim(COALESCE(p_datos->>'direccion', ''));
    v_canton   TEXT := btrim(COALESCE(p_datos->>'canton', ''));
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'compras.aprobar');
    IF NOT EXISTS (SELECT 1 FROM PROVEEDORES WHERE PVD_Codigo = p_proveedor) THEN
        RAISE EXCEPTION 'Ese proveedor no existe.' USING ERRCODE = '22023';
    END IF;
    IF p_datos ? 'razonSocial' AND (v_razon = '' OR length(v_razon) > 150) THEN
        RAISE EXCEPTION 'Escribe el nombre o razón social (hasta 150 letras).' USING ERRCODE = '22023';
    END IF;
    IF p_datos ? 'correo' AND (v_correo !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' OR length(v_correo) > 254) THEN
        RAISE EXCEPTION 'El correo no es válido.' USING ERRCODE = '22023';
    END IF;
    IF v_celular IS NOT NULL AND v_celular !~ '^09[0-9]{8}$' THEN
        RAISE EXCEPTION 'El celular son 10 números y empieza con 09.' USING ERRCODE = '22023';
    END IF;
    IF v_telefono IS NOT NULL AND v_telefono !~ '^0[2-7][0-9]{7}$' THEN
        RAISE EXCEPTION 'El teléfono fijo son 9 números: 0, el código de provincia (2 a 7) y 7 cifras.' USING ERRCODE = '22023';
    END IF;
    IF p_datos ? 'direccion' AND (v_dir = '' OR length(v_dir) > 200) THEN
        RAISE EXCEPTION 'Escribe la dirección (hasta 200 letras).' USING ERRCODE = '22023';
    END IF;
    IF p_datos ? 'canton' AND NOT EXISTS (SELECT 1 FROM CANTONES WHERE CAN_Codigo = v_canton) THEN
        RAISE EXCEPTION 'Elige el cantón.' USING ERRCODE = '22023';
    END IF;
    UPDATE PROVEEDORES
       SET PVD_RazonSocial = CASE WHEN p_datos ? 'razonSocial' THEN v_razon ELSE PVD_RazonSocial END,
           PVD_Correo      = CASE WHEN p_datos ? 'correo' THEN v_correo ELSE PVD_Correo END,
           PVD_Telefono    = CASE WHEN p_datos ? 'telefono' THEN v_telefono ELSE PVD_Telefono END,
           PVD_Celular     = CASE WHEN p_datos ? 'celular' THEN v_celular ELSE PVD_Celular END,
           PVD_Direccion   = CASE WHEN p_datos ? 'direccion' THEN v_dir ELSE PVD_Direccion END,
           CAN_Codigo      = CASE WHEN p_datos ? 'canton' THEN v_canton ELSE CAN_Codigo END
     WHERE PVD_Codigo = p_proveedor;
    RETURN FN_PROVEEDOR_JSON(p_proveedor);
END;
$_$;


-- ---- 4. Recetas de todo lo elaborado; las bebidas de reventa, solo su botella ----------
ALTER TABLE PRODUCTOS ADD COLUMN PRO_Reventa BOOLEAN NOT NULL DEFAULT FALSE;
-- Las bebidas frías que se compran hechas. La Avena polaca se prepara aquí.
UPDATE PRODUCTOS p SET PRO_Reventa = TRUE
  FROM CATEGORIAS c
 WHERE c.CAT_Codigo = p.CAT_Codigo AND c.CAT_Slug = 'bebidas-frias' AND p.PRO_Nombre <> 'Avena polaca';
UPDATE CATEGORIAS SET CAT_ConReceta = TRUE WHERE CAT_Slug IN ('panes', 'dulces', 'bebidas-frias');

CREATE OR REPLACE FUNCTION FN_RECETA_JSON(p_producto CHAR, p_tamano CHAR) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT jsonb_build_object(
        'producto',  pt.PRO_Codigo,
        'tamano',    pt.TAM_Codigo,
        'nombre',    p.PRO_Nombre || CASE WHEN t.TAM_Descripcion = 'Único' THEN '' ELSE ' ' || t.TAM_Descripcion END,
        'categoria', c.CAT_Nombre,
        'reventa',   p.PRO_Reventa,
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

CREATE OR REPLACE FUNCTION FN_ADMIN_RECETA_GUARDAR(p_auth UUID, p_producto TEXT, p_tamano TEXT, p_lineas JSONB) RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $_$
DECLARE
    v_categoria TEXT;
    v_con       BOOLEAN;
    v_reventa   BOOLEAN;
    v_l         JSONB;
    v_mat       TEXT;
    v_nombre    TEXT;
    v_tipo      TEXT;
    v_cant      TEXT;
    v_vistos    TEXT[] := '{}';
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'recetas.gestionar');
    SELECT c.CAT_Nombre, c.CAT_ConReceta, p.PRO_Reventa INTO v_categoria, v_con, v_reventa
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
    IF v_reventa AND jsonb_array_length(p_lineas) <> 1 THEN
        RAISE EXCEPTION 'Una bebida de reventa no tiene receta: elige solo la botella que se compra.' USING ERRCODE = '22023';
    END IF;

    DELETE FROM RECETAS WHERE PRO_Codigo = p_producto AND TAM_Codigo = p_tamano;
    FOR v_l IN SELECT jsonb_array_elements(p_lineas) LOOP
        v_mat := btrim(COALESCE(v_l->>'material', ''));
        v_nombre := NULL;
        SELECT m.MAT_Nombre, tm.TMA_Nombre INTO v_nombre, v_tipo
          FROM MATERIALES m JOIN TIPOS_MATERIAL tm ON tm.TMA_Codigo = m.TMA_Codigo
         WHERE m.MAT_Codigo = v_mat AND m.MAT_Activo;
        IF v_nombre IS NULL THEN
            RAISE EXCEPTION 'Uno de los materiales no existe o está inactivo.' USING ERRCODE = '22023';
        END IF;
        IF v_mat = ANY (v_vistos) THEN
            RAISE EXCEPTION '% está dos veces en la receta.', v_nombre USING ERRCODE = '22023';
        END IF;
        v_vistos := v_vistos || v_mat;
        v_cant := btrim(COALESCE(v_l->>'cantidad', ''));
        IF v_reventa THEN
            IF v_tipo <> 'Bebidas para reventa' THEN
                RAISE EXCEPTION 'Una bebida de reventa es la misma botella que se compra: elige un material de "Bebidas para reventa".' USING ERRCODE = '22023';
            END IF;
            v_cant := '1';
        ELSIF v_cant !~ '^[0-9]{1,7}([.][0-9]{1,3})?$' OR v_cant::NUMERIC <= 0 OR v_cant::NUMERIC > 1000000 THEN
            RAISE EXCEPTION 'La cantidad de % va de más de 0 a 1000000 (hasta 3 decimales).', v_nombre USING ERRCODE = '22023';
        END IF;
        INSERT INTO RECETAS (PRO_Codigo, TAM_Codigo, MAT_Codigo, RCT_Cantidad) VALUES (p_producto, p_tamano, v_mat, v_cant::NUMERIC);
    END LOOP;
    RETURN FN_RECETA_JSON(p_producto, p_tamano);
END;
$_$;


-- ---- 5. Tipo de insumo para carnes ----------------------------------------------------
INSERT INTO TIPOS_MATERIAL (TMA_Codigo, TMA_Nombre)
SELECT 'TMA' || LPAD((COALESCE(max(substr(TMA_Codigo, 4)::INTEGER), 0) + 1)::TEXT, 3, '0'), 'Carnes y embutidos'
  FROM TIPOS_MATERIAL
HAVING NOT EXISTS (SELECT 1 FROM TIPOS_MATERIAL WHERE TMA_Nombre = 'Carnes y embutidos');
INSERT INTO TIPOS_MATERIAL (TMA_Codigo, TMA_Nombre)
SELECT 'TMA' || LPAD((COALESCE(max(substr(TMA_Codigo, 4)::INTEGER), 0) + 1)::TEXT, 3, '0'), 'Agua'
  FROM TIPOS_MATERIAL
HAVING NOT EXISTS (SELECT 1 FROM TIPOS_MATERIAL WHERE TMA_Nombre = 'Agua');


-- ---- 6. Lo guardado de cada cuenta: canasta, canasta predeterminada, favoritos ---------
CREATE SEQUENCE SEQ_GUARDADOS_CUENTA MAXVALUE 9999999;
CREATE TABLE GUARDADOS_CUENTA (
    GCU_Codigo      CHAR(10)    NOT NULL DEFAULT 'GCU' || LPAD(nextval('SEQ_GUARDADOS_CUENTA')::TEXT, 7, '0'),
    USU_Codigo      CHAR(10)    NOT NULL,
    GCU_Tipo        CHAR(3)     NOT NULL,
    GCU_Datos       JSONB       NOT NULL,
    GCU_Actualizado TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT PK_GUARDADOS_CUENTA PRIMARY KEY (GCU_Codigo),
    CONSTRAINT FK_GUARDADOS_CUENTA_USUARIO FOREIGN KEY (USU_Codigo)
        REFERENCES USUARIOS (USU_Codigo) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT UQ_GUARDADOS_CUENTA_TIPO UNIQUE (USU_Codigo, GCU_Tipo),
    CONSTRAINT CK_GUARDADOS_CUENTA_CODIGO CHECK (GCU_Codigo ~ '^GCU[0-9]{7}$'),
    -- CAN: la canasta de ahora; PRE: la predeterminada; FAV: los favoritos.
    CONSTRAINT CK_GUARDADOS_CUENTA_TIPO CHECK (GCU_Tipo IN ('CAN', 'PRE', 'FAV')),
    CONSTRAINT CK_GUARDADOS_CUENTA_DATOS CHECK (jsonb_typeof(GCU_Datos) = 'array' AND pg_column_size(GCU_Datos) <= 20000)
);
ALTER SEQUENCE SEQ_GUARDADOS_CUENTA OWNED BY GUARDADOS_CUENTA.GCU_Codigo;

CREATE FUNCTION FN_CUENTA_GUARDADO(p_auth UUID) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT jsonb_build_object(
        'canasta',        COALESCE((SELECT g.GCU_Datos FROM GUARDADOS_CUENTA g WHERE g.USU_Codigo = u.USU_Codigo AND g.GCU_Tipo = 'CAN'), '[]'),
        'predeterminada', COALESCE((SELECT g.GCU_Datos FROM GUARDADOS_CUENTA g WHERE g.USU_Codigo = u.USU_Codigo AND g.GCU_Tipo = 'PRE'), '[]'),
        'favoritos',      COALESCE((SELECT g.GCU_Datos FROM GUARDADOS_CUENTA g WHERE g.USU_Codigo = u.USU_Codigo AND g.GCU_Tipo = 'FAV'), '[]'))
      FROM USUARIOS u WHERE u.USU_CodigoAuth = p_auth AND u.USU_Activo;
$$;

-- Guarda lo que venga ({ canasta?, predeterminada?, favoritos? }), revisado:
-- líneas { id, nombre, precio, cantidad 1–100 } hasta 60; favoritos, nombres
-- sin repetir hasta 50.
CREATE FUNCTION FN_CUENTA_GUARDAR(p_auth UUID, p_datos JSONB) RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_usuario CHAR(10);
    v_clave   TEXT;
    v_tipo    CHAR(3);
    v_valor   JSONB;
    v_limpio  JSONB;
BEGIN
    SELECT USU_Codigo INTO v_usuario FROM USUARIOS WHERE USU_CodigoAuth = p_auth AND USU_Activo;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inicia sesión otra vez.' USING ERRCODE = '42501';
    END IF;
    IF jsonb_typeof(p_datos) IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'No se entendió lo que había que guardar.' USING ERRCODE = '22023';
    END IF;
    FOREACH v_clave IN ARRAY ARRAY['canasta', 'predeterminada', 'favoritos'] LOOP
        CONTINUE WHEN NOT p_datos ? v_clave;
        v_valor := p_datos -> v_clave;
        IF jsonb_typeof(v_valor) IS DISTINCT FROM 'array' THEN
            RAISE EXCEPTION 'No se entendió lo que había que guardar.' USING ERRCODE = '22023';
        END IF;
        v_tipo := CASE v_clave WHEN 'canasta' THEN 'CAN' WHEN 'predeterminada' THEN 'PRE' ELSE 'FAV' END;
        IF v_tipo = 'FAV' THEN
            IF jsonb_array_length(v_valor) > 200 THEN
                RAISE EXCEPTION 'Hasta 50 favoritos.' USING ERRCODE = '22023';
            END IF;
            SELECT COALESCE(jsonb_agg(n ORDER BY primero), '[]') INTO v_limpio
              FROM (SELECT btrim(x) AS n, min(o) AS primero
                      FROM jsonb_array_elements(v_valor) WITH ORDINALITY AS e(j, o), LATERAL (SELECT j #>> '{}' AS x) t
                     WHERE jsonb_typeof(j) = 'string' AND btrim(x) <> '' AND length(x) <= 120
                     GROUP BY btrim(x)) f;
            IF jsonb_array_length(v_limpio) > 50 THEN
                RAISE EXCEPTION 'Hasta 50 favoritos.' USING ERRCODE = '22023';
            END IF;
        ELSE
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                       'id', left(l->>'id', 120), 'nombre', left(l->>'nombre', 120),
                       'precio', CASE WHEN l->>'precio' ~ '^[0-9]{1,4}([.][0-9]{1,2})?$' THEN (l->>'precio')::NUMERIC ELSE 0 END,
                       'cantidad', (l->>'cantidad')::INTEGER) ORDER BY o), '[]')
              INTO v_limpio
              FROM jsonb_array_elements(v_valor) WITH ORDINALITY AS e(l, o)
             WHERE jsonb_typeof(l) = 'object' AND btrim(COALESCE(l->>'id', '')) <> '' AND btrim(COALESCE(l->>'nombre', '')) <> ''
               AND l->>'cantidad' ~ '^[0-9]{1,3}$' AND (l->>'cantidad')::INTEGER BETWEEN 1 AND 100;
            IF jsonb_array_length(v_limpio) > 60 THEN
                RAISE EXCEPTION 'Una canasta lleva hasta 60 productos.' USING ERRCODE = '22023';
            END IF;
        END IF;
        INSERT INTO GUARDADOS_CUENTA (USU_Codigo, GCU_Tipo, GCU_Datos) VALUES (v_usuario, v_tipo, v_limpio)
        ON CONFLICT (USU_Codigo, GCU_Tipo) DO UPDATE SET GCU_Datos = EXCLUDED.GCU_Datos, GCU_Actualizado = now();
    END LOOP;
    RETURN FN_CUENTA_GUARDADO(p_auth);
END;
$$;


-- ---- 8. Kárdex: el valor de cada movimiento con 4 decimales ------------------------------
DO $$
DECLARE
    v_def TEXT := pg_get_viewdef('public.vw_kardex'::regclass);
BEGIN
    IF position('round((mv.cantidad * mv.costo), 2) AS kar_valor' IN v_def) = 0 THEN
        RAISE EXCEPTION 'VW_KARDEX no es la esperada: revisar la migración';
    END IF;
    EXECUTE 'CREATE OR REPLACE VIEW public.vw_kardex WITH (security_invoker = true) AS '
         || replace(v_def, 'round((mv.cantidad * mv.costo), 2) AS kar_valor', 'round((mv.cantidad * mv.costo), 4) AS kar_valor');
END $$;


-- ---- Permisos ------------------------------------------------------------------------------
ALTER TABLE AJUSTES_PRODUCTOS ENABLE ROW LEVEL SECURITY;
ALTER TABLE GUARDADOS_CUENTA ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE AJUSTES_PRODUCTOS, GUARDADOS_CUENTA FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE SEQ_AJUSTES_PRODUCTOS, SEQ_GUARDADOS_CUENTA FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE AJUSTES_PRODUCTOS TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE GUARDADOS_CUENTA TO service_role;
GRANT USAGE ON SEQUENCE SEQ_AJUSTES_PRODUCTOS, SEQ_GUARDADOS_CUENTA TO service_role;

REVOKE EXECUTE ON FUNCTION
    FN_TIENDA_EXISTENCIAS(), FN_ADMIN_PRODUCTO_AJUSTAR(UUID, TEXT, TEXT, INTEGER, TEXT),
    FN_FACTURA_EMITIR(CHAR), FN_PEDIDOS_FACTURA(), FN_ADMIN_FACTURA_ANULAR(UUID, TEXT, TEXT),
    FN_ADMIN_PROVEEDOR_EDITAR(UUID, TEXT, JSONB), FN_CUENTA_GUARDADO(UUID), FN_CUENTA_GUARDAR(UUID, JSONB)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
    FN_TIENDA_EXISTENCIAS(), FN_ADMIN_PRODUCTO_AJUSTAR(UUID, TEXT, TEXT, INTEGER, TEXT),
    FN_FACTURA_EMITIR(CHAR), FN_ADMIN_FACTURA_ANULAR(UUID, TEXT, TEXT),
    FN_ADMIN_PROVEEDOR_EDITAR(UUID, TEXT, JSONB), FN_CUENTA_GUARDADO(UUID), FN_CUENTA_GUARDAR(UUID, JSONB)
TO service_role;

-- ---- El inventario del panel lista también lo que solo tiene ajustes ----------------
-- Antes salía un producto si se había producido o vendido; uno con existencia
-- puesta por ajuste (sin tandas todavía) no salía y parecía en 0. Cada
-- producto trae además sus códigos (para ajustarlo desde el panel) y lo ajustado.
DO $$
DECLARE
    v_def TEXT := pg_get_functiondef('public.fn_admin_inventario(uuid)'::regprocedure);
    v_viejo CONSTANT TEXT := 'WHERE x.PTA_Producido > 0 OR x.PTA_Vendido > 0';
    v_nombre CONSTANT TEXT := $t$'nombre',     x.PRO_Nombre,$t$;
BEGIN
    IF position(v_viejo IN v_def) = 0 OR position(v_nombre IN v_def) = 0 THEN
        RAISE EXCEPTION 'FN_ADMIN_INVENTARIO no es la esperada: revisar la migración';
    END IF;
    v_def := replace(v_def, v_viejo, 'WHERE x.PTA_Producido > 0 OR x.PTA_Vendido > 0 OR x.PTA_Ajustado <> 0');
    EXECUTE replace(v_def, v_nombre,
        $t$'producto', x.PRO_Codigo, 'tamanoCodigo', x.TAM_Codigo, 'ajustado', x.PTA_Ajustado, 'nombre',     x.PRO_Nombre,$t$);
END $$;

-- ---- Las bebidas de reventa entran a la venta al recibir su compra ------------------
-- Una bebida de reventa no se hornea: su "receta" es 1 botella de un material
-- de reventa. Al recibir una compra de esa botella, la misma recepción
-- registra la tanda 1:1 (una orden de producción aprobada, por el empleado
-- que recibe), así que la bebida queda a la venta de una vez, con el costo de
-- su capa FIFO y su salida en el kárdex como todo lo demás. Si la botella es
-- de más de un producto (o de ninguno), no se adivina: se pasa desde Producción.
CREATE OR REPLACE FUNCTION FN_RECEPCIONES_REVENTA() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_l      RECORD;
    v_queda  INTEGER;
    v_tanda  INTEGER;
    v_orden  CHAR(10);
BEGIN
    IF NEW.RCP_Estado <> 'REC' OR OLD.RCP_Estado = 'REC' THEN
        RETURN NULL;
    END IF;
    FOR v_l IN
        SELECT r.PRO_Codigo, r.TAM_Codigo, floor(SUM(l.LMA_CantidadInicial) / r.RCT_Cantidad)::INTEGER AS unidades
          FROM LOTES_MATERIAL l
          JOIN RECETAS r ON r.MAT_Codigo = l.MAT_Codigo
          JOIN PRODUCTOS p ON p.PRO_Codigo = r.PRO_Codigo AND p.PRO_Reventa
         WHERE l.RCP_Codigo = NEW.RCP_Codigo
           AND (SELECT count(*) FROM RECETAS r2 JOIN PRODUCTOS p2 ON p2.PRO_Codigo = r2.PRO_Codigo AND p2.PRO_Reventa
                 WHERE r2.MAT_Codigo = l.MAT_Codigo) = 1
         GROUP BY r.PRO_Codigo, r.TAM_Codigo, r.RCT_Cantidad
    LOOP
        v_queda := v_l.unidades;
        WHILE v_queda > 0 LOOP
            v_tanda := LEAST(v_queda, 9999);
            INSERT INTO ORDENES_PRODUCCION (PRO_Codigo, TAM_Codigo, EMP_Codigo, ORP_Cantidad)
            VALUES (v_l.PRO_Codigo, v_l.TAM_Codigo, NEW.EMP_Codigo, v_tanda)
            RETURNING ORP_Codigo INTO v_orden;
            UPDATE ORDENES_PRODUCCION SET ORP_Estado = 'APR' WHERE ORP_Codigo = v_orden;
            v_queda := v_queda - v_tanda;
        END LOOP;
    END LOOP;
    RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION FN_RECEPCIONES_REVENTA() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER TG_RECEPCIONES_REVENTA
    AFTER UPDATE OF RCP_Estado ON RECEPCIONES
    FOR EACH ROW EXECUTE FUNCTION FN_RECEPCIONES_REVENTA();
