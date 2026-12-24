-- ============================================================
-- Migración 006 · Municipio según los límites detallados
-- Pasan al municipio que indican sus coordenadas las 126 mediciones que, según
-- los límites municipales del DANE de 2023, están en otro municipio y a 200 m o
-- más del límite. Siete ya se habían movido en la migración 005, que usó los
-- contornos simplificados.
-- No cambia ningún valor medido, estado ni coordenada.
--
-- Requiere la 005. Se deshace con 006_municipio_limites_2023_deshacer.sql.
-- ============================================================

BEGIN;

CREATE TEMP TABLE cambio (id_punto varchar, anterior varchar, nuevo varchar) ON COMMIT DROP;
INSERT INTO cambio VALUES
    ('GJ-00149','RIO','MAN'), ('GJ-00160','URI','MAN'), ('GJ-00197','URI','MAN'), ('GJ-00205','ALB','MAI'), ('GJ-00209','URI','MAN'),
    ('GJ-00223','HAT','BAR'), ('GJ-00224','HAT','BAR'), ('GJ-00225','HAT','BAR'), ('GJ-00231','HAT','BAR'), ('GJ-00246','ALB','MAI'),
    ('GJ-00248','ALB','MAI'), ('GJ-00251','ALB','MAI'), ('GJ-00252','ALB','MAI'), ('GJ-00275','ALB','MAI'), ('GJ-00300','MAI','MAN'),
    ('GJ-00303','MAI','MAN'), ('GJ-00304','MAI','MAN'), ('GJ-00305','URI','MAN'), ('GJ-00306','URI','MAN'), ('GJ-00311','URI','MAN'),
    ('GJ-00317','URI','MAN'), ('GJ-00320','URI','MAN'), ('GJ-00399','RIO','MAN'), ('GJ-00400','RIO','MAN'), ('GJ-00403','RIO','MAN'),
    ('GJ-00404','RIO','MAN'), ('GJ-00428','ALB','MAI'), ('GJ-00429','ALB','MAI'), ('GJ-00440','URI','MAN'), ('GJ-00447','MAI','MAN'),
    ('GJ-00489','RIO','MAN'), ('GJ-00490','RIO','MAN'), ('GJ-00493','RIO','MAN'), ('GJ-00494','RIO','MAN'), ('GJ-00495','RIO','MAN'),
    ('GJ-00496','RIO','MAN'), ('GJ-00498','RIO','MAN'), ('GJ-00501','RIO','MAN'), ('GJ-00502','RIO','MAN'), ('GJ-00528','RIO','MAN'),
    ('GJ-00529','RIO','MAN'), ('GJ-00530','RIO','MAN'), ('GJ-00538','RIO','MAN'), ('GJ-00546','ALB','MAI'), ('GJ-00549','ALB','MAI'),
    ('GJ-00550','ALB','MAI'), ('GJ-00551','ALB','MAI'), ('GJ-00553','ALB','MAI'), ('GJ-00554','ALB','MAI'), ('GJ-00555','ALB','MAI'),
    ('GJ-00557','ALB','MAI'), ('GJ-00558','ALB','MAI'), ('GJ-00561','ALB','MAI'), ('GJ-00562','ALB','MAI'), ('GJ-00563','ALB','MAI'),
    ('GJ-00564','ALB','MAI'), ('GJ-00572','ALB','MAI'), ('GJ-00573','ALB','MAI'), ('GJ-00574','ALB','MAI'), ('GJ-00575','ALB','MAI'),
    ('GJ-00593','ALB','MAI'), ('GJ-00594','ALB','MAI'), ('GJ-00595','ALB','MAI'), ('GJ-00596','ALB','MAI'), ('GJ-00598','ALB','MAI'),
    ('GJ-00599','ALB','MAI'), ('GJ-00600','ALB','MAI'), ('GJ-00610','ALB','MAI'), ('GJ-00612','ALB','MAI'), ('GJ-00614','ALB','MAI'),
    ('GJ-00615','ALB','MAI'), ('GJ-00620','MAI','MAN'), ('GJ-00666','MAI','RIO'), ('GJ-00668','MAI','RIO'), ('GJ-00671','MAI','RIO'),
    ('GJ-00805','ALB','MAI'), ('GJ-00865','ALB','MAI'), ('GJ-00866','ALB','MAI'), ('GJ-00867','ALB','MAI'), ('GJ-00868','ALB','MAI'),
    ('GJ-00869','ALB','MAI'), ('GJ-00870','ALB','MAI'), ('GJ-00871','ALB','MAI'), ('GJ-00879','ALB','MAI'), ('GJ-00881','ALB','MAI'),
    ('GJ-00882','ALB','MAI'), ('GJ-00883','ALB','MAI'), ('GJ-00912','ALB','MAI'), ('GJ-01146','HAT','RIO'), ('GJ-01209','SJC','VIL'),
    ('GJ-01210','SJC','VIL'), ('GJ-01236','SJC','MOL'), ('GJ-01237','SJC','MOL'), ('GJ-01245','FON','DIS'), ('GJ-01246','FON','DIS'),
    ('GJ-01264','SJC','MOL'), ('GJ-01266','SJC','MOL'), ('GJ-01267','SJC','MOL'), ('GJ-01270','SJC','MOL'), ('GJ-01283','DIS','FON'),
    ('GJ-01285','HAT','BAR'), ('GJ-01286','HAT','BAR'), ('GJ-01317','URM','JAG'), ('GJ-01320','URM','JAG'), ('GJ-01350','VIL','URM'),
    ('GJ-01389','SJC','MOL'), ('GJ-01400','SJC','VIL'), ('GJ-01401','SJC','VIL'), ('GJ-01403','SJC','VIL'), ('GJ-01404','SJC','MOL'),
    ('GJ-01408','MOL','VIL'), ('GJ-01432','URI','MAN'), ('GJ-01433','MAI','MAN'), ('GJ-01460','FON','BAR'), ('GJ-01500','FON','SJC'),
    ('GJ-01501','FON','SJC'), ('GJ-01503','FON','SJC'), ('GJ-01504','FON','SJC'), ('GJ-01505','FON','SJC'), ('GJ-01506','FON','SJC'),
    ('GJ-01509','FON','SJC'), ('GJ-01532','DIB','RIO'), ('GJ-01533','DIB','RIO'), ('GJ-01709','ALB','BAR'), ('GJ-01724','ALB','MAI'),
    ('GJ-01725','MAI','MAN');

DO $$
DECLARE n int;
BEGIN
  -- Si alguna medición ya no está en el municipio esperado, no se cambia nada
  SELECT count(*) INTO n
  FROM cambio c
  JOIN dim_punto     p ON p.id_punto = c.id_punto AND p.id_municipio = c.anterior
  JOIN fact_medicion f ON f.id_punto = c.id_punto AND f.id_municipio = c.anterior;
  IF n <> 126 THEN
    RAISE EXCEPTION 'Se esperaban 126 mediciones en su municipio anterior y hay %', n;
  END IF;

  UPDATE dim_punto     p SET id_municipio = c.nuevo FROM cambio c WHERE p.id_punto = c.id_punto;
  UPDATE fact_medicion f SET id_municipio = c.nuevo FROM cambio c WHERE f.id_punto = c.id_punto;
END $$;

COMMIT;
