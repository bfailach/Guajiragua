"""
verificar_municipios.py — Compara el municipio asignado a cada medición con el
municipio que contiene sus coordenadas, según los límites DANE incluidos en
guajira-municipios.geojson. No cambia ningún dato.

El municipio se asignó al principio por cercanía a la cabecera municipal. Las
mediciones que estaban a KM_CLARO o más del municipio asignado se pasaron al que
indican sus coordenadas (api/migraciones/005_municipio_por_coordenadas.sql). Las
demás se compararon con los límites detallados del DANE de 2023: el resultado de
cada medición está en municipios_mgn2023.csv y las 126 que cambiaron, en la
migración 006. Las diferencias que este programa muestra ahora se deben a que los
contornos incluidos están simplificados.

    python etl/verificar_municipios.py                       # resumen en consola
    python etl/verificar_municipios.py --csv diferencias.csv # además, una fila por diferencia
"""

import csv
import json
import math
import os
import re
import sys
import unicodedata
from collections import Counter

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")

# Criterio de la revisión de diciembre de 2026, no una norma
KM_CLARO = 2.0


def normalizar(texto):
    sin_tildes = unicodedata.normalize("NFD", texto)
    return "".join(c for c in sin_tildes if not unicodedata.combining(c)).upper()


def _en_anillo(x, y, anillo):
    dentro = False
    j = len(anillo) - 1
    for i in range(len(anillo)):
        (xi, yi), (xj, yj) = anillo[i][:2], anillo[j][:2]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            dentro = not dentro
        j = i
    return dentro


def municipio_en(lat, lon, contornos):
    """Nombre del municipio que contiene el punto, o None si queda fuera de todos."""
    for nombre, poligonos in contornos:
        for exterior, *huecos in poligonos:
            if _en_anillo(lon, lat, exterior) and not any(_en_anillo(lon, lat, h) for h in huecos):
                return nombre
    return None


def km_al_municipio(lat, lon, nombre, contornos):
    """Distancia del punto al contorno del municipio, en km (0 si está adentro)."""
    poligonos = next(ps for n, ps in contornos if normalizar(n) == normalizar(nombre))
    if municipio_en(lat, lon, [(nombre, poligonos)]):
        return 0.0
    kx, ky = 111.32 * math.cos(math.radians(lat)), 110.6
    minimo = math.inf
    for exterior, *_ in poligonos:
        plano = [((x - lon) * kx, (y - lat) * ky) for x, y, *_ in exterior]
        for (x1, y1), (x2, y2) in zip(plano, plano[1:]):
            dx, dy = x2 - x1, y2 - y1
            largo = dx * dx + dy * dy
            t = max(0.0, min(1.0, -(x1 * dx + y1 * dy) / largo)) if largo else 0.0
            minimo = min(minimo, math.hypot(x1 + t * dx, y1 + t * dy))
    return minimo


def cargar():
    with open(os.path.join(RAIZ, "real-data.js"), encoding="utf-8") as f:
        puntos = json.loads(re.search(r"GJ_REAL_POINTS\s*=\s*(\[.*\])", f.read(), re.S).group(1))
    with open(os.path.join(RAIZ, "guajira-municipios.geojson"), encoding="utf-8") as f:
        geo = json.load(f)
    contornos = []
    for x in geo["features"]:
        g = x["geometry"]
        contornos.append((x["properties"]["MPIO_CNMBR"], [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]))
    return puntos, contornos


def comparar(puntos, contornos):
    """Lista de (medición, municipio según el límite o None) para las que no coinciden."""
    diferencias = []
    for p in puntos:
        real = municipio_en(p["lat"], p["lon"], contornos)
        if real is None or normalizar(real) != normalizar(p["muniName"]):
            diferencias.append((p, real))
    return diferencias


def main():
    puntos, contornos = cargar()
    dif = comparar(puntos, contornos)
    fuera = sum(1 for _, r in dif if r is None)
    print(f"{len(puntos):,} mediciones")
    print(f"  {len(puntos) - len(dif):,} coinciden con el límite municipal")
    print(f"  {len(dif) - fuera:,} están en otro municipio")
    print(f"  {fuera:,} quedan fuera de todos los contornos (costa o borde simplificado)")
    print("\nAsignado → según el límite DANE")
    for (a, r), n in Counter((p["muniName"], r) for p, r in dif if r).most_common():
        print(f"  {n:>4}  {a} → {r.title()}")
    if "--csv" in sys.argv:
        destino = sys.argv[sys.argv.index("--csv") + 1]
        with open(destino, "w", newline="", encoding="utf-8-sig") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(["id", "lat", "lon", "municipio_asignado", "municipio_segun_limite", "km_al_asignado"])
            w.writerows([p["id"], p["lat"], p["lon"], p["muniName"], (r or "fuera de los contornos").title(),
                         f"{km_al_municipio(p['lat'], p['lon'], p['muniName'], contornos):.1f}"] for p, r in dif)
        print(f"\nDetalle en {destino}")


if __name__ == "__main__":
    main()
