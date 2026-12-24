"""routers/kpis.py — KPIs globales"""

import logging
from fastapi import APIRouter, Query, HTTPException
from typing import Optional
from database import get_client

router = APIRouter(prefix="/api/kpis", tags=["KPIs"])


@router.get("")
def get_kpis(temporada: Optional[str] = Query(None, description="Seca | Húmeda")):
    try:
        client = get_client()
        res = client.rpc("get_kpis", {"p_temporada": temporada}).execute()
        row = res.data

        total    = row.get("total")    or 0
        activos  = row.get("activos")  or 0
        criticos = row.get("criticos") or 0
        aptos    = row.get("aptos")    or 0
        num      = lambda k: None if row.get(k) is None else float(row[k])  # noqa: E731

        cobertura = round(100 * activos / max(total, 1), 1)

        return {
            "total":        total,
            "activos":      activos,
            "criticos":     criticos,
            "precaucion":   row.get("precaucion") or 0,
            "aptos":        aptos,
            "coberturaPct": cobertura,
            "phPromedio":   num("ph_promedio"),
            "condPromedio": num("cond_promedio"),
            "salPromedio":  num("sal_promedio"),
            "tempPromedio": num("temp_promedio"),
        }
    except Exception:
        logging.exception("Error en /api/kpis")
        raise HTTPException(status_code=500, detail="Error interno del servidor")
