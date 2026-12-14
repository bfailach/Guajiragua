-- 003_registrar_medicion.sql
-- Función que usa POST /api/puntos (página de Administración) para registrar
-- un punto nuevo con su medición, todo en una sola transacción:
--   1. asigna el siguiente código GJ-NNNNN,
--   2. crea la fecha en dim_tiempo si no existe,
--   3. inserta el punto en dim_punto y la medición en fact_medicion.
-- Si algo falla, no queda nada a medias.
--
-- El estado (Apta / Precaución / Crítico) lo calcula la API con
-- api/calidad.py y llega ya resuelto en p->>'estado'.
--
-- Ejecutar una vez en el editor SQL de Supabase, después de
-- 002_seguridad_rls.sql. Volver a ejecutarlo solo reemplaza la función.

CREATE OR REPLACE FUNCTION registrar_medicion(p jsonb)
RETURNS json
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_fecha     date := (p->>'fecha')::date;
  v_temporada text := p->>'temporada';
  v_num       integer;
  v_id_punto  text;
  v_id_med    text;
  v_id_tiempo integer;
  v_muni      record;
BEGIN
  -- Un registro a la vez, para que dos altas simultáneas no reciban el mismo código
  PERFORM pg_advisory_xact_lock(hashtext('guajiragua.registrar_medicion'));

  SELECT nombre, zona INTO v_muni
  FROM dim_municipio WHERE id_municipio = p->>'muni';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Municipio desconocido: %', p->>'muni';
  END IF;

  SELECT COALESCE(MAX(substring(id_punto FROM '^GJ-(\d+)$')::integer), 0) + 1
    INTO v_num FROM dim_punto;
  v_id_punto := 'GJ-' || lpad(v_num::text, 5, '0');
  v_id_med   := v_id_punto || '-' || CASE WHEN v_temporada = 'Seca' THEN 'S' ELSE 'H' END;

  -- Fecha en dim_tiempo (el contador se alinea por si hubo cargas con id explícito)
  SELECT id_tiempo INTO v_id_tiempo
  FROM dim_tiempo WHERE fecha = v_fecha AND temporada = v_temporada;
  IF v_id_tiempo IS NULL THEN
    PERFORM setval(pg_get_serial_sequence('dim_tiempo', 'id_tiempo'),
                   (SELECT COALESCE(MAX(id_tiempo), 0) + 1 FROM dim_tiempo), false);
    INSERT INTO dim_tiempo (fecha, anio, mes, trimestre, nombre_mes, temporada)
    VALUES (v_fecha,
            EXTRACT(YEAR FROM v_fecha),
            EXTRACT(MONTH FROM v_fecha),
            'Q' || EXTRACT(QUARTER FROM v_fecha),
            to_char(v_fecha, 'FMMonth'),
            v_temporada)
    RETURNING id_tiempo INTO v_id_tiempo;
  END IF;

  INSERT INTO dim_punto (id_punto, id_municipio, tipo, uso, metodo, lat, lon, prof_m, activo)
  VALUES (v_id_punto, p->>'muni', p->>'tipo', p->>'uso', p->>'metodo',
          (p->>'lat')::numeric, (p->>'lon')::numeric, (p->>'prof')::numeric, TRUE);

  INSERT INTO fact_medicion (id_medicion, id_punto, id_municipio, id_tiempo,
                             ph, conductividad, salinidad, temperatura, std_mg_l, estado)
  VALUES (v_id_med, v_id_punto, p->>'muni', v_id_tiempo,
          (p->>'ph')::numeric, (p->>'cond')::numeric, (p->>'sal')::numeric,
          (p->>'temp')::numeric, (p->>'std')::numeric, p->>'estado');

  RETURN json_build_object(
    'id_medicion', v_id_med,
    'id_punto',    v_id_punto,
    'muniName',    v_muni.nombre,
    'zona',        v_muni.zona
  );
END;
$$;

-- Solo la API (clave secreta) puede ejecutarla
REVOKE EXECUTE ON FUNCTION registrar_medicion(jsonb) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION registrar_medicion(jsonb) TO service_role;
