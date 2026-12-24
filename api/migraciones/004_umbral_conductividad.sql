-- 004_umbral_conductividad.sql
-- Precaución desde 1.000 µS/cm (antes 2.500), el máximo para agua de consumo de la
-- Resolución 2115 de 2007, artículo 3. Recalcula el estado de las mediciones ya
-- cargadas y actualiza el código de las alertas.
--
-- Ejecutar una vez en el editor SQL de Supabase. Es idempotente. No cambia ningún
-- valor medido: solo la columna estado, que se deriva de ellos.
--
-- Para ver el efecto antes de aplicarlo:
--   SELECT estado, count(*) FILTER (WHERE conductividad > 1000) AS sobre_1000, count(*)
--   FROM fact_medicion GROUP BY estado;

BEGIN;

UPDATE fact_medicion SET estado = CASE
    WHEN conductividad > 5000 OR salinidad > 4.0 OR ph < 6.0 OR ph > 9.0 THEN 'Crítico'
    WHEN conductividad > 1000 OR ph < 6.5 OR ph > 8.5                     THEN 'Precaución'
    ELSE 'Apta'
  END;

CREATE OR REPLACE FUNCTION get_alertas(p_limit int DEFAULT 50)
RETURNS json
LANGUAGE sql STABLE AS $$
  SELECT json_agg(row_to_json(q))
  FROM (
    SELECT
      f.id_medicion,
      f.id_punto,
      m.nombre        AS muni,
      m.id_municipio,
      p.tipo,
      t.temporada,
      t.fecha::text   AS fecha,
      f.ph,
      f.conductividad,
      f.salinidad,
      f.estado,
      CASE
        WHEN f.salinidad     > 4.0  THEN 'crit'
        WHEN f.conductividad > 5000 THEN 'crit'
        WHEN f.ph < 6.0 OR f.ph > 9.0 THEN 'crit'
        ELSE 'warn'
      END AS severidad,
      CASE
        WHEN f.conductividad > 5000 THEN 'COND > 5.000'
        WHEN f.salinidad     > 4.0  THEN 'SAL > 4,0'
        WHEN f.ph < 6.0             THEN 'pH < 6,0'
        WHEN f.ph > 9.0             THEN 'pH > 9,0'
        WHEN f.conductividad > 1000 THEN 'COND > 1.000'
        WHEN f.ph < 6.5             THEN 'pH < 6,5'
        ELSE 'pH > 8,5'
      END AS codigo
    FROM fact_medicion f
    JOIN dim_punto     p ON p.id_punto      = f.id_punto
    JOIN dim_municipio m ON m.id_municipio  = f.id_municipio
    JOIN dim_tiempo    t ON t.id_tiempo     = f.id_tiempo
    WHERE f.estado IN ('Crítico', 'Precaución')
    ORDER BY
      CASE f.estado WHEN 'Crítico' THEN 0 ELSE 1 END,
      t.fecha DESC
    LIMIT p_limit
  ) q;
$$;

COMMIT;
