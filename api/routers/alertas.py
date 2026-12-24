"""routers/alertas.py — Alertas activas"""

import logging
from fastapi import APIRouter, Query, HTTPException
from calidad import criterio_principal
from database import get_client

NOMBRES  = {"conductividad": "Conductividad", "salinidad": "Salinidad", "ph": "pH"}
UNIDADES = {"conductividad": " µS/cm", "salinidad": " mS/cm", "ph": ""}


def _texto(c):
    """Valor que activó la alerta, con su unidad."""
    return f"{c['valor']:g}{UNIDADES[c['variable']]}"


router = APIRouter(prefix="/api/alertas", tags=["Alertas"])


@router.get("")
def get_alertas(limit: int = Query(50, ge=1, le=500)):
    try:
        client = get_client()
        res = client.rpc("get_alertas", {"p_limit": limit}).execute()
        rows = res.data or []

        alertas = []
        for i, r in enumerate(rows):
            num = lambda k: None if r.get(k) is None else float(r[k])  # noqa: E731
            # Un valor ausente sigue ausente: con "or 0" o "or 7" parecía medido.
            c = criterio_principal(num("ph"), num("conductividad"), num("salinidad"))
            if c is None:
                continue  # el estado guardado es de una regla anterior: hoy no es una alerta

            alertas.append({
                "id":    f"AL-{str(i + 1).zfill(4)}",
                "sev":   c["severidad"],
                "code":  c["codigo"],
                "body":  f"{NOMBRES[c['variable']]} {_texto(c)} en {r.get('id_punto', '')} ({r.get('tipo', '')})",
                "muni":  r.get("muni"),
                "point": r.get("id_punto"),
                "time":  r.get("fecha"),
                "value": _texto(c),
            })

        return alertas
    except Exception:
        logging.exception("Error en /api/alertas")
        raise HTTPException(status_code=500, detail="Error interno del servidor")
