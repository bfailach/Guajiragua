"""
calidad.py — Regla única de clasificación de calidad del agua
Guajiragua · Sistema BI Hidrogeológico

Es la referencia para todo el sistema: la carga a Supabase, el ETL y la API
la usan desde aquí. El frontend replica la misma regla en `clasificarEstado`
(mock-data.jsx); si se cambia un umbral, debe cambiarse en ambos lugares.

    Crítico     conductividad > 5000 µS/cm, salinidad > 4.0 mS/cm,
                pH < 6.0 o pH > 9.0
    Precaución  conductividad > 1000 µS/cm, pH < 6.5 o pH > 8.5
    Apta        en otro caso

Un valor ausente (None) no activa ningún criterio.

Origen de los umbrales:
  · Conductividad 1000 µS/cm: valor máximo aceptable en agua para consumo
    humano, Resolución 2115 de 2007, artículo 3 (Colombia).
  · pH 6.5 y 9.0: rango del artículo 4 de la misma resolución. El límite de
    precaución en 8.5 es del proyecto y es más estricto que la norma.
  · Conductividad 5000 µS/cm, salinidad 4.0 y pH 6.0: criterios del proyecto
    para separar lo crítico. No tienen una fuente normativa.

"Apta" significa solo que la sal y el pH están dentro del rango. Los datos no
incluyen bacterias, nitratos, arsénico ni otros análisis que exige la norma, así
que ninguna fuente se puede declarar potable con ellos.
"""

from typing import Optional

APTA = "Apta"
PRECAUCION = "Precaución"
CRITICO = "Crítico"
ESTADOS = (APTA, PRECAUCION, CRITICO)

UMBRALES = {
    "critico": {"cond_max": 5000.0, "sal_max": 4.0, "ph_min": 6.0, "ph_max": 9.0},
    "precaucion": {"cond_max": 1000.0, "ph_min": 6.5, "ph_max": 8.5},
}


def criterio_principal(
    ph: Optional[float],
    conductividad: Optional[float],
    salinidad: Optional[float] = None,
) -> Optional[dict]:
    """Primer criterio que incumple una medición, en el orden de la regla. None si es Apta."""
    c, p = UMBRALES["critico"], UMBRALES["precaucion"]
    for incumple, severidad, codigo, variable, valor in (
        (_mayor(conductividad, c["cond_max"]), "crit", "COND > 5.000", "conductividad", conductividad),
        (_mayor(salinidad, c["sal_max"]),      "crit", "SAL > 4,0",    "salinidad",     salinidad),
        (_menor(ph, c["ph_min"]),              "crit", "pH < 6,0",     "ph",            ph),
        (_mayor(ph, c["ph_max"]),              "crit", "pH > 9,0",     "ph",            ph),
        (_mayor(conductividad, p["cond_max"]), "warn", "COND > 1.000", "conductividad", conductividad),
        (_menor(ph, p["ph_min"]),              "warn", "pH < 6,5",     "ph",            ph),
        (_mayor(ph, p["ph_max"]),              "warn", "pH > 8,5",     "ph",            ph),
    ):
        if incumple:
            return {"severidad": severidad, "codigo": codigo, "variable": variable, "valor": valor}
    return None


def _mayor(valor: Optional[float], limite: float) -> bool:
    return valor is not None and valor > limite


def _menor(valor: Optional[float], limite: float) -> bool:
    return valor is not None and valor < limite


def clasificar_estado(
    ph: Optional[float],
    conductividad: Optional[float],
    salinidad: Optional[float] = None,
) -> str:
    c = UMBRALES["critico"]
    if (_mayor(conductividad, c["cond_max"]) or _mayor(salinidad, c["sal_max"])
            or _menor(ph, c["ph_min"]) or _mayor(ph, c["ph_max"])):
        return CRITICO

    p = UMBRALES["precaucion"]
    if (_mayor(conductividad, p["cond_max"])
            or _menor(ph, p["ph_min"]) or _mayor(ph, p["ph_max"])):
        return PRECAUCION

    return APTA
