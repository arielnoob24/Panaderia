-- Registrar una tanda: si no alcanza, el mensaje dice TODOS los materiales que
-- faltan y cuánto (antes paraba en el primero), y cuánto hay caducado de cada
-- uno, porque lo caducado no cuenta. Mismo texto que bd/BD_EL_TRADICIONAL.sql.

-- Una cantidad para leerla: 2500 g -> "2,5 kg", 1500 ml -> "1,5 L"; las
-- unidades se redondean hacia arriba (media unidad de huevo es un huevo).
CREATE FUNCTION FN_CANTIDAD_TEXTO(p_cantidad NUMERIC, p_unidad TEXT)
RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN p_unidad = 'u' THEN ceil(p_cantidad)::TEXT || ' u'
        WHEN p_unidad IN ('g', 'ml') AND p_cantidad >= 1000 THEN
            replace(trim_scale(round(p_cantidad / 1000, 2))::TEXT, '.', ',')
            || CASE p_unidad WHEN 'g' THEN ' kg' ELSE ' L' END
        ELSE replace(trim_scale(round(p_cantidad, 2))::TEXT, '.', ',') || ' ' || p_unidad
    END;
$$;

CREATE OR REPLACE FUNCTION FN_ORDENES_PRODUCCION_APROBAR()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
    v_receta    RECORD;
    v_lote      RECORD;
    v_falta     NUMERIC(14,3);
    v_toma      NUMERIC(14,3);
    v_promedio  NUMERIC(18,10);
    v_caducado  NUMERIC(14,3);
    v_faltantes TEXT[] := '{}';
    v_costo     NUMERIC(12,2);
    v_asiento   CHAR(10);
BEGIN
    IF NEW.ORP_Estado <> 'APR' OR OLD.ORP_Estado = 'APR' THEN
        RETURN NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM RECETAS
                    WHERE PRO_Codigo = NEW.PRO_Codigo AND TAM_Codigo = NEW.TAM_Codigo) THEN
        RAISE EXCEPTION 'El producto % en el tamaño % no tiene receta', NEW.PRO_Codigo, NEW.TAM_Codigo;
    END IF;

    FOR v_receta IN
        SELECT r.MAT_Codigo, m.MAT_Nombre, mc.MCO_Sigla, u.UMI_Abreviatura,
               r.RCT_Cantidad * NEW.ORP_Cantidad AS necesita
          FROM RECETAS r
          JOIN MATERIALES m      ON m.MAT_Codigo = r.MAT_Codigo
          JOIN METODOS_COSTEO mc ON mc.MCO_Codigo = m.MCO_Codigo
          JOIN UNIDADES_MEDIDA u ON u.UMI_Codigo = m.UMI_CodigoProduccion
         WHERE r.PRO_Codigo = NEW.PRO_Codigo
           AND r.TAM_Codigo = NEW.TAM_Codigo
    LOOP
        v_falta := v_receta.necesita;
        v_promedio := NULL;
        IF v_receta.MCO_Sigla = 'PROM' THEN
            SELECT SUM(LMA_Saldo * LMA_CostoUnitario) / NULLIF(SUM(LMA_Saldo), 0)
              INTO v_promedio
              FROM VW_LOTES_SALDO
             WHERE MAT_Codigo = v_receta.MAT_Codigo
               AND LMA_Disponible;
        END IF;

        FOR v_lote IN
            SELECT LMA_Codigo, LMA_Saldo, LMA_CostoUnitario
              FROM VW_LOTES_SALDO
             WHERE MAT_Codigo = v_receta.MAT_Codigo
               AND LMA_Disponible
             ORDER BY CASE WHEN v_receta.MCO_Sigla = 'FEFO' THEN LMA_FechaCaducidad END ASC NULLS LAST,
                      CASE WHEN v_receta.MCO_Sigla = 'LIFO' THEN LMA_FechaIngreso END DESC,
                      LMA_FechaIngreso,
                      LMA_Codigo
        LOOP
            EXIT WHEN v_falta <= 0;
            v_toma := LEAST(v_lote.LMA_Saldo, v_falta);
            INSERT INTO CONSUMOS_PRODUCCION (ORP_Codigo, LMA_Codigo, CPR_Cantidad, CPR_CostoUnitario)
            VALUES (NEW.ORP_Codigo, v_lote.LMA_Codigo, v_toma, COALESCE(v_promedio, v_lote.LMA_CostoUnitario));
            v_falta := v_falta - v_toma;
        END LOOP;

        IF v_falta > 0 THEN
            SELECT SUM(LMA_Saldo) INTO v_caducado
              FROM VW_LOTES_SALDO
             WHERE MAT_Codigo = v_receta.MAT_Codigo
               AND LMA_Recibido AND LMA_Caducado AND LMA_Saldo > 0;
            v_faltantes := v_faltantes
                || (v_receta.MAT_Nombre || ' ' || FN_CANTIDAD_TEXTO(v_falta, v_receta.UMI_Abreviatura)
                    || CASE WHEN v_caducado > 0
                            THEN ' (hay ' || FN_CANTIDAD_TEXTO(v_caducado, v_receta.UMI_Abreviatura) || ' caducado)'
                            ELSE '' END);
        END IF;
    END LOOP;

    IF cardinality(v_faltantes) > 0 THEN
        RAISE EXCEPTION 'No alcanza para esta tanda. Falta: %.', array_to_string(v_faltantes, '; ');
    END IF;

    SELECT ROUND(SUM(CPR_Cantidad * CPR_CostoUnitario), 2) INTO v_costo
      FROM CONSUMOS_PRODUCCION
     WHERE ORP_Codigo = NEW.ORP_Codigo;
    v_asiento := FN_ASIENTO_NUEVO('PRO', NEW.ORP_Codigo, 'Producción, orden ' || NEW.ORP_Codigo);
    PERFORM FN_ASIENTO_LINEA(v_asiento, '1.1.03.02', v_costo, 0);
    PERFORM FN_ASIENTO_LINEA(v_asiento, '1.1.03.01', 0, v_costo);
    RETURN NULL;
END;
$$;

ALTER FUNCTION FN_CANTIDAD_TEXTO(NUMERIC, TEXT) SET search_path = public;
ALTER FUNCTION FN_ORDENES_PRODUCCION_APROBAR() SET search_path = public;
REVOKE ALL ON FUNCTION FN_CANTIDAD_TEXTO(NUMERIC, TEXT) FROM PUBLIC, anon, authenticated;
