"""
verificar_municipios.py — Compara el municipio asignado a cada medición con el
municipio que contiene sus coordenadas, según los límites DANE incluidos en
guajira-municipios.geojson.

El municipio se asignó por cercanía a la cabecera municipal, que no coincide con
el límite real en una parte de los puntos. Este script mide esa diferencia y la
deja en un CSV para revisarla con la fuente original. No cambia ningún dato.

    python etl/verificar_municipios.py                       # resumen en consola
    python etl/verificar_municipios.py --csv diferencias.csv # además, una fila por diferencia
"""

import csv
import json
import os
import re
import sys
import unicodedata
from collections import Counter

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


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
            w.writerow(["id", "lat", "lon", "municipio_asignado", "municipio_segun_limite"])
            w.writerows([p["id"], p["lat"], p["lon"], p["muniName"], (r or "fuera de los contornos").title()] for p, r in dif)
        print(f"\nDetalle en {destino}")


if __name__ == "__main__":
    main()
