-- =====================================================================
-- Inventario por insumos, compras, órdenes de pago y kárdex (SRS del
-- 7 de diciembre de 2026). Lo que ya había (recetas, factor de conversión,
-- métodos de costeo, lotes, producción que consume lotes, kárdex,
-- proveedores, órdenes de compra y recepciones) se corrige o se completa:
--
--   1. Unidades con unidad base y contenido: el factor de un material sale
--      de sus unidades y se valida (kg -> g es 1000, no otra cosa).
--   2. Un perecible solo sale por FEFO o FIFO.
--   3. CAT_ConReceta: las categorías cuyas recetas se editan en el panel.
--   4. Condiciones de pago del proveedor (PVD_DiasCredito).
--   5. El asiento de compra pasa de la aprobación a la recepción, por lo
--      que llegó; y la recepción crea la orden de pago (ORDENES_PAGO), que
--      se paga con ABONOS (cada uno con su asiento).
--   6. Estado de la orden de compra como lo pide el SRS (Borrador, Emitida,
--      Recibida parcialmente, Recibida totalmente, Cancelada), calculado.
--   7. VW_KARDEX con la orden de compra, el proveedor, el método y el saldo
--      en valor.
--   8. Las funciones del panel para todo lo anterior.
--
-- No toca FN_ORDENES_PRODUCCION_APROBAR ni FN_CANTIDAD_TEXTO: no choca con
-- 20261124120000. La reversa está en supabase/reversas/.
-- =====================================================================

DO $$
BEGIN
    IF to_regclass('public.ordenes_pago') IS NOT NULL THEN
        RAISE EXCEPTION 'Esta migración ya estaba aplicada (existe ORDENES_PAGO)';
    END IF;
END $$;


-- ---- 1. Unidades: base y contenido ------------------------------------------
-- Una unidad base (g, ml, u) no tiene base y contiene 1. Las demás dicen
-- cuántas de su base traen: 1 kg = 1000 g, 1 paca de 12 = 12 u.
ALTER TABLE UNIDADES_MEDIDA
    ADD COLUMN UMI_CodigoBase CHAR(6),
    ADD COLUMN UMI_Contenido  NUMERIC(14,4) NOT NULL DEFAULT 1,
    ADD CONSTRAINT FK_UNIDADES_MEDIDA_BASE FOREIGN KEY (UMI_CodigoBase)
        REFERENCES UNIDADES_MEDIDA (UMI_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
    ADD CONSTRAINT CK_UNIDADES_MEDIDA_Contenido CHECK (UMI_Contenido > 0),
    ADD CONSTRAINT CK_UNIDADES_MEDIDA_Base CHECK (
        UMI_CodigoBase IS DISTINCT FROM UMI_Codigo AND (UMI_CodigoBase IS NOT NULL OR UMI_Contenido = 1));
CREATE INDEX IX_UNIDADES_MEDIDA_Base ON UNIDADES_MEDIDA (UMI_CodigoBase);

UPDATE UNIDADES_MEDIDA u
   SET UMI_CodigoBase = b.UMI_Codigo, UMI_Contenido = v.contenido
  FROM (VALUES ('kg', 'g', 1000), ('qq', 'g', 45359.2), ('saco', 'g', 50000), ('L', 'ml', 1000),
               ('cubeta', 'u', 30), ('paca12', 'u', 12), ('paca6', 'u', 6)) AS v (abreviatura, base, contenido)
  JOIN UNIDADES_MEDIDA b ON b.UMI_Abreviatura = v.base
 WHERE u.UMI_Abreviatura = v.abreviatura;

INSERT INTO UNIDADES_MEDIDA (UMI_Nombre, UMI_Abreviatura, UMI_CodigoBase, UMI_Contenido)
SELECT v.nombre, v.abreviatura, b.UMI_Codigo, v.contenido
  FROM (VALUES ('Paquete de 500 g', 'paq500', 'g', 500), ('Botellón de 20 L', 'bot20', 'ml', 20000)) AS v (nombre, abreviatura, base, contenido)
  JOIN UNIDADES_MEDIDA b ON b.UMI_Abreviatura = v.base
 WHERE NOT EXISTS (SELECT 1 FROM UNIDADES_MEDIDA x WHERE x.UMI_Abreviatura = v.abreviatura);

-- La base de una unidad es siempre una unidad base, y una unidad que ya
-- usan los materiales no cambia lo que contiene.
CREATE FUNCTION FN_UNIDADES_MEDIDA_BASE()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF NEW.UMI_CodigoBase IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM UNIDADES_MEDIDA WHERE UMI_Codigo = NEW.UMI_CodigoBase AND UMI_CodigoBase IS NOT NULL) THEN
            RAISE EXCEPTION 'Una unidad se define sobre una unidad base (g, ml o u)';
        END IF;
        IF EXISTS (SELECT 1 FROM UNIDADES_MEDIDA WHERE UMI_CodigoBase = NEW.UMI_Codigo) THEN
            RAISE EXCEPTION 'La unidad % es la base de otras y no puede dejar de serlo', NEW.UMI_Abreviatura;
        END IF;
    END IF;
    IF TG_OP = 'UPDATE'
       AND (NEW.UMI_CodigoBase IS DISTINCT FROM OLD.UMI_CodigoBase OR NEW.UMI_Contenido <> OLD.UMI_Contenido)
       AND EXISTS (SELECT 1 FROM MATERIALES
                    WHERE UMI_CodigoCompra = NEW.UMI_Codigo OR UMI_CodigoProduccion = NEW.UMI_Codigo) THEN
        RAISE EXCEPTION 'La unidad % ya la usan materiales: no se cambia lo que contiene', NEW.UMI_Abreviatura;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER TG_UNIDADES_MEDIDA_BASE
BEFORE INSERT OR UPDATE ON UNIDADES_MEDIDA
FOR EACH ROW EXECUTE FUNCTION FN_UNIDADES_MEDIDA_BASE();


-- ---- 2. Materiales: factor, método y nombre ---------------------------------
-- La unidad de producción es una unidad base. Si la de compra es de la
-- misma base, el factor sale solo (saco de 50 kg -> 50000 g); si no (se
-- compra por unidad y se usa en gramos), se escribe a mano. Un perecible
-- sale por FEFO o FIFO: LIFO o el promedio lo dejarían caducar en bodega.
-- Una unidad no cambia si ya hay lotes, recetas u órdenes en la vieja.
CREATE FUNCTION FN_MATERIALES_UNIDADES()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_produccion RECORD;
    v_compra     RECORD;
    v_metodo     TEXT;
BEGIN
    SELECT UMI_Abreviatura, UMI_CodigoBase INTO v_produccion
      FROM UNIDADES_MEDIDA WHERE UMI_Codigo = NEW.UMI_CodigoProduccion;
    IF v_produccion.UMI_CodigoBase IS NOT NULL THEN
        RAISE EXCEPTION 'La unidad de producción de % tiene que ser g, ml o u, no %', NEW.MAT_Nombre, v_produccion.UMI_Abreviatura;
    END IF;
    SELECT UMI_Abreviatura, UMI_CodigoBase, UMI_Contenido INTO v_compra
      FROM UNIDADES_MEDIDA WHERE UMI_Codigo = NEW.UMI_CodigoCompra;
    IF NEW.UMI_CodigoCompra = NEW.UMI_CodigoProduccion THEN
        NEW.MAT_FactorConversion := 1;
    ELSIF v_compra.UMI_CodigoBase = NEW.UMI_CodigoProduccion THEN
        NEW.MAT_FactorConversion := v_compra.UMI_Contenido;
    END IF;

    SELECT MCO_Sigla INTO v_metodo FROM METODOS_COSTEO WHERE MCO_Codigo = NEW.MCO_Codigo;
    IF NEW.MAT_Perecible AND v_metodo NOT IN ('FEFO', 'FIFO') THEN
        RAISE EXCEPTION '% es perecible: sale por FEFO o FIFO, no por %', NEW.MAT_Nombre, v_metodo;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.UMI_CodigoProduccion <> OLD.UMI_CodigoProduccion
           AND (EXISTS (SELECT 1 FROM LOTES_MATERIAL WHERE MAT_Codigo = NEW.MAT_Codigo)
                OR EXISTS (SELECT 1 FROM RECETAS WHERE MAT_Codigo = NEW.MAT_Codigo)) THEN
            RAISE EXCEPTION '% ya tiene lotes o recetas en %: su unidad de producción no cambia', NEW.MAT_Nombre, v_produccion.UMI_Abreviatura;
        END IF;
        IF NEW.UMI_CodigoCompra <> OLD.UMI_CodigoCompra OR NEW.MAT_FactorConversion <> OLD.MAT_FactorConversion THEN
            IF EXISTS (SELECT 1
                         FROM DETALLES_ORDEN_COMPRA d
                         JOIN ORDENES_COMPRA o ON o.OCO_Codigo = d.OCO_Codigo
                        WHERE d.MAT_Codigo = NEW.MAT_Codigo
                          AND (o.OCO_Estado = 'ABI'
                               OR EXISTS (SELECT 1 FROM RECEPCIONES r
                                           WHERE r.OCO_Codigo = o.OCO_Codigo AND r.RCP_Estado = 'PEN'))) THEN
                RAISE EXCEPTION '% está en una orden de compra abierta o por recibir: su unidad de compra no cambia hasta que se cierre', NEW.MAT_Nombre;
            END IF;
            IF EXISTS (SELECT 1 FROM PROVEEDORES_MATERIALES WHERE MAT_Codigo = NEW.MAT_Codigo) THEN
                RAISE EXCEPTION 'Los proveedores tienen el precio de % por la unidad vieja: quítalo de lo que vende cada uno antes de cambiarla', NEW.MAT_Nombre;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER TG_MATERIALES_UNIDADES
BEFORE INSERT OR UPDATE ON MATERIALES
FOR EACH ROW EXECUTE FUNCTION FN_MATERIALES_UNIDADES();

-- "Harina de trigo" y "Harina de Trigo" serían el mismo material dos veces.
CREATE UNIQUE INDEX UQ_MATERIALES_NombreSinMayusculas ON MATERIALES (lower(MAT_Nombre));


-- ---- 3 y 4. Categorías con receta y condiciones de pago ---------------------
-- El SRS pide editar las recetas solo de la categoría Pan. Dulces y la
-- Avena polaca también son de elaboración propia: se agregan con un UPDATE
-- cuando el negocio lo decida.
ALTER TABLE CATEGORIAS ADD COLUMN CAT_ConReceta BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE CATEGORIAS SET CAT_ConReceta = TRUE WHERE CAT_Slug = 'panes';

-- 0 es de contado; si no, los días de crédito para pagar desde que llega.
ALTER TABLE PROVEEDORES
    ADD COLUMN PVD_DiasCredito SMALLINT NOT NULL DEFAULT 0,
    ADD CONSTRAINT CK_PROVEEDORES_DiasCredito CHECK (PVD_DiasCredito BETWEEN 0 AND 365);


-- ---- 5. Órdenes de pago y abonos --------------------------------------------
ALTER TABLE ASIENTOS DROP CONSTRAINT CK_ASIENTOS_Origen;
ALTER TABLE ASIENTOS ADD CONSTRAINT CK_ASIENTOS_Origen
    CHECK (ASI_Origen IN ('MAN', 'COM', 'INV', 'PRO', 'VEN', 'NOM', 'PAG'));

-- La cuenta por pagar que deja cada recepción recibida, por lo que llegó
-- con su IVA (si llegó todo, el total de la orden). Lo que vale, lo pagado,
-- el saldo y el estado (Pendiente, Parcial, Pagado) no se guardan: salen
-- de los lotes y los abonos (VW_ORDENES_PAGO). Una vez creada no cambia.
CREATE SEQUENCE SEQ_ORDENES_PAGO MAXVALUE 9999999;
CREATE TABLE ORDENES_PAGO (
    OPA_Codigo           CHAR(10)    NOT NULL DEFAULT 'OPA' || LPAD(nextval('SEQ_ORDENES_PAGO')::TEXT, 7, '0'),
    RCP_Codigo           CHAR(10)    NOT NULL,
    OCO_Codigo           CHAR(10)    NOT NULL,
    OPA_Fecha            TIMESTAMPTZ NOT NULL DEFAULT now(),
    OPA_FechaVencimiento DATE        NOT NULL,
    CONSTRAINT PK_ORDENES_PAGO PRIMARY KEY (OPA_Codigo),
    CONSTRAINT FK_ORDENES_PAGO_RECEPCIONES FOREIGN KEY (RCP_Codigo, OCO_Codigo)
        REFERENCES RECEPCIONES (RCP_Codigo, OCO_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT CK_ORDENES_PAGO_Codigo CHECK (OPA_Codigo ~ '^OPA[0-9]{7}$'),
    CONSTRAINT CK_ORDENES_PAGO_Vencimiento CHECK (
        OPA_FechaVencimiento >= (OPA_Fecha AT TIME ZONE 'America/Guayaquil')::DATE)
);
ALTER SEQUENCE SEQ_ORDENES_PAGO OWNED BY ORDENES_PAGO.OPA_Codigo;
CREATE INDEX IX_ORDENES_PAGO_Recepcion ON ORDENES_PAGO (RCP_Codigo, OCO_Codigo);
CREATE INDEX IX_ORDENES_PAGO_Orden ON ORDENES_PAGO (OCO_Codigo);

-- Lo que se paga de una orden de pago, desde caja o bancos. No se cambia ni
-- se borra: un error se corrige con un asiento manual.
CREATE SEQUENCE SEQ_ABONOS MAXVALUE 9999999;
CREATE TABLE ABONOS (
    ABO_Codigo     CHAR(10)      NOT NULL DEFAULT 'ABO' || LPAD(nextval('SEQ_ABONOS')::TEXT, 7, '0'),
    OPA_Codigo     CHAR(10)      NOT NULL,
    EMP_Codigo     CHAR(10)      NOT NULL,   -- quien paga
    CUE_Codigo     CHAR(6)       NOT NULL,   -- de dónde sale: caja o bancos
    ABO_Fecha      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    ABO_Monto      NUMERIC(12,2) NOT NULL,
    ABO_Referencia VARCHAR(60),              -- número de transferencia o de cheque
    CONSTRAINT PK_ABONOS PRIMARY KEY (ABO_Codigo),
    CONSTRAINT FK_ABONOS_ORDENES_PAGO FOREIGN KEY (OPA_Codigo)
        REFERENCES ORDENES_PAGO (OPA_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT FK_ABONOS_EMPLEADOS FOREIGN KEY (EMP_Codigo)
        REFERENCES EMPLEADOS (EMP_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT FK_ABONOS_CUENTAS_CONTABLES FOREIGN KEY (CUE_Codigo)
        REFERENCES CUENTAS_CONTABLES (CUE_Codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT CK_ABONOS_Codigo CHECK (ABO_Codigo ~ '^ABO[0-9]{7}$'),
    CONSTRAINT CK_ABONOS_Monto CHECK (ABO_Monto > 0),
    CONSTRAINT CK_ABONOS_Referencia CHECK (btrim(ABO_Referencia) <> '')
);
ALTER SEQUENCE SEQ_ABONOS OWNED BY ABONOS.ABO_Codigo;
CREATE INDEX IX_ABONOS_Orden ON ABONOS (OPA_Codigo);
CREATE INDEX IX_ABONOS_Empleado ON ABONOS (EMP_Codigo);
CREATE INDEX IX_ABONOS_Cuenta ON ABONOS (CUE_Codigo);

CREATE TRIGGER TG_ORDENES_PAGO_FIJO BEFORE UPDATE OR DELETE ON ORDENES_PAGO
FOR EACH ROW EXECUTE FUNCTION FN_REGISTRO_FIJO();
CREATE TRIGGER TG_ABONOS_FIJO BEFORE UPDATE OR DELETE ON ABONOS
FOR EACH ROW EXECUTE FUNCTION FN_REGISTRO_FIJO();
CREATE TRIGGER TG_ORDENES_PAGO_AUDITORIA AFTER INSERT OR UPDATE OR DELETE ON ORDENES_PAGO
FOR EACH ROW EXECUTE FUNCTION FN_AUDITORIAS_REGISTRAR('opa_codigo');
CREATE TRIGGER TG_ABONOS_AUDITORIA AFTER INSERT OR UPDATE OR DELETE ON ABONOS
FOR EACH ROW EXECUTE FUNCTION FN_AUDITORIAS_REGISTRAR('abo_codigo');

-- Cada orden de pago: lo que vale (lo recibido por el precio de la orden de
-- compra, con su IVA, redondeado por línea como VW_ORDENES_COMPRA_TOTALES),
-- lo pagado, el saldo, el estado y si ya venció sin pagarse.
CREATE VIEW VW_ORDENES_PAGO WITH (security_invoker = true) AS
WITH valor AS (
    SELECT l.RCP_Codigo,
           SUM(ROUND(l.LMA_CantidadRecibida * d.DOC_PrecioUnitario, 2))                           AS subtotal,
           SUM(ROUND(l.LMA_CantidadRecibida * d.DOC_PrecioUnitario * d.DOC_PorcentajeIva / 100, 2)) AS iva
      FROM LOTES_MATERIAL l
      JOIN DETALLES_ORDEN_COMPRA d ON d.OCO_Codigo = l.OCO_Codigo AND d.MAT_Codigo = l.MAT_Codigo
     GROUP BY l.RCP_Codigo
),
pagado AS (
    SELECT OPA_Codigo, SUM(ABO_Monto) AS monto
      FROM ABONOS
     GROUP BY OPA_Codigo
)
SELECT op.OPA_Codigo,
       op.OCO_Codigo,
       op.RCP_Codigo,
       o.PVD_Codigo,
       p.PVD_RazonSocial,
       op.OPA_Fecha,
       op.OPA_FechaVencimiento,
       v.subtotal                                      AS OPA_Subtotal,
       v.iva                                           AS OPA_Iva,
       v.subtotal + v.iva                              AS OPA_Total,
       COALESCE(pg.monto, 0)                           AS OPA_Pagado,
       v.subtotal + v.iva - COALESCE(pg.monto, 0)      AS OPA_Saldo,
       CASE WHEN COALESCE(pg.monto, 0) = 0 THEN 'Pendiente'
            WHEN COALESCE(pg.monto, 0) < v.subtotal + v.iva THEN 'Parcial'
            ELSE 'Pagado' END                          AS OPA_Estado,
       COALESCE(pg.monto, 0) < v.subtotal + v.iva
           AND op.OPA_FechaVencimiento < (now() AT TIME ZONE 'America/Guayaquil')::DATE AS OPA_Vencida
  FROM ORDENES_PAGO op
  JOIN ORDENES_COMPRA o ON o.OCO_Codigo = op.OCO_Codigo
  JOIN PROVEEDORES p    ON p.PVD_Codigo = o.PVD_Codigo
  JOIN valor v          ON v.RCP_Codigo = op.RCP_Codigo
  LEFT JOIN pagado pg   ON pg.OPA_Codigo = op.OPA_Codigo;

-- Un abono no pasa de lo que falta y sale de caja o bancos (1.1.01). Crea
-- el asiento: proveedores al DEBE, caja o bancos al HABER.
CREATE FUNCTION FN_ABONOS_REVISAR()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_saldo  NUMERIC(12,2);
    v_numero TEXT;
BEGIN
    PERFORM 1 FROM ORDENES_PAGO WHERE OPA_Codigo = NEW.OPA_Codigo FOR UPDATE;
    SELECT OPA_Saldo INTO v_saldo FROM VW_ORDENES_PAGO WHERE OPA_Codigo = NEW.OPA_Codigo;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'La orden de pago % no existe', NEW.OPA_Codigo;
    END IF;
    IF NEW.ABO_Monto > v_saldo THEN
        RAISE EXCEPTION 'De la orden de pago % solo faltan % y el abono es de %', NEW.OPA_Codigo, v_saldo, NEW.ABO_Monto;
    END IF;
    SELECT CUE_Numero INTO v_numero FROM CUENTAS_CONTABLES WHERE CUE_Codigo = NEW.CUE_Codigo;
    IF v_numero IS NULL OR v_numero NOT LIKE '1.1.01.%' THEN
        RAISE EXCEPTION 'Un pago a un proveedor sale de caja o de bancos';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER TG_ABONOS_REVISAR
BEFORE INSERT ON ABONOS
FOR EACH ROW EXECUTE FUNCTION FN_ABONOS_REVISAR();

CREATE FUNCTION FN_ABONOS_ASIENTO()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_asiento CHAR(10);
    v_numero  TEXT;
BEGIN
    SELECT CUE_Numero INTO v_numero FROM CUENTAS_CONTABLES WHERE CUE_Codigo = NEW.CUE_Codigo;
    v_asiento := FN_ASIENTO_NUEVO('PAG', NEW.ABO_Codigo, 'Pago a proveedor, orden de pago ' || NEW.OPA_Codigo);
    PERFORM FN_ASIENTO_LINEA(v_asiento, '2.1.01.01', NEW.ABO_Monto, 0);
    PERFORM FN_ASIENTO_LINEA(v_asiento, v_numero, 0, NEW.ABO_Monto);
    RETURN NULL;
END;
$$;

CREATE TRIGGER TG_ABONOS_ASIENTO
AFTER INSERT ON ABONOS
FOR EACH ROW EXECUTE FUNCTION FN_ABONOS_ASIENTO();

-- Aprobar una orden de compra ya no hace el asiento: solo la deja lista
-- para bodega. El inventario y la deuda entran cuando la compra llega.
CREATE OR REPLACE FUNCTION FN_ORDENES_COMPRA_APROBAR()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF NEW.OCO_Estado <> 'APR' OR OLD.OCO_Estado = 'APR' THEN
        RETURN NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM DETALLES_ORDEN_COMPRA WHERE OCO_Codigo = NEW.OCO_Codigo) THEN
        RAISE EXCEPTION 'La orden de compra % no tiene materiales', NEW.OCO_Codigo;
    END IF;
    INSERT INTO RECEPCIONES (OCO_Codigo) VALUES (NEW.OCO_Codigo);
    RETURN NULL;
END;
$$;

-- Recibir una recepción: el asiento de lo que llegó (inventario e IVA
-- pagado al DEBE, proveedores al HABER) y su orden de pago, que vence a los
-- días de crédito del proveedor. Una orden aprobada antes de este cambio ya
-- tiene su asiento (referencia = la orden): ese no se repite.
CREATE FUNCTION FN_RECEPCIONES_RECIBIR()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_subtotal NUMERIC(12,2);
    v_iva      NUMERIC(12,2);
    v_dias     SMALLINT;
    v_asiento  CHAR(10);
BEGIN
    IF NEW.RCP_Estado <> 'REC' OR OLD.RCP_Estado = 'REC' THEN
        RETURN NULL;
    END IF;
    SELECT COALESCE(SUM(ROUND(l.LMA_CantidadRecibida * d.DOC_PrecioUnitario, 2)), 0),
           COALESCE(SUM(ROUND(l.LMA_CantidadRecibida * d.DOC_PrecioUnitario * d.DOC_PorcentajeIva / 100, 2)), 0)
      INTO v_subtotal, v_iva
      FROM LOTES_MATERIAL l
      JOIN DETALLES_ORDEN_COMPRA d ON d.OCO_Codigo = l.OCO_Codigo AND d.MAT_Codigo = l.MAT_Codigo
     WHERE l.RCP_Codigo = NEW.RCP_Codigo;

    IF NOT EXISTS (SELECT 1 FROM ASIENTOS WHERE ASI_Origen = 'COM' AND ASI_Referencia = NEW.OCO_Codigo) THEN
        v_asiento := FN_ASIENTO_NUEVO('COM', NEW.RCP_Codigo,
            'Compra recibida, orden ' || NEW.OCO_Codigo || ', recepción ' || NEW.RCP_Codigo);
        PERFORM FN_ASIENTO_LINEA(v_asiento, '1.1.03.01', v_subtotal, 0);
        PERFORM FN_ASIENTO_LINEA(v_asiento, '1.1.04.01', v_iva, 0);
        PERFORM FN_ASIENTO_LINEA(v_asiento, '2.1.01.01', 0, v_subtotal + v_iva);
    END IF;

    SELECT p.PVD_DiasCredito INTO v_dias
      FROM ORDENES_COMPRA o JOIN PROVEEDORES p ON p.PVD_Codigo = o.PVD_Codigo
     WHERE o.OCO_Codigo = NEW.OCO_Codigo;
    INSERT INTO ORDENES_PAGO (RCP_Codigo, OCO_Codigo, OPA_FechaVencimiento)
    VALUES (NEW.RCP_Codigo, NEW.OCO_Codigo, (now() AT TIME ZONE 'America/Guayaquil')::DATE + v_dias);
    RETURN NULL;
END;
$$;

CREATE TRIGGER TG_RECEPCIONES_RECIBIR
AFTER UPDATE OF RCP_Estado ON RECEPCIONES
FOR EACH ROW EXECUTE FUNCTION FN_RECEPCIONES_RECIBIR();


-- ---- 6. El estado de una orden de compra, como lo pide el SRS -----------------
CREATE VIEW VW_ORDENES_COMPRA_ESTADO WITH (security_invoker = true) AS
WITH recibido AS (
    SELECT OCO_Codigo,
           bool_or(DOC_Recibido > 0)    AS algo,
           bool_and(DOC_Diferencia <= 0) AS todo
      FROM VW_ORDENES_COMPRA_RECIBIDO
     GROUP BY OCO_Codigo
)
SELECT o.OCO_Codigo,
       CASE
           WHEN o.OCO_Estado = 'ABI' THEN 'Borrador'
           WHEN o.OCO_Estado = 'ANU' THEN 'Cancelada'
           WHEN r.todo THEN 'Recibida totalmente'
           WHEN r.algo THEN 'Recibida parcialmente'
           WHEN EXISTS (SELECT 1 FROM RECEPCIONES x WHERE x.OCO_Codigo = o.OCO_Codigo AND x.RCP_Estado = 'PEN') THEN 'Emitida'
           ELSE 'Cancelada'
       END AS OCO_EstadoCompra
  FROM ORDENES_COMPRA o
  LEFT JOIN recibido r ON r.OCO_Codigo = o.OCO_Codigo;


-- ---- 7. Kárdex: orden de compra, proveedor, método y saldo en valor ---------
-- Mismas columnas de antes y, al final, las nuevas. El documento de una
-- compra ahora es la orden de compra (la recepción va aparte). El proveedor
-- es el del lote: también en sus salidas, para seguirlo hasta la tanda.
CREATE OR REPLACE VIEW VW_KARDEX WITH (security_invoker = true) AS
WITH movimientos AS (
    SELECT l.MAT_Codigo, l.LMA_Codigo, l.LMA_FechaIngreso AS fecha,
           CASE WHEN l.RCP_Codigo IS NULL THEN 'Inventario inicial' ELSE 'Compra' END AS tipo,
           COALESCE(l.OCO_Codigo, l.LMA_Codigo) AS documento,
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
       SUM(mv.cantidad) OVER w           AS KAR_Saldo,
       ROUND(SUM(mv.cantidad * mv.costo) OVER w, 2) AS KAR_SaldoValor,
       mc.MCO_Sigla,
       u.UMI_Abreviatura                 AS UMI_Produccion,
       l.OCO_Codigo,
       l.RCP_Codigo,
       o.PVD_Codigo,
       p.PVD_RazonSocial
  FROM movimientos mv
  JOIN MATERIALES m          ON m.MAT_Codigo = mv.MAT_Codigo
  JOIN METODOS_COSTEO mc     ON mc.MCO_Codigo = m.MCO_Codigo
  JOIN UNIDADES_MEDIDA u     ON u.UMI_Codigo = m.UMI_CodigoProduccion
  JOIN LOTES_MATERIAL l      ON l.LMA_Codigo = mv.LMA_Codigo
  LEFT JOIN ORDENES_COMPRA o ON o.OCO_Codigo = l.OCO_Codigo
  LEFT JOIN PROVEEDORES p    ON p.PVD_Codigo = o.PVD_Codigo
WINDOW w AS (PARTITION BY mv.MAT_Codigo ORDER BY mv.fecha, mv.documento, mv.LMA_Codigo ROWS UNBOUNDED PRECEDING);


-- ---- 8. Permisos ---------------------------------------------------------------
INSERT INTO PERMISOS (PER_Nombre, PER_Descripcion) VALUES
    ('pagos.registrar',      'Ver las órdenes de pago y registrar lo que se paga a los proveedores'),
    ('recetas.gestionar',    'Editar las recetas de los productos de elaboración propia'),
    ('materiales.gestionar', 'Crear y editar materiales, sus unidades y su método de costeo');
INSERT INTO ROLES_PERMISOS (ROL_Codigo, PER_Codigo)
SELECT r.ROL_Codigo, p.PER_Codigo
  FROM ROLES r, PERMISOS p
 WHERE r.ROL_Nombre = 'Administrador'
   AND p.PER_Nombre IN ('pagos.registrar', 'recetas.gestionar', 'materiales.gestionar');


-- ---- 9. Funciones del panel: proveedores y órdenes de compra -------------------
CREATE OR REPLACE FUNCTION FN_PROVEEDOR_JSON(p_proveedor CHAR(10))
RETURNS JSONB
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

-- Como antes, más las condiciones de pago (diasCredito, 0 si no se manda).
CREATE OR REPLACE FUNCTION FN_ADMIN_PROVEEDOR_CREAR(p_auth UUID, p_datos JSONB)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_tipo     TEXT := btrim(COALESCE(p_datos->>'tipo', ''));
    v_ident    TEXT := btrim(COALESCE(p_datos->>'identificacion', ''));
    v_razon    TEXT := btrim(COALESCE(p_datos->>'razonSocial', ''));
    v_correo   TEXT := lower(btrim(COALESCE(p_datos->>'correo', '')));
    v_telefono TEXT := NULLIF(btrim(COALESCE(p_datos->>'telefono', '')), '');
    v_celular  TEXT := NULLIF(btrim(COALESCE(p_datos->>'celular', '')), '');
    v_dir      TEXT := btrim(COALESCE(p_datos->>'direccion', ''));
    v_canton   TEXT := btrim(COALESCE(p_datos->>'canton', ''));
    v_dias     TEXT := COALESCE(NULLIF(btrim(COALESCE(p_datos->>'diasCredito', '')), ''), '0');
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
    IF v_dias !~ '^[0-9]{1,3}$' OR v_dias::INTEGER > 365 THEN
        RAISE EXCEPTION 'Los días de crédito van de 0 (contado) a 365.' USING ERRCODE = '22023';
    END IF;
    INSERT INTO PROVEEDORES (TID_Codigo, CAN_Codigo, PVD_Identificacion, PVD_RazonSocial, PVD_Telefono, PVD_Celular,
                             PVD_Correo, PVD_Direccion, PVD_DiasCredito)
    VALUES (v_tipo, v_canton, v_ident, v_razon, v_telefono, v_celular, v_correo, v_dir, v_dias::SMALLINT)
    RETURNING PVD_Codigo INTO v_codigo;
    RETURN FN_PROVEEDOR_JSON(v_codigo);
END;
$$;

CREATE FUNCTION FN_ADMIN_PROVEEDOR_CONDICIONES(p_auth UUID, p_proveedor TEXT, p_dias INTEGER)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'compras.aprobar');
    IF p_dias IS NULL OR p_dias < 0 OR p_dias > 365 THEN
        RAISE EXCEPTION 'Los días de crédito van de 0 (contado) a 365.' USING ERRCODE = '22023';
    END IF;
    UPDATE PROVEEDORES SET PVD_DiasCredito = p_dias WHERE PVD_Codigo = p_proveedor;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Ese proveedor no existe.' USING ERRCODE = '22023';
    END IF;
    RETURN FN_PROVEEDOR_JSON(p_proveedor);
END;
$$;

-- Como antes, más el estado del SRS, la recepción que sigue pendiente y
-- sus órdenes de pago.
CREATE OR REPLACE FUNCTION FN_ORDEN_JSON(p_orden CHAR(10))
RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT jsonb_build_object(
        'codigo',          o.OCO_Codigo,
        'proveedorCodigo', o.PVD_Codigo,
        'proveedor',       t.PVD_RazonSocial,
        'fecha',           o.OCO_Fecha,
        'entrega',         o.OCO_FechaEntrega,
        'estado',          CASE o.OCO_Estado WHEN 'ABI' THEN 'Abierta' WHEN 'APR' THEN 'Aprobada' ELSE 'Anulada' END,
        'estadoCompra',    e.OCO_EstadoCompra,
        'diasCredito',     pv.PVD_DiasCredito,
        'observacion',     o.OCO_Observacion,
        'subtotal',        t.OCO_Subtotal,
        'iva',             t.OCO_Iva,
        'total',           t.OCO_Total,
        'recepcion',       (SELECT jsonb_build_object('codigo', r.RCP_Codigo,
                                   'estado', CASE r.RCP_Estado WHEN 'PEN' THEN 'Pendiente' WHEN 'REC' THEN 'Recibida' ELSE 'Cancelada' END)
                              FROM RECEPCIONES r WHERE r.OCO_Codigo = o.OCO_Codigo
                             ORDER BY r.RCP_Fecha DESC, r.RCP_Codigo DESC LIMIT 1),
        'pendiente',       (SELECT r.RCP_Codigo FROM RECEPCIONES r
                             WHERE r.OCO_Codigo = o.OCO_Codigo AND r.RCP_Estado = 'PEN' LIMIT 1),
        'pagos',           COALESCE((SELECT jsonb_agg(jsonb_build_object(
                                'codigo', v.OPA_Codigo, 'total', v.OPA_Total, 'saldo', v.OPA_Saldo,
                                'estado', v.OPA_Estado, 'vence', v.OPA_FechaVencimiento) ORDER BY v.OPA_Codigo)
                              FROM VW_ORDENES_PAGO v WHERE v.OCO_Codigo = o.OCO_Codigo), '[]'),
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
      JOIN VW_ORDENES_COMPRA_ESTADO e  ON e.OCO_Codigo = o.OCO_Codigo
      JOIN PROVEEDORES pv              ON pv.PVD_Codigo = o.PVD_Codigo
     WHERE o.OCO_Codigo = p_orden;
$$;

-- Como antes, y cada línea puede traer su precio (sin IVA, por unidad de
-- compra). Si el proveedor todavía no vende ese material, el precio es
-- obligatorio y el material pasa a lo que vende, con ese precio: así se
-- arma la orden de un proveedor recién creado.
CREATE OR REPLACE FUNCTION FN_ADMIN_ORDEN_CREAR(p_auth UUID, p_datos JSONB)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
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
    v_texto   TEXT;
    v_precio  NUMERIC;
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
        v_nombre := NULL;
        SELECT MAT_Nombre INTO v_nombre FROM MATERIALES WHERE MAT_Codigo = v_mat AND MAT_Activo;
        IF v_nombre IS NULL THEN
            RAISE EXCEPTION 'Uno de los materiales no existe o está inactivo.' USING ERRCODE = '22023';
        END IF;
        IF v_mat = ANY (v_vistos) THEN
            RAISE EXCEPTION '% está dos veces en la orden.', v_nombre USING ERRCODE = '22023';
        END IF;
        v_vistos := v_vistos || v_mat;
        IF COALESCE(v_l->>'cantidad', '') !~ '^[0-9]{1,6}([.][0-9]{1,2})?$' OR (v_l->>'cantidad')::NUMERIC <= 0 THEN
            RAISE EXCEPTION 'La cantidad de % tiene que ser mayor que 0 (hasta 2 decimales).', v_nombre USING ERRCODE = '22023';
        END IF;
        v_texto := NULLIF(btrim(COALESCE(v_l->>'precio', '')), '');
        v_precio := NULL;
        IF v_texto IS NOT NULL THEN
            IF v_texto !~ '^[0-9]{1,4}([.][0-9]{1,4})?$' OR v_texto::NUMERIC <= 0 THEN
                RAISE EXCEPTION 'El precio de % tiene que ser mayor que 0 y menor que 10000 (hasta 4 decimales), sin IVA.', v_nombre USING ERRCODE = '22023';
            END IF;
            v_precio := v_texto::NUMERIC;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM PROVEEDORES_MATERIALES WHERE PVD_Codigo = v_prov AND MAT_Codigo = v_mat) THEN
            IF v_precio IS NULL THEN
                RAISE EXCEPTION 'Ese proveedor todavía no vende %: pon su precio.', v_nombre USING ERRCODE = '22023';
            END IF;
            INSERT INTO PROVEEDORES_MATERIALES (PVD_Codigo, MAT_Codigo, PMA_PrecioReferencia, PMA_DiasEntrega)
            VALUES (v_prov, v_mat, v_precio, (v_entrega - v_hoy)::SMALLINT);
        END IF;
        INSERT INTO DETALLES_ORDEN_COMPRA (OCO_Codigo, MAT_Codigo, DOC_Cantidad, DOC_PrecioUnitario)
        VALUES (v_orden, v_mat, (v_l->>'cantidad')::NUMERIC, v_precio);
    END LOOP;
    RETURN FN_ORDEN_JSON(v_orden);
END;
$$;


-- ---- 10. Bodega: lo que falta puede seguir pendiente, o se cancela ----------
-- Como antes, más p_esperar: si llegó menos de lo pedido y se espera el
-- resto, queda otra recepción pendiente para lo que falta (y el motivo no
-- es obligatorio). Al recibir, TG_RECEPCIONES_RECIBIR hace el asiento y la
-- orden de pago.
DROP FUNCTION FN_ADMIN_RECEPCION_CONFIRMAR(UUID, TEXT, JSONB, TEXT);
CREATE FUNCTION FN_ADMIN_RECEPCION_CONFIRMAR(p_auth UUID, p_recepcion TEXT, p_lineas JSONB, p_observacion TEXT DEFAULT NULL,
                                             p_esperar BOOLEAN DEFAULT FALSE)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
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
    v_corto  BOOLEAN;
    v_sigue  CHAR(10);
    v_pago   CHAR(10);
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
    v_corto := EXISTS (
        SELECT 1 FROM DETALLES_ORDEN_COMPRA d
         WHERE d.OCO_Codigo = v_orden
           AND d.DOC_Cantidad > COALESCE((SELECT SUM(l.LMA_CantidadRecibida) FROM LOTES_MATERIAL l
                                           WHERE l.OCO_Codigo = d.OCO_Codigo AND l.MAT_Codigo = d.MAT_Codigo), 0));
    IF v_corto AND v_obs IS NULL AND NOT COALESCE(p_esperar, FALSE) THEN
        RAISE EXCEPTION 'Llegó menos de lo pedido: escribe el motivo, o deja el resto pendiente.' USING ERRCODE = '22023';
    END IF;
    BEGIN
        UPDATE RECEPCIONES SET EMP_Codigo = v_emp, RCP_Estado = 'REC', RCP_Fecha = now(), RCP_Observacion = v_obs
         WHERE RCP_Codigo = p_recepcion;
    EXCEPTION WHEN raise_exception THEN
        RAISE EXCEPTION '%', SQLERRM USING ERRCODE = '22023';
    END;
    IF v_corto AND COALESCE(p_esperar, FALSE) THEN
        INSERT INTO RECEPCIONES (OCO_Codigo) VALUES (v_orden) RETURNING RCP_Codigo INTO v_sigue;
    END IF;
    SELECT OPA_Codigo INTO v_pago FROM ORDENES_PAGO WHERE RCP_Codigo = p_recepcion;
    RETURN jsonb_build_object('codigo', p_recepcion, 'orden', v_orden, 'lotes', v_hay,
                              'pendiente', v_sigue, 'ordenPago', v_pago);
END;
$$;

-- Ya no llega lo que falta (o nada): la recepción pendiente se cancela.
-- Una orden aprobada antes de este cambio ya registró toda la compra en su
-- asiento: esa se corrige en contabilidad, no aquí.
CREATE FUNCTION FN_ADMIN_RECEPCION_CANCELAR(p_auth UUID, p_recepcion TEXT, p_motivo TEXT)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_orden  CHAR(10);
    v_estado CHAR(3);
    v_motivo TEXT := btrim(COALESCE(p_motivo, ''));
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'compras.aprobar');
    SELECT OCO_Codigo, RCP_Estado INTO v_orden, v_estado FROM RECEPCIONES WHERE RCP_Codigo = p_recepcion FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Esa recepción no existe.' USING ERRCODE = '22023';
    END IF;
    IF v_estado <> 'PEN' THEN
        RAISE EXCEPTION 'Esa recepción ya no está pendiente.' USING ERRCODE = '22023';
    END IF;
    IF v_motivo = '' OR length(v_motivo) > 250 THEN
        RAISE EXCEPTION 'Escribe por qué ya no llega (hasta 250 letras).' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM ASIENTOS WHERE ASI_Origen = 'COM' AND ASI_Referencia = v_orden) THEN
        RAISE EXCEPTION 'La orden % se aprobó antes de diciembre y su asiento ya registró toda la compra: corrígela en contabilidad.', v_orden USING ERRCODE = '22023';
    END IF;
    UPDATE RECEPCIONES SET RCP_Estado = 'CAN', RCP_Observacion = v_motivo WHERE RCP_Codigo = p_recepcion;
    RETURN FN_ORDEN_JSON(v_orden);
END;
$$;


-- ---- 11. Producción: la receta y lo que hay, para avisar antes de producir ---
CREATE OR REPLACE FUNCTION FN_ADMIN_PRODUCCION(p_auth UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SET search_path = public AS $$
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
                        'nombre', x.PRO_Nombre || CASE WHEN x.TAM_Descripcion = 'Único' THEN '' ELSE ' ' || x.TAM_Descripcion END,
                        'receta', (SELECT jsonb_agg(jsonb_build_object(
                                        'material', r.MAT_Codigo, 'nombre', e.MAT_Nombre, 'cantidad', r.RCT_Cantidad,
                                        'unidad', e.UMI_Produccion, 'hay', e.MAT_Existencia, 'minimo', m.MAT_StockMinimo)
                                        ORDER BY e.MAT_Nombre)
                                     FROM RECETAS r
                                     JOIN MATERIALES m ON m.MAT_Codigo = r.MAT_Codigo
                                     JOIN VW_EXISTENCIAS_MATERIALES e ON e.MAT_Codigo = r.MAT_Codigo
                                    WHERE r.PRO_Codigo = x.PRO_Codigo AND r.TAM_Codigo = x.TAM_Codigo))
                        ORDER BY x.PRO_Nombre, x.TAM_Codigo), '[]')
              FROM (SELECT DISTINCT r.PRO_Codigo, r.TAM_Codigo, p.PRO_Nombre, t.TAM_Descripcion
                      FROM RECETAS r
                      JOIN PRODUCTOS p ON p.PRO_Codigo = r.PRO_Codigo
                      JOIN TAMANOS t   ON t.TAM_Codigo = r.TAM_Codigo) x));
END;
$$;

-- Como antes; la respuesta dice además qué materiales de la receta quedaron
-- bajo el mínimo y, para quien ve costos, lo que costó la tanda.
CREATE OR REPLACE FUNCTION FN_ADMIN_PRODUCCION_REGISTRAR(p_auth UUID, p_producto TEXT, p_tamano TEXT, p_cantidad INTEGER)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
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
    RETURN jsonb_build_object(
        'codigo', v_orden,
        'costoTotal', CASE WHEN FN_TIENE_PERMISO(p_auth, 'reportes.ver')
                           THEN (SELECT ORP_CostoTotal FROM VW_COSTO_PRODUCCION WHERE ORP_Codigo = v_orden) END,
        'bajoMinimo', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                            'nombre', e.MAT_Nombre, 'hay', e.MAT_Existencia, 'minimo', m.MAT_StockMinimo, 'unidad', e.UMI_Produccion)
                            ORDER BY e.MAT_Nombre), '[]')
                         FROM RECETAS r
                         JOIN MATERIALES m ON m.MAT_Codigo = r.MAT_Codigo
                         JOIN VW_EXISTENCIAS_MATERIALES e ON e.MAT_Codigo = r.MAT_Codigo
                        WHERE r.PRO_Codigo = p_producto AND r.TAM_Codigo = p_tamano AND e.MAT_BajoMinimo));
END;
$$;


-- ---- 12. Recetas -----------------------------------------------------------------
CREATE FUNCTION FN_RECETA_JSON(p_producto CHAR(6), p_tamano CHAR(6))
RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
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

-- Los productos de las categorías con receta, y lo que dice la auditoría:
-- cuántos productos de las demás categorías tienen receta propia.
CREATE FUNCTION FN_ADMIN_RECETAS(p_auth UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SET search_path = public AS $$
BEGIN
    IF NOT FN_TIENE_PERMISO(p_auth, 'recetas.gestionar') THEN
        RAISE EXCEPTION 'No tienes permiso para esto.' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object(
        'productos', (SELECT COALESCE(jsonb_agg(FN_RECETA_JSON(pt.PRO_Codigo, pt.TAM_Codigo) ORDER BY p.PRO_Nombre, pt.PTA_Orden), '[]')
                        FROM PRODUCTOS_TAMANOS pt
                        JOIN PRODUCTOS p  ON p.PRO_Codigo = pt.PRO_Codigo
                        JOIN CATEGORIAS c ON c.CAT_Codigo = p.CAT_Codigo
                       WHERE c.CAT_ConReceta),
        'categorias', (SELECT COALESCE(jsonb_agg(c.CAT_Nombre ORDER BY c.CAT_Nombre), '[]') FROM CATEGORIAS c WHERE c.CAT_ConReceta),
        'otras', (SELECT COALESCE(jsonb_agg(jsonb_build_object('categoria', x.CAT_Nombre, 'conReceta', x.n) ORDER BY x.CAT_Nombre), '[]')
                    FROM (SELECT c.CAT_Nombre, count(DISTINCT r.PRO_Codigo) AS n
                            FROM CATEGORIAS c
                            JOIN PRODUCTOS p ON p.CAT_Codigo = c.CAT_Codigo
                            JOIN RECETAS r   ON r.PRO_Codigo = p.PRO_Codigo
                            JOIN MATERIALES m ON m.MAT_Codigo = r.MAT_Codigo
                            JOIN TIPOS_MATERIAL tm ON tm.TMA_Codigo = m.TMA_Codigo
                           WHERE NOT c.CAT_ConReceta AND tm.TMA_Nombre <> 'Bebidas para reventa'
                           GROUP BY c.CAT_Nombre) x),
        'materiales', (SELECT COALESCE(jsonb_agg(jsonb_build_object('codigo', m.MAT_Codigo, 'nombre', m.MAT_Nombre, 'unidad', u.UMI_Abreviatura)
                                                 ORDER BY m.MAT_Nombre), '[]')
                         FROM MATERIALES m JOIN UNIDADES_MEDIDA u ON u.UMI_Codigo = m.UMI_CodigoProduccion
                        WHERE m.MAT_Activo));
END;
$$;

-- Reemplaza la receta entera: lo que lleva UNA unidad del producto en ese
-- tamaño, en la unidad de producción de cada material.
CREATE FUNCTION FN_ADMIN_RECETA_GUARDAR(p_auth UUID, p_producto TEXT, p_tamano TEXT, p_lineas JSONB)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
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
$$;


-- ---- 13. Materiales (insumos) y unidades -------------------------------------------
CREATE FUNCTION FN_MATERIAL_JSON(p_material CHAR(6))
RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT jsonb_build_object(
        'codigo',           m.MAT_Codigo,
        'nombre',           m.MAT_Nombre,
        'tipo',             m.TMA_Codigo,
        'tipoNombre',       tm.TMA_Nombre,
        'metodo',           mc.MCO_Sigla,
        'iva',              m.TIV_Codigo,
        'ivaPorcentaje',    ti.TIV_Porcentaje,
        'unidadCompra',     m.UMI_CodigoCompra,
        'compra',           uc.UMI_Abreviatura,
        'unidadProduccion', m.UMI_CodigoProduccion,
        'produccion',       up.UMI_Abreviatura,
        'factor',           m.MAT_FactorConversion,
        'perecible',        m.MAT_Perecible,
        'diasVida',         m.MAT_DiasVidaUtil,
        'minimo',           m.MAT_StockMinimo,
        'activo',           m.MAT_Activo,
        'existencia',       e.MAT_Existencia,
        'bajoMinimo',       e.MAT_BajoMinimo,
        'enRecetas',        (SELECT count(DISTINCT r.PRO_Codigo) FROM RECETAS r WHERE r.MAT_Codigo = m.MAT_Codigo),
        'conLotes',         EXISTS (SELECT 1 FROM LOTES_MATERIAL l WHERE l.MAT_Codigo = m.MAT_Codigo))
      FROM MATERIALES m
      JOIN TIPOS_MATERIAL tm  ON tm.TMA_Codigo = m.TMA_Codigo
      JOIN METODOS_COSTEO mc  ON mc.MCO_Codigo = m.MCO_Codigo
      JOIN TARIFAS_IVA ti     ON ti.TIV_Codigo = m.TIV_Codigo
      JOIN UNIDADES_MEDIDA uc ON uc.UMI_Codigo = m.UMI_CodigoCompra
      JOIN UNIDADES_MEDIDA up ON up.UMI_Codigo = m.UMI_CodigoProduccion
      JOIN VW_EXISTENCIAS_MATERIALES e ON e.MAT_Codigo = m.MAT_Codigo
     WHERE m.MAT_Codigo = p_material;
$$;

CREATE FUNCTION FN_ADMIN_MATERIALES(p_auth UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SET search_path = public AS $$
BEGIN
    IF NOT FN_TIENE_PERMISO(p_auth, 'materiales.gestionar') THEN
        RAISE EXCEPTION 'No tienes permiso para esto.' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object(
        'materiales', (SELECT COALESCE(jsonb_agg(FN_MATERIAL_JSON(m.MAT_Codigo) ORDER BY m.MAT_Activo DESC, m.MAT_Nombre), '[]') FROM MATERIALES m),
        'tipos',      (SELECT COALESCE(jsonb_agg(jsonb_build_object('codigo', TMA_Codigo, 'nombre', TMA_Nombre) ORDER BY TMA_Nombre), '[]') FROM TIPOS_MATERIAL),
        'metodos',    (SELECT COALESCE(jsonb_agg(jsonb_build_object('sigla', MCO_Sigla, 'nombre', MCO_Nombre) ORDER BY MCO_Codigo), '[]') FROM METODOS_COSTEO),
        'tarifas',    (SELECT COALESCE(jsonb_agg(jsonb_build_object('codigo', TIV_Codigo, 'nombre', TIV_Descripcion, 'porcentaje', TIV_Porcentaje)
                                                 ORDER BY TIV_Porcentaje), '[]') FROM TARIFAS_IVA),
        'unidades',   (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                            'codigo', u.UMI_Codigo, 'nombre', u.UMI_Nombre, 'abreviatura', u.UMI_Abreviatura,
                            'base', b.UMI_Abreviatura, 'baseCodigo', u.UMI_CodigoBase, 'contenido', u.UMI_Contenido)
                            ORDER BY u.UMI_CodigoBase NULLS FIRST, u.UMI_Contenido, u.UMI_Nombre), '[]')
                         FROM UNIDADES_MEDIDA u LEFT JOIN UNIDADES_MEDIDA b ON b.UMI_Codigo = u.UMI_CodigoBase));
END;
$$;

-- p_material NULL crea uno nuevo. El factor solo se lee si la unidad de
-- compra no es de la misma base que la de producción (si no, sale solo).
CREATE FUNCTION FN_ADMIN_MATERIAL_GUARDAR(p_auth UUID, p_material TEXT, p_datos JSONB)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_nombre  TEXT := btrim(COALESCE(p_datos->>'nombre', ''));
    v_tipo    TEXT := btrim(COALESCE(p_datos->>'tipo', ''));
    v_metodo  CHAR(6);
    v_iva     TEXT := btrim(COALESCE(p_datos->>'iva', ''));
    v_compra  TEXT := btrim(COALESCE(p_datos->>'unidadCompra', ''));
    v_prod    TEXT := btrim(COALESCE(p_datos->>'unidadProduccion', ''));
    v_factor  TEXT := NULLIF(btrim(COALESCE(p_datos->>'factor', '')), '');
    v_per     BOOLEAN := COALESCE((p_datos->>'perecible')::BOOLEAN, FALSE);
    v_dias    TEXT := NULLIF(btrim(COALESCE(p_datos->>'diasVida', '')), '');
    v_minimo  TEXT := COALESCE(NULLIF(btrim(COALESCE(p_datos->>'minimo', '')), ''), '0');
    v_activo  BOOLEAN := COALESCE((p_datos->>'activo')::BOOLEAN, TRUE);
    v_ligadas BOOLEAN;
    v_codigo  CHAR(6);
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'materiales.gestionar');
    IF v_nombre = '' OR length(v_nombre) > 60 THEN
        RAISE EXCEPTION 'Escribe el nombre del material (hasta 60 letras).' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM TIPOS_MATERIAL WHERE TMA_Codigo = v_tipo) THEN
        RAISE EXCEPTION 'Elige el tipo de material.' USING ERRCODE = '22023';
    END IF;
    SELECT MCO_Codigo INTO v_metodo FROM METODOS_COSTEO WHERE MCO_Sigla = btrim(COALESCE(p_datos->>'metodo', ''));
    IF v_metodo IS NULL THEN
        RAISE EXCEPTION 'Elige el método de costeo (FEFO, FIFO, LIFO o PROM).' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM TARIFAS_IVA WHERE TIV_Codigo = v_iva) THEN
        RAISE EXCEPTION 'Elige el IVA con que se compra.' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM UNIDADES_MEDIDA WHERE UMI_Codigo = v_compra)
       OR NOT EXISTS (SELECT 1 FROM UNIDADES_MEDIDA WHERE UMI_Codigo = v_prod) THEN
        RAISE EXCEPTION 'Elige la unidad de compra y la de producción.' USING ERRCODE = '22023';
    END IF;
    v_ligadas := v_compra = v_prod
        OR EXISTS (SELECT 1 FROM UNIDADES_MEDIDA WHERE UMI_Codigo = v_compra AND UMI_CodigoBase = v_prod);
    IF NOT v_ligadas AND (v_factor IS NULL OR v_factor !~ '^[0-9]{1,8}([.][0-9]{1,4})?$' OR v_factor::NUMERIC <= 0) THEN
        RAISE EXCEPTION 'Esas unidades no se convierten solas: escribe cuántas de producción trae una de compra (mayor que 0).' USING ERRCODE = '22023';
    END IF;
    IF v_dias IS NOT NULL AND (v_dias !~ '^[0-9]{1,4}$' OR v_dias::INTEGER < 1 OR v_dias::INTEGER > 3650) THEN
        RAISE EXCEPTION 'Los días de vida útil van de 1 a 3650.' USING ERRCODE = '22023';
    END IF;
    IF v_dias IS NOT NULL AND NOT v_per THEN
        RAISE EXCEPTION 'Solo un perecible lleva días de vida útil.' USING ERRCODE = '22023';
    END IF;
    IF v_minimo !~ '^[0-9]{1,10}([.][0-9]{1,3})?$' THEN
        RAISE EXCEPTION 'El mínimo es un número desde 0 (hasta 3 decimales), en la unidad de producción.' USING ERRCODE = '22023';
    END IF;

    BEGIN
        IF p_material IS NULL THEN
            INSERT INTO MATERIALES (TMA_Codigo, MCO_Codigo, TIV_Codigo, UMI_CodigoCompra, UMI_CodigoProduccion, MAT_Nombre,
                                    MAT_FactorConversion, MAT_Perecible, MAT_DiasVidaUtil, MAT_StockMinimo, MAT_Activo)
            VALUES (v_tipo, v_metodo, v_iva, v_compra, v_prod, v_nombre,
                    COALESCE(v_factor::NUMERIC, 1), v_per, v_dias::SMALLINT, v_minimo::NUMERIC, TRUE)
            RETURNING MAT_Codigo INTO v_codigo;
        ELSE
            UPDATE MATERIALES
               SET TMA_Codigo = v_tipo, MCO_Codigo = v_metodo, TIV_Codigo = v_iva, UMI_CodigoCompra = v_compra,
                   UMI_CodigoProduccion = v_prod, MAT_Nombre = v_nombre,
                   MAT_FactorConversion = CASE WHEN v_ligadas THEN MAT_FactorConversion ELSE v_factor::NUMERIC END,
                   MAT_Perecible = v_per, MAT_DiasVidaUtil = v_dias::SMALLINT, MAT_StockMinimo = v_minimo::NUMERIC,
                   MAT_Activo = v_activo
             WHERE MAT_Codigo = p_material
            RETURNING MAT_Codigo INTO v_codigo;
            IF v_codigo IS NULL THEN
                RAISE EXCEPTION 'Ese material no existe.' USING ERRCODE = '22023';
            END IF;
        END IF;
    EXCEPTION
        WHEN unique_violation THEN
            RAISE EXCEPTION 'Ya hay un material que se llama así.' USING ERRCODE = '22023';
        WHEN raise_exception THEN
            RAISE EXCEPTION '%', SQLERRM USING ERRCODE = '22023';
    END;
    RETURN FN_MATERIAL_JSON(v_codigo);
END;
$$;

-- El método de costeo para todo un tipo de material. LIFO o PROM no se le
-- ponen a los perecibles: esos se dejan como estaban y se dicen.
CREATE FUNCTION FN_ADMIN_METODO_POR_TIPO(p_auth UUID, p_tipo TEXT, p_metodo TEXT)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_metodo   CHAR(6);
    v_cambiados INTEGER;
    v_omitidos JSONB;
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'materiales.gestionar');
    IF NOT EXISTS (SELECT 1 FROM TIPOS_MATERIAL WHERE TMA_Codigo = p_tipo) THEN
        RAISE EXCEPTION 'Elige el tipo de material.' USING ERRCODE = '22023';
    END IF;
    SELECT MCO_Codigo INTO v_metodo FROM METODOS_COSTEO WHERE MCO_Sigla = p_metodo;
    IF v_metodo IS NULL THEN
        RAISE EXCEPTION 'Elige el método de costeo (FEFO, FIFO, LIFO o PROM).' USING ERRCODE = '22023';
    END IF;
    SELECT COALESCE(jsonb_agg(MAT_Nombre ORDER BY MAT_Nombre), '[]') INTO v_omitidos
      FROM MATERIALES
     WHERE TMA_Codigo = p_tipo AND MAT_Perecible AND p_metodo NOT IN ('FEFO', 'FIFO');
    UPDATE MATERIALES SET MCO_Codigo = v_metodo
     WHERE TMA_Codigo = p_tipo AND MCO_Codigo <> v_metodo
       AND (NOT MAT_Perecible OR p_metodo IN ('FEFO', 'FIFO'));
    GET DIAGNOSTICS v_cambiados = ROW_COUNT;
    RETURN jsonb_build_object('cambiados', v_cambiados, 'omitidos', v_omitidos);
END;
$$;

CREATE FUNCTION FN_ADMIN_UNIDAD_CREAR(p_auth UUID, p_datos JSONB)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_nombre    TEXT := btrim(COALESCE(p_datos->>'nombre', ''));
    v_abrev     TEXT := btrim(COALESCE(p_datos->>'abreviatura', ''));
    v_base      CHAR(6);
    v_contenido TEXT := btrim(COALESCE(p_datos->>'contenido', ''));
    v_codigo    CHAR(6);
BEGIN
    PERFORM FN_EXIGIR_PERMISO(p_auth, 'materiales.gestionar');
    IF v_nombre = '' OR length(v_nombre) > 30 THEN
        RAISE EXCEPTION 'Escribe el nombre de la unidad (hasta 30 letras).' USING ERRCODE = '22023';
    END IF;
    IF v_abrev !~ '^[A-Za-z0-9]{1,10}$' THEN
        RAISE EXCEPTION 'La abreviatura son de 1 a 10 letras o números, sin espacios.' USING ERRCODE = '22023';
    END IF;
    SELECT UMI_Codigo INTO v_base FROM UNIDADES_MEDIDA
     WHERE UMI_Abreviatura = btrim(COALESCE(p_datos->>'base', '')) AND UMI_CodigoBase IS NULL;
    IF v_base IS NULL THEN
        RAISE EXCEPTION 'Elige en qué se mide: g, ml o u.' USING ERRCODE = '22023';
    END IF;
    IF v_contenido !~ '^[0-9]{1,9}([.][0-9]{1,4})?$' OR v_contenido::NUMERIC <= 1 THEN
        RAISE EXCEPTION 'Escribe cuánto trae una (mayor que 1, hasta 4 decimales).' USING ERRCODE = '22023';
    END IF;
    BEGIN
        INSERT INTO UNIDADES_MEDIDA (UMI_Nombre, UMI_Abreviatura, UMI_CodigoBase, UMI_Contenido)
        VALUES (v_nombre, v_abrev, v_base, v_contenido::NUMERIC)
        RETURNING UMI_Codigo INTO v_codigo;
    EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'Ya hay una unidad con ese nombre o esa abreviatura.' USING ERRCODE = '22023';
    END;
    RETURN jsonb_build_object('codigo', v_codigo, 'nombre', v_nombre, 'abreviatura', v_abrev,
                              'base', btrim(p_datos->>'base'), 'baseCodigo', v_base, 'contenido', v_contenido::NUMERIC);
END;
$$;


-- ---- 14. Kárdex con filtros y capas -----------------------------------------------
-- Filtros (todos opcionales): desde y hasta (AAAA-MM-DD, hora de Ecuador),
-- material, tipo (Compra, Producción, Ajuste, Inventario inicial),
-- proveedor y metodo. Los 500 movimientos más recientes y las capas
-- vigentes (lotes con saldo), cada una con el orden en que sale según el
-- método de su material. Costos y valores, solo para quien tiene reportes.ver.
CREATE FUNCTION FN_ADMIN_KARDEX_FILTRAR(p_auth UUID, p_filtros JSONB)
RETURNS JSONB
LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE
    v_costos    BOOLEAN;
    v_desde     DATE;
    v_hasta     DATE;
    v_material  TEXT := NULLIF(btrim(COALESCE(p_filtros->>'material', '')), '');
    v_tipo      TEXT := NULLIF(btrim(COALESCE(p_filtros->>'tipo', '')), '');
    v_proveedor TEXT := NULLIF(btrim(COALESCE(p_filtros->>'proveedor', '')), '');
    v_metodo    TEXT := NULLIF(btrim(COALESCE(p_filtros->>'metodo', '')), '');
BEGIN
    IF NOT FN_TIENE_PERMISO(p_auth, 'inventario.ver') THEN
        RAISE EXCEPTION 'No tienes permiso para esto.' USING ERRCODE = '42501';
    END IF;
    v_costos := FN_TIENE_PERMISO(p_auth, 'reportes.ver');
    BEGIN
        v_desde := NULLIF(btrim(COALESCE(p_filtros->>'desde', '')), '')::DATE;
        v_hasta := NULLIF(btrim(COALESCE(p_filtros->>'hasta', '')), '')::DATE;
    EXCEPTION WHEN OTHERS THEN
        RAISE EXCEPTION 'Las fechas van como AAAA-MM-DD.' USING ERRCODE = '22023';
    END;
    IF v_desde > v_hasta THEN
        RAISE EXCEPTION 'La fecha «desde» va antes de «hasta».' USING ERRCODE = '22023';
    END IF;
    IF v_tipo IS NOT NULL AND v_tipo NOT IN ('Compra', 'Producción', 'Ajuste', 'Inventario inicial') THEN
        RAISE EXCEPTION 'Ese tipo de movimiento no existe.' USING ERRCODE = '22023';
    END IF;
    IF v_metodo IS NOT NULL AND NOT EXISTS (SELECT 1 FROM METODOS_COSTEO WHERE MCO_Sigla = v_metodo) THEN
        RAISE EXCEPTION 'Ese método de costeo no existe.' USING ERRCODE = '22023';
    END IF;

    RETURN jsonb_build_object(
        'costos', v_costos,
        'total', (SELECT count(*) FROM VW_KARDEX k
                   WHERE (v_desde IS NULL OR (k.KAR_Fecha AT TIME ZONE 'America/Guayaquil')::DATE >= v_desde)
                     AND (v_hasta IS NULL OR (k.KAR_Fecha AT TIME ZONE 'America/Guayaquil')::DATE <= v_hasta)
                     AND (v_material IS NULL OR k.MAT_Codigo = v_material)
                     AND (v_tipo IS NULL OR k.KAR_Tipo = v_tipo)
                     AND (v_proveedor IS NULL OR k.PVD_Codigo = v_proveedor)
                     AND (v_metodo IS NULL OR k.MCO_Sigla = v_metodo)),
        'movimientos', (SELECT COALESCE(jsonb_agg(x.j ORDER BY x.f DESC, x.d DESC, x.l DESC), '[]')
              FROM (SELECT k.KAR_Fecha AS f, k.KAR_Documento AS d, k.LMA_Codigo AS l, jsonb_build_object(
                        'fecha',      k.KAR_Fecha,
                        'material',   k.MAT_Codigo,
                        'nombre',     k.MAT_Nombre,
                        'unidad',     k.UMI_Produccion,
                        'metodo',     k.MCO_Sigla,
                        'tipo',       k.KAR_Tipo,
                        'documento',  k.KAR_Documento,
                        'recepcion',  k.RCP_Codigo,
                        'lote',       k.LMA_Codigo,
                        'proveedor',  k.PVD_RazonSocial,
                        'cantidad',   k.KAR_Cantidad,
                        'costoUnitario', CASE WHEN v_costos THEN k.KAR_CostoUnitario END,
                        'valor',      CASE WHEN v_costos THEN k.KAR_Valor END,
                        'saldo',      k.KAR_Saldo,
                        'saldoValor', CASE WHEN v_costos THEN k.KAR_SaldoValor END) AS j
                      FROM VW_KARDEX k
                     WHERE (v_desde IS NULL OR (k.KAR_Fecha AT TIME ZONE 'America/Guayaquil')::DATE >= v_desde)
                       AND (v_hasta IS NULL OR (k.KAR_Fecha AT TIME ZONE 'America/Guayaquil')::DATE <= v_hasta)
                       AND (v_material IS NULL OR k.MAT_Codigo = v_material)
                       AND (v_tipo IS NULL OR k.KAR_Tipo = v_tipo)
                       AND (v_proveedor IS NULL OR k.PVD_Codigo = v_proveedor)
                       AND (v_metodo IS NULL OR k.MCO_Sigla = v_metodo)
                     ORDER BY k.KAR_Fecha DESC, k.KAR_Documento DESC, k.LMA_Codigo DESC
                     LIMIT 500) x),
        'capas', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                        'material', c.MAT_Codigo, 'nombre', c.MAT_Nombre, 'unidad', c.unidad, 'metodo', c.MCO_Sigla,
                        'lote', c.LMA_Codigo, 'ingreso', c.LMA_FechaIngreso, 'caduca', c.LMA_FechaCaducidad,
                        'caducado', c.LMA_Caducado, 'proveedor', c.PVD_RazonSocial, 'saldo', c.LMA_Saldo,
                        'costoUnitario', CASE WHEN v_costos THEN c.LMA_CostoUnitario END,
                        'valor', CASE WHEN v_costos THEN ROUND(c.LMA_Saldo * c.LMA_CostoUnitario, 2) END,
                        'orden', c.orden)
                        ORDER BY c.MAT_Nombre, c.LMA_Caducado, c.orden), '[]')
              FROM (SELECT s.*, m.MAT_Nombre, mc.MCO_Sigla, u.UMI_Abreviatura AS unidad, p.PVD_RazonSocial,
                           CASE WHEN s.LMA_Caducado THEN NULL ELSE
                           row_number() OVER (PARTITION BY s.MAT_Codigo, s.LMA_Caducado
                                              ORDER BY CASE WHEN mc.MCO_Sigla = 'FEFO' THEN s.LMA_FechaCaducidad END ASC NULLS LAST,
                                                       CASE WHEN mc.MCO_Sigla = 'LIFO' THEN s.LMA_FechaIngreso END DESC,
                                                       s.LMA_FechaIngreso, s.LMA_Codigo) END AS orden
                      FROM VW_LOTES_SALDO s
                      JOIN MATERIALES m      ON m.MAT_Codigo = s.MAT_Codigo
                      JOIN METODOS_COSTEO mc ON mc.MCO_Codigo = m.MCO_Codigo
                      JOIN UNIDADES_MEDIDA u ON u.UMI_Codigo = m.UMI_CodigoProduccion
                      JOIN LOTES_MATERIAL l  ON l.LMA_Codigo = s.LMA_Codigo
                      LEFT JOIN ORDENES_COMPRA o ON o.OCO_Codigo = l.OCO_Codigo
                      LEFT JOIN PROVEEDORES p    ON p.PVD_Codigo = o.PVD_Codigo
                     WHERE s.LMA_Recibido AND s.LMA_Saldo > 0
                       AND (v_material IS NULL OR s.MAT_Codigo = v_material)
                       AND (v_proveedor IS NULL OR o.PVD_Codigo = v_proveedor)
                       AND (v_metodo IS NULL OR mc.MCO_Sigla = v_metodo)) c),
        'materiales', (SELECT COALESCE(jsonb_agg(jsonb_build_object('codigo', MAT_Codigo, 'nombre', MAT_Nombre) ORDER BY MAT_Nombre), '[]')
                         FROM MATERIALES),
        'proveedores', (SELECT COALESCE(jsonb_agg(jsonb_build_object('codigo', PVD_Codigo, 'nombre', PVD_RazonSocial) ORDER BY PVD_RazonSocial), '[]')
                          FROM PROVEEDORES));
END;
$$;


-- ---- 15. Órdenes de pago -------------------------------------------------------------
CREATE FUNCTION FN_ORDEN_PAGO_JSON(p_orden CHAR(10))
RETURNS JSONB
LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT jsonb_build_object(
        'codigo',     v.OPA_Codigo,
        'orden',      v.OCO_Codigo,
        'recepcion',  v.RCP_Codigo,
        'proveedor',  v.PVD_RazonSocial,
        'fecha',      v.OPA_Fecha,
        'vence',      v.OPA_FechaVencimiento,
        'subtotal',   v.OPA_Subtotal,
        'iva',        v.OPA_Iva,
        'total',      v.OPA_Total,
        'pagado',     v.OPA_Pagado,
        'saldo',      v.OPA_Saldo,
        'estado',     v.OPA_Estado,
        'vencida',    v.OPA_Vencida,
        'abonos',     COALESCE((SELECT jsonb_agg(jsonb_build_object(
                            'codigo', a.ABO_Codigo, 'fecha', a.ABO_Fecha, 'monto', a.ABO_Monto,
                            'cuenta', c.CUE_Nombre, 'referencia', a.ABO_Referencia,
                            'hizo', e.EMP_PrimerNombre || ' ' || e.EMP_PrimerApellido) ORDER BY a.ABO_Fecha, a.ABO_Codigo)
                        FROM ABONOS a
                        JOIN CUENTAS_CONTABLES c ON c.CUE_Codigo = a.CUE_Codigo
                        JOIN EMPLEADOS e         ON e.EMP_Codigo = a.EMP_Codigo
                       WHERE a.OPA_Codigo = v.OPA_Codigo), '[]'))
      FROM VW_ORDENES_PAGO v
     WHERE v.OPA_Codigo = p_orden;
$$;

CREATE FUNCTION FN_ADMIN_PAGOS(p_auth UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SET search_path = public AS $$
BEGIN
    IF NOT FN_TIENE_PERMISO(p_auth, 'pagos.registrar') THEN
        RAISE EXCEPTION 'No tienes permiso para esto.' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object(
        'ordenes', (SELECT COALESCE(jsonb_agg(FN_ORDEN_PAGO_JSON(x.OPA_Codigo)
                                              ORDER BY x.OPA_Estado = 'Pagado', x.OPA_FechaVencimiento, x.OPA_Codigo), '[]')
                      FROM (SELECT OPA_Codigo, OPA_Estado, OPA_FechaVencimiento FROM VW_ORDENES_PAGO
                             ORDER BY OPA_Estado = 'Pagado', OPA_FechaVencimiento DESC LIMIT 200) x),
        'porPagar', (SELECT COALESCE(SUM(OPA_Saldo), 0) FROM VW_ORDENES_PAGO),
        'vencido',  (SELECT COALESCE(SUM(OPA_Saldo), 0) FROM VW_ORDENES_PAGO WHERE OPA_Vencida),
        'cuentas',  (SELECT COALESCE(jsonb_agg(jsonb_build_object('codigo', CUE_Codigo, 'numero', CUE_Numero, 'nombre', CUE_Nombre)
                                               ORDER BY CUE_Numero), '[]')
                       FROM CUENTAS_CONTABLES WHERE CUE_Numero LIKE '1.1.01.%' AND CUE_Tipo = 'DET' AND CUE_Activa));
END;
$$;

CREATE FUNCTION FN_ADMIN_ABONO_CREAR(p_auth UUID, p_orden TEXT, p_datos JSONB)
RETURNS JSONB
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_usu    CHAR(10);
    v_emp    CHAR(10);
    v_monto  TEXT := btrim(COALESCE(p_datos->>'monto', ''));
    v_cuenta TEXT := btrim(COALESCE(p_datos->>'cuenta', ''));
    v_ref    TEXT := NULLIF(btrim(COALESCE(p_datos->>'referencia', '')), '');
BEGIN
    v_usu := FN_EXIGIR_PERMISO(p_auth, 'pagos.registrar');
    SELECT EMP_Codigo INTO v_emp FROM USUARIOS WHERE USU_Codigo = v_usu;
    IF v_emp IS NULL THEN
        RAISE EXCEPTION 'Tu cuenta no está ligada a un empleado, y registrar un pago lo necesita.' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ORDENES_PAGO WHERE OPA_Codigo = p_orden) THEN
        RAISE EXCEPTION 'Esa orden de pago no existe.' USING ERRCODE = '22023';
    END IF;
    IF v_monto !~ '^[0-9]{1,8}([.][0-9]{1,2})?$' OR v_monto::NUMERIC <= 0 THEN
        RAISE EXCEPTION 'El monto tiene que ser mayor que 0 (hasta 2 decimales).' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM CUENTAS_CONTABLES WHERE CUE_Codigo = v_cuenta AND CUE_Numero LIKE '1.1.01.%' AND CUE_Tipo = 'DET' AND CUE_Activa) THEN
        RAISE EXCEPTION 'Elige si sale de caja o de bancos.' USING ERRCODE = '22023';
    END IF;
    IF v_ref IS NOT NULL AND length(v_ref) > 60 THEN
        RAISE EXCEPTION 'La referencia llega a 60 letras.' USING ERRCODE = '22023';
    END IF;
    BEGIN
        INSERT INTO ABONOS (OPA_Codigo, EMP_Codigo, CUE_Codigo, ABO_Monto, ABO_Referencia)
        VALUES (p_orden, v_emp, v_cuenta, v_monto::NUMERIC, v_ref);
    EXCEPTION WHEN raise_exception THEN
        RAISE EXCEPTION '%', SQLERRM USING ERRCODE = '22023';
    END;
    RETURN FN_ORDEN_PAGO_JSON(p_orden);
END;
$$;


-- ---- 16. Quién puede qué -----------------------------------------------------------
ALTER TABLE ORDENES_PAGO ENABLE ROW LEVEL SECURITY;
ALTER TABLE ABONOS ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE ORDENES_PAGO, ABONOS FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE SEQ_ORDENES_PAGO, SEQ_ABONOS FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE VW_ORDENES_PAGO, VW_ORDENES_COMPRA_ESTADO FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE ORDENES_PAGO, ABONOS TO service_role;
GRANT USAGE ON SEQUENCE SEQ_ORDENES_PAGO, SEQ_ABONOS TO service_role;
GRANT SELECT ON TABLE VW_ORDENES_PAGO, VW_ORDENES_COMPRA_ESTADO TO service_role;

REVOKE EXECUTE ON FUNCTION
    FN_UNIDADES_MEDIDA_BASE(), FN_MATERIALES_UNIDADES(), FN_ABONOS_REVISAR(), FN_ABONOS_ASIENTO(), FN_RECEPCIONES_RECIBIR(),
    FN_ADMIN_PROVEEDOR_CONDICIONES(UUID, TEXT, INTEGER),
    FN_ADMIN_RECEPCION_CONFIRMAR(UUID, TEXT, JSONB, TEXT, BOOLEAN), FN_ADMIN_RECEPCION_CANCELAR(UUID, TEXT, TEXT),
    FN_RECETA_JSON(CHAR, CHAR), FN_ADMIN_RECETAS(UUID), FN_ADMIN_RECETA_GUARDAR(UUID, TEXT, TEXT, JSONB),
    FN_MATERIAL_JSON(CHAR), FN_ADMIN_MATERIALES(UUID), FN_ADMIN_MATERIAL_GUARDAR(UUID, TEXT, JSONB),
    FN_ADMIN_METODO_POR_TIPO(UUID, TEXT, TEXT), FN_ADMIN_UNIDAD_CREAR(UUID, JSONB),
    FN_ADMIN_KARDEX_FILTRAR(UUID, JSONB), FN_ORDEN_PAGO_JSON(CHAR), FN_ADMIN_PAGOS(UUID), FN_ADMIN_ABONO_CREAR(UUID, TEXT, JSONB)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
    FN_ADMIN_PROVEEDOR_CONDICIONES(UUID, TEXT, INTEGER),
    FN_ADMIN_RECEPCION_CONFIRMAR(UUID, TEXT, JSONB, TEXT, BOOLEAN), FN_ADMIN_RECEPCION_CANCELAR(UUID, TEXT, TEXT),
    FN_RECETA_JSON(CHAR, CHAR), FN_ADMIN_RECETAS(UUID), FN_ADMIN_RECETA_GUARDAR(UUID, TEXT, TEXT, JSONB),
    FN_MATERIAL_JSON(CHAR), FN_ADMIN_MATERIALES(UUID), FN_ADMIN_MATERIAL_GUARDAR(UUID, TEXT, JSONB),
    FN_ADMIN_METODO_POR_TIPO(UUID, TEXT, TEXT), FN_ADMIN_UNIDAD_CREAR(UUID, JSONB),
    FN_ADMIN_KARDEX_FILTRAR(UUID, JSONB), FN_ORDEN_PAGO_JSON(CHAR), FN_ADMIN_PAGOS(UUID), FN_ADMIN_ABONO_CREAR(UUID, TEXT, JSONB)
TO service_role;


-- ---- 17. Comprobación: si algo no cuadra, la migración entera se deshace ----------
DO $$
DECLARE
    v_mal TEXT;
BEGIN
    SELECT string_agg(m.MAT_Nombre, ', ') INTO v_mal
      FROM MATERIALES m
      JOIN UNIDADES_MEDIDA uc ON uc.UMI_Codigo = m.UMI_CodigoCompra
     WHERE uc.UMI_CodigoBase = m.UMI_CodigoProduccion AND m.MAT_FactorConversion <> uc.UMI_Contenido;
    IF v_mal IS NOT NULL THEN
        RAISE EXCEPTION 'Materiales con un factor que no cuadra con sus unidades: %', v_mal;
    END IF;
    SELECT string_agg(m.MAT_Nombre, ', ') INTO v_mal
      FROM MATERIALES m JOIN UNIDADES_MEDIDA u ON u.UMI_Codigo = m.UMI_CodigoProduccion
     WHERE u.UMI_CodigoBase IS NOT NULL;
    IF v_mal IS NOT NULL THEN
        RAISE EXCEPTION 'Materiales cuya unidad de producción no es base: %', v_mal;
    END IF;
    SELECT string_agg(m.MAT_Nombre, ', ') INTO v_mal
      FROM MATERIALES m JOIN METODOS_COSTEO mc ON mc.MCO_Codigo = m.MCO_Codigo
     WHERE m.MAT_Perecible AND mc.MCO_Sigla NOT IN ('FEFO', 'FIFO');
    IF v_mal IS NOT NULL THEN
        RAISE EXCEPTION 'Perecibles con LIFO o PROM: %', v_mal;
    END IF;
    IF (SELECT count(*) FROM PERMISOS WHERE PER_Nombre IN ('pagos.registrar', 'recetas.gestionar', 'materiales.gestionar')) <> 3 THEN
        RAISE EXCEPTION 'Faltan los permisos nuevos';
    END IF;
END $$;
