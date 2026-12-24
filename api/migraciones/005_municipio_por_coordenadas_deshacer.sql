-- Deshace la migración 005: devuelve las 400 mediciones a su municipio anterior.
-- Los cuatro municipios agregados se borran solo si ninguna medición nueva los usa.

BEGIN;

CREATE TEMP TABLE cambio (id_punto varchar, anterior varchar, nuevo varchar) ON COMMIT DROP;
INSERT INTO cambio VALUES
    ('GJ-00135','MAN','RIO'), ('GJ-00148','MAN','RIO'), ('GJ-00322','MAN','MAI'), ('GJ-00334','MAN','RIO'), ('GJ-00335','MAN','RIO'),
    ('GJ-00336','MAN','RIO'), ('GJ-00337','MAN','RIO'), ('GJ-00338','MAN','RIO'), ('GJ-00339','MAN','RIO'), ('GJ-00356','MAN','RIO'),
    ('GJ-00357','MAN','RIO'), ('GJ-00358','MAN','RIO'), ('GJ-00359','MAN','RIO'), ('GJ-00360','MAN','RIO'), ('GJ-00361','MAN','RIO'),
    ('GJ-00362','MAN','RIO'), ('GJ-00363','MAN','RIO'), ('GJ-00364','MAN','RIO'), ('GJ-00365','MAN','RIO'), ('GJ-00366','MAN','RIO'),
    ('GJ-00369','MAN','RIO'), ('GJ-00370','MAN','RIO'), ('GJ-00371','MAN','RIO'), ('GJ-00372','MAN','RIO'), ('GJ-00373','MAN','RIO'),
    ('GJ-00376','MAN','RIO'), ('GJ-00377','MAN','RIO'), ('GJ-00378','MAN','RIO'), ('GJ-00379','MAN','RIO'), ('GJ-00380','MAN','RIO'),
    ('GJ-00381','MAN','RIO'), ('GJ-00382','MAN','RIO'), ('GJ-00383','MAN','RIO'), ('GJ-00384','MAN','RIO'), ('GJ-00385','MAN','RIO'),
    ('GJ-00386','MAN','RIO'), ('GJ-00387','MAN','RIO'), ('GJ-00388','MAN','RIO'), ('GJ-00389','MAN','RIO'), ('GJ-00390','MAN','RIO'),
    ('GJ-00391','MAN','RIO'), ('GJ-00392','MAN','RIO'), ('GJ-00393','MAN','RIO'), ('GJ-00394','MAN','RIO'), ('GJ-00395','MAN','RIO'),
    ('GJ-00396','MAN','RIO'), ('GJ-00397','MAN','RIO'), ('GJ-00398','MAN','RIO'), ('GJ-00405','MAN','RIO'), ('GJ-00406','MAN','RIO'),
    ('GJ-00407','MAN','RIO'), ('GJ-00408','MAN','RIO'), ('GJ-00409','MAN','RIO'), ('GJ-00410','MAN','RIO'), ('GJ-00411','MAN','RIO'),
    ('GJ-00412','MAN','RIO'), ('GJ-00413','MAN','RIO'), ('GJ-00414','MAN','RIO'), ('GJ-00416','MAN','RIO'), ('GJ-00417','MAN','RIO'),
    ('GJ-00418','MAN','RIO'), ('GJ-00419','MAN','RIO'), ('GJ-00420','MAN','RIO'), ('GJ-00423','MAN','RIO'), ('GJ-00424','MAN','RIO'),
    ('GJ-00441','MAN','URI'), ('GJ-00446','MAN','MAI'), ('GJ-00462','MAN','RIO'), ('GJ-00463','MAN','RIO'), ('GJ-00464','RIO','DIB'),
    ('GJ-00465','RIO','DIB'), ('GJ-00466','RIO','DIB'), ('GJ-00467','RIO','DIB'), ('GJ-00474','MAN','RIO'), ('GJ-00475','MAN','RIO'),
    ('GJ-00476','MAN','RIO'), ('GJ-00477','MAN','RIO'), ('GJ-00478','MAN','RIO'), ('GJ-00479','MAN','RIO'), ('GJ-00480','MAN','RIO'),
    ('GJ-00481','MAN','RIO'), ('GJ-00482','MAN','RIO'), ('GJ-00483','MAN','RIO'), ('GJ-00484','MAN','RIO'), ('GJ-00485','MAN','RIO'),
    ('GJ-00486','MAN','RIO'), ('GJ-00487','MAN','ALB'), ('GJ-00491','MAN','RIO'), ('GJ-00497','MAN','RIO'), ('GJ-00540','MAI','ALB'),
    ('GJ-00541','MAI','ALB'), ('GJ-00542','MAI','ALB'), ('GJ-00543','MAI','ALB'), ('GJ-00544','MAI','ALB'), ('GJ-00545','MAI','ALB'),
    ('GJ-00547','MAI','ALB'), ('GJ-00548','MAI','ALB'), ('GJ-00617','MAI','ALB'), ('GJ-00621','MAN','MAI'), ('GJ-00622','MAN','ALB'),
    ('GJ-00623','MAN','MAI'), ('GJ-00625','MAI','ALB'), ('GJ-00626','MAI','ALB'), ('GJ-00635','MAN','MAI'), ('GJ-00637','MAN','MAI'),
    ('GJ-00647','MAI','ALB'), ('GJ-00648','MAI','ALB'), ('GJ-00649','MAI','ALB'), ('GJ-00650','MAI','ALB'), ('GJ-00651','MAI','ALB'),
    ('GJ-00652','MAN','ALB'), ('GJ-00653','MAN','ALB'), ('GJ-00654','MAN','ALB'), ('GJ-00655','MAN','ALB'), ('GJ-00660','MAN','ALB'),
    ('GJ-00661','MAN','ALB'), ('GJ-00662','MAI','ALB'), ('GJ-00663','MAI','ALB'), ('GJ-00664','MAI','ALB'), ('GJ-00665','MAI','ALB'),
    ('GJ-00666','MAI','ALB'), ('GJ-00667','MAI','ALB'), ('GJ-00668','MAI','ALB'), ('GJ-00669','RIO','ALB'), ('GJ-00670','MAI','ALB'),
    ('GJ-00671','MAI','ALB'), ('GJ-00672','RIO','ALB'), ('GJ-00673','RIO','ALB'), ('GJ-00674','RIO','ALB'), ('GJ-00721','RIO','HAT'),
    ('GJ-00722','RIO','HAT'), ('GJ-00723','RIO','HAT'), ('GJ-00726','RIO','HAT'), ('GJ-00731','RIO','HAT'), ('GJ-00732','RIO','HAT'),
    ('GJ-00744','RIO','HAT'), ('GJ-00745','RIO','HAT'), ('GJ-00746','RIO','HAT'), ('GJ-00747','RIO','HAT'), ('GJ-00748','RIO','HAT'),
    ('GJ-00749','RIO','HAT'), ('GJ-00750','RIO','HAT'), ('GJ-00751','RIO','HAT'), ('GJ-00752','RIO','HAT'), ('GJ-00753','RIO','HAT'),
    ('GJ-00754','RIO','ALB'), ('GJ-00755','RIO','HAT'), ('GJ-00756','RIO','ALB'), ('GJ-00757','RIO','HAT'), ('GJ-00758','RIO','HAT'),
    ('GJ-00759','RIO','HAT'), ('GJ-00760','RIO','HAT'), ('GJ-00761','RIO','HAT'), ('GJ-00762','RIO','HAT'), ('GJ-00763','RIO','HAT'),
    ('GJ-00764','RIO','HAT'), ('GJ-00765','RIO','HAT'), ('GJ-00766','RIO','HAT'), ('GJ-00767','RIO','HAT'), ('GJ-00768','RIO','HAT'),
    ('GJ-00769','RIO','HAT'), ('GJ-00784','RIO','DIB'), ('GJ-00798','MAI','ALB'), ('GJ-00807','MAN','MAI'), ('GJ-00808','MAN','MAI'),
    ('GJ-00862','MAI','ALB'), ('GJ-00863','MAI','ALB'), ('GJ-00864','MAI','ALB'), ('GJ-00872','MAI','ALB'), ('GJ-00911','MAI','ALB'),
    ('GJ-00982','MAI','ALB'), ('GJ-00983','MAI','ALB'), ('GJ-00984','MAI','ALB'), ('GJ-00985','MAI','ALB'), ('GJ-01056','RIO','HAT'),
    ('GJ-01057','RIO','HAT'), ('GJ-01058','RIO','HAT'), ('GJ-01059','RIO','HAT'), ('GJ-01060','RIO','HAT'), ('GJ-01073','RIO','ALB'),
    ('GJ-01074','RIO','ALB'), ('GJ-01075','RIO','ALB'), ('GJ-01076','RIO','ALB'), ('GJ-01077','RIO','ALB'), ('GJ-01078','RIO','ALB'),
    ('GJ-01079','RIO','ALB'), ('GJ-01080','RIO','ALB'), ('GJ-01081','RIO','ALB'), ('GJ-01086','RIO','HAT'), ('GJ-01087','RIO','HAT'),
    ('GJ-01088','RIO','HAT'), ('GJ-01089','RIO','HAT'), ('GJ-01090','RIO','HAT'), ('GJ-01091','RIO','HAT'), ('GJ-01092','RIO','HAT'),
    ('GJ-01093','RIO','HAT'), ('GJ-01094','RIO','HAT'), ('GJ-01095','RIO','HAT'), ('GJ-01105','RIO','ALB'), ('GJ-01106','RIO','ALB'),
    ('GJ-01107','RIO','ALB'), ('GJ-01109','RIO','ALB'), ('GJ-01110','RIO','ALB'), ('GJ-01111','RIO','ALB'), ('GJ-01112','RIO','HAT'),
    ('GJ-01113','RIO','HAT'), ('GJ-01114','RIO','HAT'), ('GJ-01115','RIO','HAT'), ('GJ-01116','RIO','HAT'), ('GJ-01117','RIO','HAT'),
    ('GJ-01118','RIO','HAT'), ('GJ-01119','RIO','HAT'), ('GJ-01120','RIO','HAT'), ('GJ-01121','RIO','HAT'), ('GJ-01122','RIO','HAT'),
    ('GJ-01123','RIO','HAT'), ('GJ-01124','RIO','HAT'), ('GJ-01125','RIO','HAT'), ('GJ-01126','RIO','HAT'), ('GJ-01127','RIO','HAT'),
    ('GJ-01128','RIO','HAT'), ('GJ-01129','RIO','HAT'), ('GJ-01130','RIO','HAT'), ('GJ-01131','RIO','HAT'), ('GJ-01132','RIO','DIB'),
    ('GJ-01133','RIO','DIB'), ('GJ-01134','RIO','DIB'), ('GJ-01135','RIO','DIB'), ('GJ-01136','RIO','DIB'), ('GJ-01139','HAT','ALB'),
    ('GJ-01140','HAT','ALB'), ('GJ-01141','HAT','ALB'), ('GJ-01148','RIO','HAT'), ('GJ-01149','RIO','HAT'), ('GJ-01150','RIO','HAT'),
    ('GJ-01151','RIO','HAT'), ('GJ-01152','RIO','HAT'), ('GJ-01153','RIO','HAT'), ('GJ-01154','RIO','HAT'), ('GJ-01155','RIO','HAT'),
    ('GJ-01156','RIO','HAT'), ('GJ-01157','RIO','HAT'), ('GJ-01158','RIO','HAT'), ('GJ-01159','RIO','HAT'), ('GJ-01160','RIO','HAT'),
    ('GJ-01161','RIO','HAT'), ('GJ-01162','RIO','HAT'), ('GJ-01163','RIO','DIB'), ('GJ-01164','RIO','DIB'), ('GJ-01165','RIO','DIB'),
    ('GJ-01166','RIO','DIB'), ('GJ-01211','VIL','SJC'), ('GJ-01212','VIL','SJC'), ('GJ-01225','VIL','SJC'), ('GJ-01268','MOL','SJC'),
    ('GJ-01269','MOL','SJC'), ('GJ-01301','JAG','SJC'), ('GJ-01302','JAG','SJC'), ('GJ-01303','JAG','SJC'), ('GJ-01304','JAG','SJC'),
    ('GJ-01305','JAG','SJC'), ('GJ-01306','JAG','SJC'), ('GJ-01307','JAG','SJC'), ('GJ-01308','JAG','SJC'), ('GJ-01309','JAG','SJC'),
    ('GJ-01310','JAG','SJC'), ('GJ-01311','JAG','SJC'), ('GJ-01312','JAG','SJC'), ('GJ-01313','JAG','SJC'), ('GJ-01314','JAG','SJC'),
    ('GJ-01315','JAG','SJC'), ('GJ-01316','JAG','SJC'), ('GJ-01317','URM','SJC'), ('GJ-01318','JAG','SJC'), ('GJ-01319','JAG','SJC'),
    ('GJ-01320','URM','SJC'), ('GJ-01321','URM','SJC'), ('GJ-01322','URM','SJC'), ('GJ-01323','URM','SJC'), ('GJ-01324','URM','SJC'),
    ('GJ-01325','URM','SJC'), ('GJ-01326','URM','SJC'), ('GJ-01327','URM','SJC'), ('GJ-01328','URM','SJC'), ('GJ-01329','URM','SJC'),
    ('GJ-01330','URM','SJC'), ('GJ-01331','URM','SJC'), ('GJ-01332','URM','SJC'), ('GJ-01333','URM','SJC'), ('GJ-01334','URM','SJC'),
    ('GJ-01335','URM','SJC'), ('GJ-01336','URM','SJC'), ('GJ-01337','URM','SJC'), ('GJ-01338','URM','SJC'), ('GJ-01339','URM','SJC'),
    ('GJ-01340','URM','SJC'), ('GJ-01341','URM','SJC'), ('GJ-01342','URM','SJC'), ('GJ-01343','URM','SJC'), ('GJ-01344','URM','SJC'),
    ('GJ-01345','URM','SJC'), ('GJ-01346','URM','SJC'), ('GJ-01347','URM','SJC'), ('GJ-01348','VIL','SJC'), ('GJ-01349','VIL','SJC'),
    ('GJ-01350','VIL','SJC'), ('GJ-01351','URM','SJC'), ('GJ-01352','URM','SJC'), ('GJ-01353','VIL','SJC'), ('GJ-01354','VIL','SJC'),
    ('GJ-01355','VIL','SJC'), ('GJ-01356','VIL','SJC'), ('GJ-01357','VIL','SJC'), ('GJ-01358','VIL','SJC'), ('GJ-01359','VIL','SJC'),
    ('GJ-01360','VIL','SJC'), ('GJ-01361','VIL','SJC'), ('GJ-01362','VIL','SJC'), ('GJ-01363','VIL','SJC'), ('GJ-01364','VIL','SJC'),
    ('GJ-01365','VIL','SJC'), ('GJ-01366','VIL','SJC'), ('GJ-01367','VIL','SJC'), ('GJ-01368','VIL','SJC'), ('GJ-01369','VIL','SJC'),
    ('GJ-01370','VIL','SJC'), ('GJ-01371','VIL','SJC'), ('GJ-01372','VIL','SJC'), ('GJ-01373','VIL','SJC'), ('GJ-01374','VIL','SJC'),
    ('GJ-01375','URM','SJC'), ('GJ-01376','URM','SJC'), ('GJ-01377','VIL','SJC'), ('GJ-01378','VIL','SJC'), ('GJ-01379','VIL','SJC'),
    ('GJ-01380','VIL','SJC'), ('GJ-01381','MOL','SJC'), ('GJ-01382','MOL','SJC'), ('GJ-01383','VIL','SJC'), ('GJ-01384','VIL','SJC'),
    ('GJ-01385','VIL','SJC'), ('GJ-01386','MOL','SJC'), ('GJ-01387','MOL','SJC'), ('GJ-01388','MOL','SJC'), ('GJ-01390','MOL','SJC'),
    ('GJ-01391','MOL','SJC'), ('GJ-01392','MOL','SJC'), ('GJ-01393','MOL','SJC'), ('GJ-01394','MOL','SJC'), ('GJ-01395','MOL','SJC'),
    ('GJ-01396','MOL','SJC'), ('GJ-01397','MOL','SJC'), ('GJ-01398','MOL','SJC'), ('GJ-01399','MOL','SJC'), ('GJ-01402','VIL','SJC'),
    ('GJ-01405','VIL','SJC'), ('GJ-01406','VIL','SJC'), ('GJ-01407','VIL','SJC'), ('GJ-01408','MOL','SJC'), ('GJ-01409','MOL','SJC'),
    ('GJ-01423','JAG','SJC'), ('GJ-01424','JAG','SJC'), ('GJ-01425','URM','SJC'), ('GJ-01512','RIO','DIB'), ('GJ-01513','RIO','DIB'),
    ('GJ-01514','RIO','HAT'), ('GJ-01516','RIO','ALB'), ('GJ-01517','RIO','ALB'), ('GJ-01518','RIO','ALB'), ('GJ-01519','RIO','ALB'),
    ('GJ-01529','RIO','DIB'), ('GJ-01530','RIO','DIB'), ('GJ-01531','RIO','DIB'), ('GJ-01550','RIO','DIB'), ('GJ-01553','RIO','HAT'),
    ('GJ-01554','RIO','HAT'), ('GJ-01676','MAN','RIO'), ('GJ-01698','BAR','HAT'), ('GJ-01699','BAR','HAT'), ('GJ-01700','BAR','HAT'),
    ('GJ-01701','BAR','HAT'), ('GJ-01702','BAR','ALB'), ('GJ-01703','BAR','ALB'), ('GJ-01704','BAR','ALB'), ('GJ-01705','BAR','ALB'),
    ('GJ-01706','BAR','ALB'), ('GJ-01707','BAR','ALB'), ('GJ-01708','BAR','ALB'), ('GJ-01710','RIO','DIB'), ('GJ-01711','RIO','DIB'),
    ('GJ-01720','MAI','ALB'), ('GJ-01726','URM','SJC'), ('GJ-01727','URM','SJC'), ('GJ-01728','URM','SJC'), ('GJ-01729','URM','SJC'),
    ('GJ-01730','JAG','SJC'), ('GJ-01731','JAG','SJC'), ('GJ-01732','URM','SJC'), ('GJ-01733','MOL','SJC'), ('GJ-01734','MOL','SJC');

DO $$
DECLARE n int;
BEGIN
  -- Si alguna medición ya no está en el municipio esperado, no se cambia nada
  SELECT count(*) INTO n
  FROM cambio c
  JOIN dim_punto     p ON p.id_punto = c.id_punto AND p.id_municipio = c.anterior
  JOIN fact_medicion f ON f.id_punto = c.id_punto AND f.id_municipio = c.anterior;
  IF n <> 400 THEN
    RAISE EXCEPTION 'Se esperaban 400 mediciones en su municipio corregido y hay %', n;
  END IF;

  UPDATE dim_punto     p SET id_municipio = c.nuevo FROM cambio c WHERE p.id_punto = c.id_punto;
  UPDATE fact_medicion f SET id_municipio = c.nuevo FROM cambio c WHERE f.id_punto = c.id_punto;
END $$;

DELETE FROM dim_municipio m
WHERE m.id_municipio IN ('MOL', 'JAG', 'URM', 'VIL')
  AND NOT EXISTS (SELECT 1 FROM dim_punto p WHERE p.id_municipio = m.id_municipio);

COMMIT;
