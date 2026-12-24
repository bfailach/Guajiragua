-- ============================================================
-- Migración 005 · Municipio según las coordenadas
-- El municipio se había asignado por cercanía a la cabecera. Aquí pasan al
-- municipio que indican sus coordenadas las 400 mediciones que estaban a 2 km o
-- más del límite del asignado, y se agregan cuatro municipios que faltaban.
-- No cambia ningún valor medido, estado ni coordenada.
--
-- Se deshace con 005_municipio_por_coordenadas_deshacer.sql.
-- Códigos DANE: guajira-municipios.geojson. La posición es la de la cabecera.
-- ============================================================

BEGIN;

INSERT INTO dim_municipio (id_municipio, nombre, zona, lat, lon, codigo_dane) VALUES
  ('MOL', 'El Molino',           'Baja', 10.65, -72.92, '44110'),
  ('JAG', 'La Jagua del Pilar',  'Baja', 10.51, -73.07, '44420'),
  ('URM', 'Urumita',             'Baja', 10.56, -73.01, '44855'),
  ('VIL', 'Villanueva',          'Baja', 10.60, -72.98, '44874')
ON CONFLICT (id_municipio) DO NOTHING;

CREATE TEMP TABLE cambio (id_punto varchar, anterior varchar, nuevo varchar) ON COMMIT DROP;
INSERT INTO cambio VALUES
    ('GJ-00135','RIO','MAN'), ('GJ-00148','RIO','MAN'), ('GJ-00322','MAI','MAN'), ('GJ-00334','RIO','MAN'), ('GJ-00335','RIO','MAN'),
    ('GJ-00336','RIO','MAN'), ('GJ-00337','RIO','MAN'), ('GJ-00338','RIO','MAN'), ('GJ-00339','RIO','MAN'), ('GJ-00356','RIO','MAN'),
    ('GJ-00357','RIO','MAN'), ('GJ-00358','RIO','MAN'), ('GJ-00359','RIO','MAN'), ('GJ-00360','RIO','MAN'), ('GJ-00361','RIO','MAN'),
    ('GJ-00362','RIO','MAN'), ('GJ-00363','RIO','MAN'), ('GJ-00364','RIO','MAN'), ('GJ-00365','RIO','MAN'), ('GJ-00366','RIO','MAN'),
    ('GJ-00369','RIO','MAN'), ('GJ-00370','RIO','MAN'), ('GJ-00371','RIO','MAN'), ('GJ-00372','RIO','MAN'), ('GJ-00373','RIO','MAN'),
    ('GJ-00376','RIO','MAN'), ('GJ-00377','RIO','MAN'), ('GJ-00378','RIO','MAN'), ('GJ-00379','RIO','MAN'), ('GJ-00380','RIO','MAN'),
    ('GJ-00381','RIO','MAN'), ('GJ-00382','RIO','MAN'), ('GJ-00383','RIO','MAN'), ('GJ-00384','RIO','MAN'), ('GJ-00385','RIO','MAN'),
    ('GJ-00386','RIO','MAN'), ('GJ-00387','RIO','MAN'), ('GJ-00388','RIO','MAN'), ('GJ-00389','RIO','MAN'), ('GJ-00390','RIO','MAN'),
    ('GJ-00391','RIO','MAN'), ('GJ-00392','RIO','MAN'), ('GJ-00393','RIO','MAN'), ('GJ-00394','RIO','MAN'), ('GJ-00395','RIO','MAN'),
    ('GJ-00396','RIO','MAN'), ('GJ-00397','RIO','MAN'), ('GJ-00398','RIO','MAN'), ('GJ-00405','RIO','MAN'), ('GJ-00406','RIO','MAN'),
    ('GJ-00407','RIO','MAN'), ('GJ-00408','RIO','MAN'), ('GJ-00409','RIO','MAN'), ('GJ-00410','RIO','MAN'), ('GJ-00411','RIO','MAN'),
    ('GJ-00412','RIO','MAN'), ('GJ-00413','RIO','MAN'), ('GJ-00414','RIO','MAN'), ('GJ-00416','RIO','MAN'), ('GJ-00417','RIO','MAN'),
    ('GJ-00418','RIO','MAN'), ('GJ-00419','RIO','MAN'), ('GJ-00420','RIO','MAN'), ('GJ-00423','RIO','MAN'), ('GJ-00424','RIO','MAN'),
    ('GJ-00441','URI','MAN'), ('GJ-00446','MAI','MAN'), ('GJ-00462','RIO','MAN'), ('GJ-00463','RIO','MAN'), ('GJ-00464','DIB','RIO'),
    ('GJ-00465','DIB','RIO'), ('GJ-00466','DIB','RIO'), ('GJ-00467','DIB','RIO'), ('GJ-00474','RIO','MAN'), ('GJ-00475','RIO','MAN'),
    ('GJ-00476','RIO','MAN'), ('GJ-00477','RIO','MAN'), ('GJ-00478','RIO','MAN'), ('GJ-00479','RIO','MAN'), ('GJ-00480','RIO','MAN'),
    ('GJ-00481','RIO','MAN'), ('GJ-00482','RIO','MAN'), ('GJ-00483','RIO','MAN'), ('GJ-00484','RIO','MAN'), ('GJ-00485','RIO','MAN'),
    ('GJ-00486','RIO','MAN'), ('GJ-00487','ALB','MAN'), ('GJ-00491','RIO','MAN'), ('GJ-00497','RIO','MAN'), ('GJ-00540','ALB','MAI'),
    ('GJ-00541','ALB','MAI'), ('GJ-00542','ALB','MAI'), ('GJ-00543','ALB','MAI'), ('GJ-00544','ALB','MAI'), ('GJ-00545','ALB','MAI'),
    ('GJ-00547','ALB','MAI'), ('GJ-00548','ALB','MAI'), ('GJ-00617','ALB','MAI'), ('GJ-00621','MAI','MAN'), ('GJ-00622','ALB','MAN'),
    ('GJ-00623','MAI','MAN'), ('GJ-00625','ALB','MAI'), ('GJ-00626','ALB','MAI'), ('GJ-00635','MAI','MAN'), ('GJ-00637','MAI','MAN'),
    ('GJ-00647','ALB','MAI'), ('GJ-00648','ALB','MAI'), ('GJ-00649','ALB','MAI'), ('GJ-00650','ALB','MAI'), ('GJ-00651','ALB','MAI'),
    ('GJ-00652','ALB','MAN'), ('GJ-00653','ALB','MAN'), ('GJ-00654','ALB','MAN'), ('GJ-00655','ALB','MAN'), ('GJ-00660','ALB','MAN'),
    ('GJ-00661','ALB','MAN'), ('GJ-00662','ALB','MAI'), ('GJ-00663','ALB','MAI'), ('GJ-00664','ALB','MAI'), ('GJ-00665','ALB','MAI'),
    ('GJ-00666','ALB','MAI'), ('GJ-00667','ALB','MAI'), ('GJ-00668','ALB','MAI'), ('GJ-00669','ALB','RIO'), ('GJ-00670','ALB','MAI'),
    ('GJ-00671','ALB','MAI'), ('GJ-00672','ALB','RIO'), ('GJ-00673','ALB','RIO'), ('GJ-00674','ALB','RIO'), ('GJ-00721','HAT','RIO'),
    ('GJ-00722','HAT','RIO'), ('GJ-00723','HAT','RIO'), ('GJ-00726','HAT','RIO'), ('GJ-00731','HAT','RIO'), ('GJ-00732','HAT','RIO'),
    ('GJ-00744','HAT','RIO'), ('GJ-00745','HAT','RIO'), ('GJ-00746','HAT','RIO'), ('GJ-00747','HAT','RIO'), ('GJ-00748','HAT','RIO'),
    ('GJ-00749','HAT','RIO'), ('GJ-00750','HAT','RIO'), ('GJ-00751','HAT','RIO'), ('GJ-00752','HAT','RIO'), ('GJ-00753','HAT','RIO'),
    ('GJ-00754','ALB','RIO'), ('GJ-00755','HAT','RIO'), ('GJ-00756','ALB','RIO'), ('GJ-00757','HAT','RIO'), ('GJ-00758','HAT','RIO'),
    ('GJ-00759','HAT','RIO'), ('GJ-00760','HAT','RIO'), ('GJ-00761','HAT','RIO'), ('GJ-00762','HAT','RIO'), ('GJ-00763','HAT','RIO'),
    ('GJ-00764','HAT','RIO'), ('GJ-00765','HAT','RIO'), ('GJ-00766','HAT','RIO'), ('GJ-00767','HAT','RIO'), ('GJ-00768','HAT','RIO'),
    ('GJ-00769','HAT','RIO'), ('GJ-00784','DIB','RIO'), ('GJ-00798','ALB','MAI'), ('GJ-00807','MAI','MAN'), ('GJ-00808','MAI','MAN'),
    ('GJ-00862','ALB','MAI'), ('GJ-00863','ALB','MAI'), ('GJ-00864','ALB','MAI'), ('GJ-00872','ALB','MAI'), ('GJ-00911','ALB','MAI'),
    ('GJ-00982','ALB','MAI'), ('GJ-00983','ALB','MAI'), ('GJ-00984','ALB','MAI'), ('GJ-00985','ALB','MAI'), ('GJ-01056','HAT','RIO'),
    ('GJ-01057','HAT','RIO'), ('GJ-01058','HAT','RIO'), ('GJ-01059','HAT','RIO'), ('GJ-01060','HAT','RIO'), ('GJ-01073','ALB','RIO'),
    ('GJ-01074','ALB','RIO'), ('GJ-01075','ALB','RIO'), ('GJ-01076','ALB','RIO'), ('GJ-01077','ALB','RIO'), ('GJ-01078','ALB','RIO'),
    ('GJ-01079','ALB','RIO'), ('GJ-01080','ALB','RIO'), ('GJ-01081','ALB','RIO'), ('GJ-01086','HAT','RIO'), ('GJ-01087','HAT','RIO'),
    ('GJ-01088','HAT','RIO'), ('GJ-01089','HAT','RIO'), ('GJ-01090','HAT','RIO'), ('GJ-01091','HAT','RIO'), ('GJ-01092','HAT','RIO'),
    ('GJ-01093','HAT','RIO'), ('GJ-01094','HAT','RIO'), ('GJ-01095','HAT','RIO'), ('GJ-01105','ALB','RIO'), ('GJ-01106','ALB','RIO'),
    ('GJ-01107','ALB','RIO'), ('GJ-01109','ALB','RIO'), ('GJ-01110','ALB','RIO'), ('GJ-01111','ALB','RIO'), ('GJ-01112','HAT','RIO'),
    ('GJ-01113','HAT','RIO'), ('GJ-01114','HAT','RIO'), ('GJ-01115','HAT','RIO'), ('GJ-01116','HAT','RIO'), ('GJ-01117','HAT','RIO'),
    ('GJ-01118','HAT','RIO'), ('GJ-01119','HAT','RIO'), ('GJ-01120','HAT','RIO'), ('GJ-01121','HAT','RIO'), ('GJ-01122','HAT','RIO'),
    ('GJ-01123','HAT','RIO'), ('GJ-01124','HAT','RIO'), ('GJ-01125','HAT','RIO'), ('GJ-01126','HAT','RIO'), ('GJ-01127','HAT','RIO'),
    ('GJ-01128','HAT','RIO'), ('GJ-01129','HAT','RIO'), ('GJ-01130','HAT','RIO'), ('GJ-01131','HAT','RIO'), ('GJ-01132','DIB','RIO'),
    ('GJ-01133','DIB','RIO'), ('GJ-01134','DIB','RIO'), ('GJ-01135','DIB','RIO'), ('GJ-01136','DIB','RIO'), ('GJ-01139','ALB','HAT'),
    ('GJ-01140','ALB','HAT'), ('GJ-01141','ALB','HAT'), ('GJ-01148','HAT','RIO'), ('GJ-01149','HAT','RIO'), ('GJ-01150','HAT','RIO'),
    ('GJ-01151','HAT','RIO'), ('GJ-01152','HAT','RIO'), ('GJ-01153','HAT','RIO'), ('GJ-01154','HAT','RIO'), ('GJ-01155','HAT','RIO'),
    ('GJ-01156','HAT','RIO'), ('GJ-01157','HAT','RIO'), ('GJ-01158','HAT','RIO'), ('GJ-01159','HAT','RIO'), ('GJ-01160','HAT','RIO'),
    ('GJ-01161','HAT','RIO'), ('GJ-01162','HAT','RIO'), ('GJ-01163','DIB','RIO'), ('GJ-01164','DIB','RIO'), ('GJ-01165','DIB','RIO'),
    ('GJ-01166','DIB','RIO'), ('GJ-01211','SJC','VIL'), ('GJ-01212','SJC','VIL'), ('GJ-01225','SJC','VIL'), ('GJ-01268','SJC','MOL'),
    ('GJ-01269','SJC','MOL'), ('GJ-01301','SJC','JAG'), ('GJ-01302','SJC','JAG'), ('GJ-01303','SJC','JAG'), ('GJ-01304','SJC','JAG'),
    ('GJ-01305','SJC','JAG'), ('GJ-01306','SJC','JAG'), ('GJ-01307','SJC','JAG'), ('GJ-01308','SJC','JAG'), ('GJ-01309','SJC','JAG'),
    ('GJ-01310','SJC','JAG'), ('GJ-01311','SJC','JAG'), ('GJ-01312','SJC','JAG'), ('GJ-01313','SJC','JAG'), ('GJ-01314','SJC','JAG'),
    ('GJ-01315','SJC','JAG'), ('GJ-01316','SJC','JAG'), ('GJ-01317','SJC','URM'), ('GJ-01318','SJC','JAG'), ('GJ-01319','SJC','JAG'),
    ('GJ-01320','SJC','URM'), ('GJ-01321','SJC','URM'), ('GJ-01322','SJC','URM'), ('GJ-01323','SJC','URM'), ('GJ-01324','SJC','URM'),
    ('GJ-01325','SJC','URM'), ('GJ-01326','SJC','URM'), ('GJ-01327','SJC','URM'), ('GJ-01328','SJC','URM'), ('GJ-01329','SJC','URM'),
    ('GJ-01330','SJC','URM'), ('GJ-01331','SJC','URM'), ('GJ-01332','SJC','URM'), ('GJ-01333','SJC','URM'), ('GJ-01334','SJC','URM'),
    ('GJ-01335','SJC','URM'), ('GJ-01336','SJC','URM'), ('GJ-01337','SJC','URM'), ('GJ-01338','SJC','URM'), ('GJ-01339','SJC','URM'),
    ('GJ-01340','SJC','URM'), ('GJ-01341','SJC','URM'), ('GJ-01342','SJC','URM'), ('GJ-01343','SJC','URM'), ('GJ-01344','SJC','URM'),
    ('GJ-01345','SJC','URM'), ('GJ-01346','SJC','URM'), ('GJ-01347','SJC','URM'), ('GJ-01348','SJC','VIL'), ('GJ-01349','SJC','VIL'),
    ('GJ-01350','SJC','VIL'), ('GJ-01351','SJC','URM'), ('GJ-01352','SJC','URM'), ('GJ-01353','SJC','VIL'), ('GJ-01354','SJC','VIL'),
    ('GJ-01355','SJC','VIL'), ('GJ-01356','SJC','VIL'), ('GJ-01357','SJC','VIL'), ('GJ-01358','SJC','VIL'), ('GJ-01359','SJC','VIL'),
    ('GJ-01360','SJC','VIL'), ('GJ-01361','SJC','VIL'), ('GJ-01362','SJC','VIL'), ('GJ-01363','SJC','VIL'), ('GJ-01364','SJC','VIL'),
    ('GJ-01365','SJC','VIL'), ('GJ-01366','SJC','VIL'), ('GJ-01367','SJC','VIL'), ('GJ-01368','SJC','VIL'), ('GJ-01369','SJC','VIL'),
    ('GJ-01370','SJC','VIL'), ('GJ-01371','SJC','VIL'), ('GJ-01372','SJC','VIL'), ('GJ-01373','SJC','VIL'), ('GJ-01374','SJC','VIL'),
    ('GJ-01375','SJC','URM'), ('GJ-01376','SJC','URM'), ('GJ-01377','SJC','VIL'), ('GJ-01378','SJC','VIL'), ('GJ-01379','SJC','VIL'),
    ('GJ-01380','SJC','VIL'), ('GJ-01381','SJC','MOL'), ('GJ-01382','SJC','MOL'), ('GJ-01383','SJC','VIL'), ('GJ-01384','SJC','VIL'),
    ('GJ-01385','SJC','VIL'), ('GJ-01386','SJC','MOL'), ('GJ-01387','SJC','MOL'), ('GJ-01388','SJC','MOL'), ('GJ-01390','SJC','MOL'),
    ('GJ-01391','SJC','MOL'), ('GJ-01392','SJC','MOL'), ('GJ-01393','SJC','MOL'), ('GJ-01394','SJC','MOL'), ('GJ-01395','SJC','MOL'),
    ('GJ-01396','SJC','MOL'), ('GJ-01397','SJC','MOL'), ('GJ-01398','SJC','MOL'), ('GJ-01399','SJC','MOL'), ('GJ-01402','SJC','VIL'),
    ('GJ-01405','SJC','VIL'), ('GJ-01406','SJC','VIL'), ('GJ-01407','SJC','VIL'), ('GJ-01408','SJC','MOL'), ('GJ-01409','SJC','MOL'),
    ('GJ-01423','SJC','JAG'), ('GJ-01424','SJC','JAG'), ('GJ-01425','SJC','URM'), ('GJ-01512','DIB','RIO'), ('GJ-01513','DIB','RIO'),
    ('GJ-01514','HAT','RIO'), ('GJ-01516','ALB','RIO'), ('GJ-01517','ALB','RIO'), ('GJ-01518','ALB','RIO'), ('GJ-01519','ALB','RIO'),
    ('GJ-01529','DIB','RIO'), ('GJ-01530','DIB','RIO'), ('GJ-01531','DIB','RIO'), ('GJ-01550','DIB','RIO'), ('GJ-01553','HAT','RIO'),
    ('GJ-01554','HAT','RIO'), ('GJ-01676','RIO','MAN'), ('GJ-01698','HAT','BAR'), ('GJ-01699','HAT','BAR'), ('GJ-01700','HAT','BAR'),
    ('GJ-01701','HAT','BAR'), ('GJ-01702','ALB','BAR'), ('GJ-01703','ALB','BAR'), ('GJ-01704','ALB','BAR'), ('GJ-01705','ALB','BAR'),
    ('GJ-01706','ALB','BAR'), ('GJ-01707','ALB','BAR'), ('GJ-01708','ALB','BAR'), ('GJ-01710','DIB','RIO'), ('GJ-01711','DIB','RIO'),
    ('GJ-01720','ALB','MAI'), ('GJ-01726','SJC','URM'), ('GJ-01727','SJC','URM'), ('GJ-01728','SJC','URM'), ('GJ-01729','SJC','URM'),
    ('GJ-01730','SJC','JAG'), ('GJ-01731','SJC','JAG'), ('GJ-01732','SJC','URM'), ('GJ-01733','SJC','MOL'), ('GJ-01734','SJC','MOL');

DO $$
DECLARE n int;
BEGIN
  -- Si alguna medición ya no está en el municipio esperado, no se cambia nada
  SELECT count(*) INTO n
  FROM cambio c
  JOIN dim_punto     p ON p.id_punto = c.id_punto AND p.id_municipio = c.anterior
  JOIN fact_medicion f ON f.id_punto = c.id_punto AND f.id_municipio = c.anterior;
  IF n <> 400 THEN
    RAISE EXCEPTION 'Se esperaban 400 mediciones en su municipio anterior y hay %', n;
  END IF;

  UPDATE dim_punto     p SET id_municipio = c.nuevo FROM cambio c WHERE p.id_punto = c.id_punto;
  UPDATE fact_medicion f SET id_municipio = c.nuevo FROM cambio c WHERE f.id_punto = c.id_punto;
END $$;

COMMIT;
