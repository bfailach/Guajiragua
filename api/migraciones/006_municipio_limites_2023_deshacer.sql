-- Deshace la migración 006: devuelve las 126 mediciones a su municipio anterior.
-- Para deshacer también la 005, ejecutar primero este archivo.

BEGIN;

CREATE TEMP TABLE cambio (id_punto varchar, anterior varchar, nuevo varchar) ON COMMIT DROP;
INSERT INTO cambio VALUES
    ('GJ-00149','MAN','RIO'), ('GJ-00160','MAN','URI'), ('GJ-00197','MAN','URI'), ('GJ-00205','MAI','ALB'), ('GJ-00209','MAN','URI'),
    ('GJ-00223','BAR','HAT'), ('GJ-00224','BAR','HAT'), ('GJ-00225','BAR','HAT'), ('GJ-00231','BAR','HAT'), ('GJ-00246','MAI','ALB'),
    ('GJ-00248','MAI','ALB'), ('GJ-00251','MAI','ALB'), ('GJ-00252','MAI','ALB'), ('GJ-00275','MAI','ALB'), ('GJ-00300','MAN','MAI'),
    ('GJ-00303','MAN','MAI'), ('GJ-00304','MAN','MAI'), ('GJ-00305','MAN','URI'), ('GJ-00306','MAN','URI'), ('GJ-00311','MAN','URI'),
    ('GJ-00317','MAN','URI'), ('GJ-00320','MAN','URI'), ('GJ-00399','MAN','RIO'), ('GJ-00400','MAN','RIO'), ('GJ-00403','MAN','RIO'),
    ('GJ-00404','MAN','RIO'), ('GJ-00428','MAI','ALB'), ('GJ-00429','MAI','ALB'), ('GJ-00440','MAN','URI'), ('GJ-00447','MAN','MAI'),
    ('GJ-00489','MAN','RIO'), ('GJ-00490','MAN','RIO'), ('GJ-00493','MAN','RIO'), ('GJ-00494','MAN','RIO'), ('GJ-00495','MAN','RIO'),
    ('GJ-00496','MAN','RIO'), ('GJ-00498','MAN','RIO'), ('GJ-00501','MAN','RIO'), ('GJ-00502','MAN','RIO'), ('GJ-00528','MAN','RIO'),
    ('GJ-00529','MAN','RIO'), ('GJ-00530','MAN','RIO'), ('GJ-00538','MAN','RIO'), ('GJ-00546','MAI','ALB'), ('GJ-00549','MAI','ALB'),
    ('GJ-00550','MAI','ALB'), ('GJ-00551','MAI','ALB'), ('GJ-00553','MAI','ALB'), ('GJ-00554','MAI','ALB'), ('GJ-00555','MAI','ALB'),
    ('GJ-00557','MAI','ALB'), ('GJ-00558','MAI','ALB'), ('GJ-00561','MAI','ALB'), ('GJ-00562','MAI','ALB'), ('GJ-00563','MAI','ALB'),
    ('GJ-00564','MAI','ALB'), ('GJ-00572','MAI','ALB'), ('GJ-00573','MAI','ALB'), ('GJ-00574','MAI','ALB'), ('GJ-00575','MAI','ALB'),
    ('GJ-00593','MAI','ALB'), ('GJ-00594','MAI','ALB'), ('GJ-00595','MAI','ALB'), ('GJ-00596','MAI','ALB'), ('GJ-00598','MAI','ALB'),
    ('GJ-00599','MAI','ALB'), ('GJ-00600','MAI','ALB'), ('GJ-00610','MAI','ALB'), ('GJ-00612','MAI','ALB'), ('GJ-00614','MAI','ALB'),
    ('GJ-00615','MAI','ALB'), ('GJ-00620','MAN','MAI'), ('GJ-00666','RIO','MAI'), ('GJ-00668','RIO','MAI'), ('GJ-00671','RIO','MAI'),
    ('GJ-00805','MAI','ALB'), ('GJ-00865','MAI','ALB'), ('GJ-00866','MAI','ALB'), ('GJ-00867','MAI','ALB'), ('GJ-00868','MAI','ALB'),
    ('GJ-00869','MAI','ALB'), ('GJ-00870','MAI','ALB'), ('GJ-00871','MAI','ALB'), ('GJ-00879','MAI','ALB'), ('GJ-00881','MAI','ALB'),
    ('GJ-00882','MAI','ALB'), ('GJ-00883','MAI','ALB'), ('GJ-00912','MAI','ALB'), ('GJ-01146','RIO','HAT'), ('GJ-01209','VIL','SJC'),
    ('GJ-01210','VIL','SJC'), ('GJ-01236','MOL','SJC'), ('GJ-01237','MOL','SJC'), ('GJ-01245','DIS','FON'), ('GJ-01246','DIS','FON'),
    ('GJ-01264','MOL','SJC'), ('GJ-01266','MOL','SJC'), ('GJ-01267','MOL','SJC'), ('GJ-01270','MOL','SJC'), ('GJ-01283','FON','DIS'),
    ('GJ-01285','BAR','HAT'), ('GJ-01286','BAR','HAT'), ('GJ-01317','JAG','URM'), ('GJ-01320','JAG','URM'), ('GJ-01350','URM','VIL'),
    ('GJ-01389','MOL','SJC'), ('GJ-01400','VIL','SJC'), ('GJ-01401','VIL','SJC'), ('GJ-01403','VIL','SJC'), ('GJ-01404','MOL','SJC'),
    ('GJ-01408','VIL','MOL'), ('GJ-01432','MAN','URI'), ('GJ-01433','MAN','MAI'), ('GJ-01460','BAR','FON'), ('GJ-01500','SJC','FON'),
    ('GJ-01501','SJC','FON'), ('GJ-01503','SJC','FON'), ('GJ-01504','SJC','FON'), ('GJ-01505','SJC','FON'), ('GJ-01506','SJC','FON'),
    ('GJ-01509','SJC','FON'), ('GJ-01532','RIO','DIB'), ('GJ-01533','RIO','DIB'), ('GJ-01709','BAR','ALB'), ('GJ-01724','MAI','ALB'),
    ('GJ-01725','MAN','MAI');

DO $$
DECLARE n int;
BEGIN
  -- Si alguna medición ya no está en el municipio esperado, no se cambia nada
  SELECT count(*) INTO n
  FROM cambio c
  JOIN dim_punto     p ON p.id_punto = c.id_punto AND p.id_municipio = c.anterior
  JOIN fact_medicion f ON f.id_punto = c.id_punto AND f.id_municipio = c.anterior;
  IF n <> 126 THEN
    RAISE EXCEPTION 'Se esperaban 126 mediciones en su municipio corregido y hay %', n;
  END IF;

  UPDATE dim_punto     p SET id_municipio = c.nuevo FROM cambio c WHERE p.id_punto = c.id_punto;
  UPDATE fact_medicion f SET id_municipio = c.nuevo FROM cambio c WHERE f.id_punto = c.id_punto;
END $$;

COMMIT;
