"""routers/series.py — Series temporales"""

import logging
from fastapi import APIRouter, Query, HTTPException
from typing import Optional
from database import get_client

router = APIRouter(prefix="/api/series", tags=["Series"])

MESES = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"]

VARIABLES = ("ph", "sal", "cond", "temp")

# Solo hay mediciones en febrero (época seca) y octubre (época de lluvias). Los
# demás meses se devuelven vacíos: no hay datos con los que estimarlos.
MES_SECA, MES_HUMEDA = 1, 9


def _solo(mes, valor):
    return [round(float(valor), 4) if i == mes and valor is not None else None for i in range(12)]


@router.get("/{variable}")
def get_series(variable: str, zona: Optional[str] = Query(None)):
    if variable not in VARIABLES:
        raise HTTPException(status_code=400, detail=f"Variable no válida. Use: {list(VARIABLES)}")
    try:
        client = get_client()
        res    = client.rpc("get_serie_base", {"p_variable": variable, "p_zona": zona}).execute()
        bases  = res.data or {}

        base_seca, base_hum = bases.get("base_seca"), bases.get("base_hum")

        return {
            "variable":  variable,
            "zona":      zona or "Todas",
            "meses":     MESES,
            "seca":      _solo(MES_SECA, base_seca),
            "humeda":    _solo(MES_HUMEDA, base_hum),
            "base_seca": base_seca,
            "base_hum":  base_hum,
        }
    except Exception:
        logging.exception("Error en /api/series")
        raise HTTPException(status_code=500, detail="Error interno del servidor")
