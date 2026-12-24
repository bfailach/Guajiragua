"""Pruebas de la regla de calidad, el ETL, la API y los datos incluidos.

    pip install -r api/requirements.txt httpx pytest
    pytest tests/test_datos.py

No necesitan Supabase: la API se prueba con un cliente simulado. La comparación con
el frontend necesita Node.js; sin él se omite.
"""

import csv
import json
import os
import re
import shutil
import subprocess
import sys

import pandas as pd
import pytest

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path[:0] = [os.path.join(RAIZ, "api"), os.path.join(RAIZ, "etl")]
os.environ.update(SUPABASE_URL="https://prueba.supabase.co", SUPABASE_KEY="sb_secret_prueba",
                  ADMIN_USER="admin", AUTH_SECRET="x" * 40)

import auth  # noqa: E402
import calidad  # noqa: E402
import etl_guajira  # noqa: E402
import verificar_municipios  # noqa: E402

os.environ["ADMIN_PASSWORD_HASH"] = auth.hash_password("clave-de-prueba", iterations=1000)
PUNTOS, CONTORNOS = verificar_municipios.cargar()

# Un valor justo en cada límite y otro apenas al otro lado
LIMITES = [
    # ph, conductividad, salinidad, estado
    (7.0, 1000.0, 0.5, "Apta"), (7.0, 1000.1, 0.5, "Precaución"),
    (7.0, 5000.0, 2.7, "Precaución"), (7.0, 5000.1, 2.7, "Crítico"),
    (7.0, 500.0, 4.0, "Apta"), (7.0, 500.0, 4.001, "Crítico"),
    (6.5, 500.0, None, "Apta"), (6.499, 500.0, None, "Precaución"),
    (6.0, 500.0, None, "Precaución"), (5.999, 500.0, None, "Crítico"),
    (8.5, 500.0, None, "Apta"), (8.501, 500.0, None, "Precaución"),
    (9.0, 500.0, None, "Precaución"), (9.001, 500.0, None, "Crítico"),
    (None, 1500.0, None, "Precaución"), (7.0, None, None, "Apta"),
]


# ── Regla de calidad ──────────────────────────────────────────────────────────
@pytest.mark.parametrize("ph,cond,sal,esperado", LIMITES)
def test_limites_de_la_regla(ph, cond, sal, esperado):
    assert calidad.clasificar_estado(ph, cond, sal) == esperado
    c = calidad.criterio_principal(ph, cond, sal)
    assert (c is None) == (esperado == "Apta")
    if c:
        assert c["severidad"] == ("crit" if esperado == "Crítico" else "warn")


def test_apta_respeta_el_maximo_de_la_resolucion_2115():
    assert not [p["id"] for p in PUNTOS if p["estado"] == "Apta" and p["cond"] > 1000]


def js(expresion):
    """Evalúa una expresión con el código real de mock-data.jsx (no contiene JSX)."""
    if not shutil.which("node"):
        pytest.skip("Node.js no está instalado")
    with open(os.path.join(RAIZ, "mock-data.jsx"), encoding="utf-8") as f, open(os.path.join(RAIZ, "real-data.js"), encoding="utf-8") as d:
        codigo = f"global.window = global;\n{d.read()}\n{f.read()}\nconsole.log(JSON.stringify({expresion}));"
    r = subprocess.run(["node", "-"], input=codigo, capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(r.stdout)


def test_el_frontend_clasifica_igual_que_la_api():
    casos = [{"ph": a, "cond": b, "sal": c} for a, b, c, _ in LIMITES]
    assert js(f"{json.dumps(casos)}.map(clasificarEstado)") == [e for *_, e in LIMITES]
    assert js("GJ.ALL_POINTS.map(p => p.estado)") == [calidad.clasificar_estado(p["ph"], p["cond"], p["sal"]) for p in PUNTOS]


def test_las_funciones_sql_usan_los_mismos_umbrales():
    for archivo in ["create_functions.sql", "migraciones/001_valores_ausentes.sql", "migraciones/004_umbral_conductividad.sql"]:
        with open(os.path.join(RAIZ, "api", archivo), encoding="utf-8") as f:
            sql = f.read().split("BEGIN;")[-1]
        assert "conductividad > 1000" in sql and "conductividad > 5000" in sql, archivo
        assert "2500" not in sql, archivo


# ── Resúmenes de los reportes ─────────────────────────────────────────────────
def test_el_resumen_corresponde_a_las_mediciones_del_reporte():
    r = js("""(() => { const p = GJ.ALL_POINTS.filter(x => x.muni === 'MAN' && x.temporada === 'Seca');
                       return [resumirPuntos(p), agruparPorMunicipio(p).filter(m => m.n > 0)]; })()""")
    df = pd.DataFrame([p for p in PUNTOS if p["muni"] == "MAN" and p["temporada"] == "Seca"])
    resumen, municipios = r
    assert resumen["total"] == len(df) == municipios[0]["n"]
    assert resumen["aptos"] == (df.estado == "Apta").sum()
    assert resumen["condMediana"] == pytest.approx(df.cond.median(), abs=0.5)
    assert resumen["phPromedio"] == pytest.approx(df.ph.mean(), abs=0.006)
    assert len(municipios) == 1


def test_la_serie_solo_tiene_los_meses_medidos():
    serie = js("GJ.buildSeries(GJ.ALL_POINTS, 'cond')")
    assert [i for i, v in enumerate(serie) if v is not None] == [1, 9]


# ── ETL ───────────────────────────────────────────────────────────────────────
def fila(**cambios):
    base = dict(id_medicion="M1", fecha="2026-02-18", temporada="Seca", id_punto="P1", codigo_punto="P1", tipo="Pozo", uso="Doméstico",
                latitud=11.5, longitud=-72.5, id_municipio="RIO", municipio="Riohacha", zona="Media", ph=7.2, conductividad=900.0,
                salinidad=0.5, temperatura=30.0, std_mg_l=450.0, profundidad_m=12.0, activo=True)
    return {**base, **cambios}


def transformar(*filas):
    return etl_guajira.transform(pd.DataFrame(list(filas)))["FACT_MEDICION"].set_index("id_medicion")


def test_etl_no_inventa_datos_si_falta_la_fuente(tmp_path):
    with pytest.raises(FileNotFoundError):
        etl_guajira.extract(str(tmp_path / "no-existe.xlsx"))


def test_etl_convierte_a_nulo_los_valores_no_medidos():
    f = transformar(fila(salinidad=0, std_mg_l=0, temperatura=0, profundidad_m=10), fila(id_medicion="M2", id_punto="P2", ph=0))
    assert f.loc["M1", ["salinidad", "std_mg_l", "temperatura", "profundidad_m"]].isna().all()
    # Un pH de 0 es un sensor sin dato, no agua muy ácida
    assert f.loc["M2", "estado"] == "Apta" and pd.isna(f.loc["M2", "ph"])


def test_etl_descarta_lo_que_no_se_puede_usar():
    f = transformar(fila(), fila(), fila(ph=7.9), fila(id_medicion="M3", ph=15), fila(id_medicion="M4", fecha="ayer"),
                    fila(id_medicion="M5", ph=None, conductividad=None))
    assert list(f.index) == ["M1"]
    assert f.loc["M1", "ph"] == 7.2


def test_etl_cada_hecho_encuentra_sus_dimensiones():
    t = etl_guajira.transform(etl_guajira._generar_datos_muestra())
    h = t["FACT_MEDICION"]
    assert h["id_tiempo"].isin(t["DIM_TIEMPO"]["id_tiempo"]).all()
    assert h["id_punto"].isin(t["DIM_PUNTO"]["id_punto"]).all()
    assert h["id_municipio"].isin(t["DIM_MUNICIPIO"]["id_municipio"]).all()


# ── API ───────────────────────────────────────────────────────────────────────
class Respuesta:
    def __init__(self, data, count=None):
        self.data, self.count = data, count


class Consulta:
    """Lo mínimo de PostgREST. Como la base real, sin order() no garantiza el orden."""

    def __init__(self, filas):
        self.filas, self.orden, self.rango = filas, None, (0, 999)

    def select(self, *_, **__):
        return self

    def eq(self, *_):
        return self

    def order(self, campo):
        self.orden = campo
        return self

    def range(self, a, b):
        self.rango = (a, b)
        return self

    def execute(self):
        filas = sorted(self.filas, key=lambda f: f[self.orden]) if self.orden else self.filas[self.rango[0] % 7:] + self.filas[:self.rango[0] % 7]
        return Respuesta(filas[self.rango[0]:self.rango[1] + 1], len(self.filas))


class Supabase:
    def __init__(self, rpc=None, filas=()):
        self.respuestas, self.filas, self.llamadas = rpc or {}, list(filas), []

    def rpc(self, nombre, params):
        self.llamadas.append((nombre, params))
        r = self.respuestas[nombre]
        return type("R", (), {"execute": lambda _: Respuesta(r)})()

    def table(self, _):
        return Consulta(self.filas)


@pytest.fixture
def api(monkeypatch):
    from fastapi.testclient import TestClient
    import main
    from routers import alertas, kpis, puntos, series

    def con(**kw):
        falso = Supabase(**kw)
        for m in (alertas, kpis, puntos, series, main):
            monkeypatch.setattr(m, "get_client", lambda: falso)
        auth._fails.clear()
        return TestClient(main.app), falso
    return con


def test_las_paginas_no_repiten_ni_pierden_mediciones(api):
    filas = [{"id_medicion": f"GJ-{i:05d}-S", "dim_punto": {}, "dim_tiempo": {}, "dim_municipio": {}} for i in range(25)]
    c, _ = api(filas=filas)
    vistas = []
    for offset in range(0, 25, 10):
        r = c.get(f"/api/puntos?limit=10&offset={offset}").json()
        assert r["total"] == 25
        vistas += [p["id"] for p in r["data"]]
    assert sorted(vistas) == [f["id_medicion"] for f in filas]


def test_la_alerta_muestra_el_valor_que_la_causa(api):
    base = {"id_punto": "GJ-1", "tipo": "Pozo", "muni": "Uribia", "fecha": "2026-02-18"}
    c, _ = api(rpc={"get_alertas": [
        {**base, "ph": 7.1, "conductividad": 3200, "salinidad": 1.7},
        {**base, "ph": 5.1, "conductividad": 300, "salinidad": None},
        {**base, "ph": 7.0, "conductividad": 400, "salinidad": 0.2},   # estado guardado con una regla anterior
    ]})
    r = c.get("/api/alertas").json()
    assert [(a["sev"], a["code"], a["value"]) for a in r] == [("warn", "COND > 1.000", "3200 µS/cm"), ("crit", "pH < 6,0", "5.1")]


def test_la_serie_de_la_api_no_estima_meses(api):
    c, _ = api(rpc={"get_serie_base": {"base_seca": 7.34, "base_hum": None}})
    r = c.get("/api/series/ph").json()
    assert [v for v in r["seca"] if v is not None] == [7.34] and r["seca"][1] == 7.34
    assert set(r["humeda"]) == {None}
    assert c.get("/api/series/turbiedad").status_code == 400


def test_registrar_exige_sesion_y_valida(api):
    nuevo = {"muni": "URI", "tipo": "Pozo", "uso": "Doméstico", "metodo": "Sonda multiparámetro", "temporada": "Seca",
             "fecha": "2026-02-18", "lat": 11.9, "lon": -71.9, "ph": 7.2, "cond": 1800}
    c, falso = api(rpc={"registrar_medicion": {"id_medicion": "GJ-01736-S", "muniName": "Uribia", "zona": "Alta"}})
    assert c.post("/api/puntos", json=nuevo).status_code == 401
    token = c.post("/api/auth/login", json={"usuario": "admin", "contrasena": "clave-de-prueba"}).json()["token"]
    h = {"Authorization": f"Bearer {token}"}
    r = c.post("/api/puntos", json=nuevo, headers=h)
    assert r.status_code == 201 and r.json()["estado"] == "Precaución"
    assert falso.llamadas[-1][1]["p"]["estado"] == "Precaución"
    for malo in ({"ph": 15}, {"cond": 0}, {"lat": 4.6}, {"fecha": "2999-01-01"}, {"muni": "BOG"}):
        assert c.post("/api/puntos", json={**nuevo, **malo}, headers=h).status_code == 422, malo
    carga, firma = token.split(".")
    assert c.get("/api/auth/me", headers={"Authorization": f"Bearer {carga}x.{firma}"}).status_code == 401


def test_el_inicio_de_sesion_se_bloquea_tras_cinco_fallos(api):
    c, _ = api()
    codigos = [c.post("/api/auth/login", json={"usuario": "admin", "contrasena": "mala"}).status_code for _ in range(6)]
    assert codigos == [401] * 5 + [429]


# ── Datos incluidos ───────────────────────────────────────────────────────────
def test_la_copia_incluida_corresponde_a_lo_documentado():
    assert len(PUNTOS) == 1735 == len({p["id"] for p in PUNTOS})
    assert len({p["muni"] for p in PUNTOS}) == 15
    assert sum(p["temporada"] == "Seca" for p in PUNTOS) == 1543
    assert all(0 < p["ph"] < 14 and p["cond"] > 0 for p in PUNTOS)
    for variable, ausentes in (("sal", 65), ("std", 64), ("temp", 27), ("prof", 703)):
        assert sum(p[variable] is None for p in PUNTOS) == ausentes, variable


def test_municipio_asignado_segun_los_limites_de_2023():
    """Las que no se pueden decidir están en README, Limitaciones."""
    with open(os.path.join(RAIZ, "etl", "municipios_mgn2023.csv"), encoding="utf-8") as f:
        filas = {r["id"]: r for r in csv.DictReader(f)}
    assert set(filas) == {p["id"] for p in PUNTOS}
    assert all(p["muni"] == filas[p["id"]]["municipio"] for p in PUNTOS if filas[p["id"]]["resultado"] == "dentro")
    resultados = [r["resultado"] for r in filas.values()]
    assert resultados.count("a menos de 200 m de un límite") == 55
    assert resultados.count("fuera de La Guajira") == 51


def test_las_migraciones_de_municipio_corresponden_a_la_copia_incluida():
    def filas(archivo):
        with open(os.path.join(RAIZ, "api", "migraciones", archivo), encoding="utf-8") as f:
            return re.findall(r"\('(GJ-\d{5})','(\w{3})','(\w{3})'\)", f.read())
    actual = {}
    for nombre, total in (("005_municipio_por_coordenadas", 400), ("006_municipio_limites_2023", 126)):
        cambios = filas(nombre + ".sql")
        assert len(cambios) == len({c[0] for c in cambios}) == total
        assert all(anterior != nuevo and actual.get(i, anterior) == anterior for i, anterior, nuevo in cambios)
        actual.update({i: nuevo for i, _, nuevo in cambios})
        assert filas(nombre + "_deshacer.sql") == [(i, n, a) for i, a, n in cambios]
    asignado = {p["id"]: p["muni"] for p in PUNTOS}
    assert all(asignado[i] == nuevo for i, nuevo in actual.items())


def test_los_municipios_son_los_mismos_en_la_app_y_la_api():
    ids = {m["id"]: m["name"] for m in js("GJ.MUNICIPIOS")}
    assert ids == {p["muni"]: p["muniName"] for p in PUNTOS}
    with open(os.path.join(RAIZ, "api", "routers", "puntos.py"), encoding="utf-8") as f:
        assert set(re.findall(r'"(\w{3})"', re.search(r"MUNICIPIOS = Literal\[(.*?)\]", f.read(), re.S).group(1))) == set(ids)
