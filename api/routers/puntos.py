"""routers/puntos.py — Puntos de monitoreo con filtros"""

import logging
from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

from auth import require_admin
from calidad import clasificar_estado
from database import get_client

router = APIRouter(prefix="/api/puntos", tags=["Puntos"])


@router.get("")
def get_puntos(
    temporada: Optional[str] = Query(None),
    muni:      Optional[str] = Query(None),
    tipo:      Optional[str] = Query(None),
    estado:    Optional[str] = Query(None),
    zona:      Optional[str] = Query(None),
    limit:     int           = Query(500, ge=1, le=5000),
    offset:    int           = Query(0,   ge=0),
):
    try:
        client = get_client()

        # Selección con relaciones embebidas (PostgREST)
        q = client.table("fact_medicion").select(
            "id_medicion, ph, conductividad, salinidad, temperatura, std_mg_l, estado, "
            "dim_punto!inner(id_punto, tipo, uso, metodo, lat, lon, prof_m, activo, id_municipio), "
            "dim_tiempo!inner(fecha, temporada), "
            "dim_municipio!inner(nombre, zona)",
            count="exact",
        )

        if temporada: q = q.eq("dim_tiempo.temporada", temporada)
        if muni:      q = q.eq("dim_punto.id_municipio", muni)
        if tipo:      q = q.eq("dim_punto.tipo", tipo)
        if estado:    q = q.eq("estado", estado)
        if zona:      q = q.eq("dim_municipio.zona", zona)

        # Sin un orden fijo, PostgreSQL puede devolver la misma fila en dos páginas
        # y saltarse otra.
        q   = q.order("id_medicion").range(offset, offset + limit - 1)
        res = q.execute()

        # Aplanar estructura anidada para que el frontend la consuma igual que real-data.js
        data = []
        for r in (res.data or []):
            p  = r.get("dim_punto",     {})
            t  = r.get("dim_tiempo",    {})
            m  = r.get("dim_municipio", {})
            data.append({
                "id":        r["id_medicion"],
                "muni":      p.get("id_municipio"),
                "muniName":  m.get("nombre"),
                "zona":      m.get("zona"),
                "tipo":      p.get("tipo"),
                "uso":       p.get("uso"),
                "metodo":    p.get("metodo"),
                "temporada": t.get("temporada"),
                "fecha":     t.get("fecha"),
                "lat":       p.get("lat"),
                "lon":       p.get("lon"),
                "prof":      p.get("prof_m"),
                "activo":    p.get("activo"),
                "ph":        r.get("ph"),
                "cond":      r.get("conductividad"),
                "sal":       r.get("salinidad"),
                "temp":      r.get("temperatura"),
                "std":       r.get("std_mg_l"),
                "estado":    r.get("estado"),
            })

        return {"total": res.count if res.count is not None else len(data), "limit": limit, "offset": offset, "data": data}
    except Exception:
        logging.exception("Error en /api/puntos")
        raise HTTPException(status_code=500, detail="Error interno del servidor")


# ── Registro de un punto nuevo (Administración) ──────────────────────────────
MUNICIPIOS = Literal["URI", "MAN", "MAI", "RIO", "ALB", "DIB", "HAT", "BAR", "SJC", "FON", "DIS",
                     "MOL", "JAG", "URM", "VIL"]


class MedicionIn(BaseModel):
    muni:      MUNICIPIOS
    tipo:      Literal["Pozo", "Aljibe", "Manantial"]
    uso:       Literal["Doméstico", "Agropecuario", "Industrial", "Ecosistémico"]
    metodo:    Literal["Sonda multiparámetro", "Conductivímetro", "pHmetro portátil", "Refractómetro"]
    temporada: Literal["Seca", "Húmeda"]
    fecha:     date
    # Recuadro de La Guajira con margen
    lat:  float = Field(..., ge=10.0, le=12.6)
    lon:  float = Field(..., ge=-73.8, le=-71.0)
    ph:   float = Field(..., ge=0, le=14)
    cond: float = Field(..., gt=0, le=200000)
    # Opcionales: un valor ausente se guarda como NULL y no activa criterios
    sal:  Optional[float] = Field(None, ge=0, le=100)
    temp: Optional[float] = Field(None, ge=0, le=60)
    std:  Optional[float] = Field(None, ge=0, le=200000)
    prof: Optional[float] = Field(None, gt=0, le=1000)

    @field_validator("fecha")
    @classmethod
    def _fecha_valida(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("La fecha no puede ser futura")
        if v.year < 2000:
            raise ValueError("Fecha fuera de rango")
        return v


@router.post("", status_code=201, dependencies=[Depends(require_admin)])
def crear_punto(body: MedicionIn):
    """Registra un punto de monitoreo con su medición. Requiere sesión de administrador."""
    m = body.model_dump()
    m["ph"]   = round(m["ph"], 3)
    m["cond"] = round(m["cond"], 1)
    if m["sal"]  is not None: m["sal"]  = round(m["sal"], 3)
    if m["temp"] is not None: m["temp"] = round(m["temp"], 2)
    if m["std"]  is not None: m["std"]  = round(m["std"], 1)
    if m["prof"] is not None: m["prof"] = round(m["prof"], 1)
    m["lat"], m["lon"] = round(m["lat"], 6), round(m["lon"], 6)
    m["estado"] = clasificar_estado(m["ph"], m["cond"], m["sal"])
    m["fecha"]  = m["fecha"].isoformat()

    try:
        res = get_client().rpc("registrar_medicion", {"p": m}).execute()
    except Exception as e:
        logging.exception("Error en POST /api/puntos")
        if "registrar_medicion" in str(e) and ("PGRST202" in str(e) or "does not exist" in str(e)):
            raise HTTPException(
                status_code=503,
                detail="Falta instalar la función registrar_medicion en Supabase "
                       "(api/migraciones/003_registrar_medicion.sql).",
            )
        raise HTTPException(status_code=500, detail="No se pudo guardar el punto.")

    r = res.data or {}
    return {
        "id":        r.get("id_medicion"),
        "muni":      m["muni"],
        "muniName":  r.get("muniName"),
        "zona":      r.get("zona"),
        "tipo":      m["tipo"],
        "uso":       m["uso"],
        "metodo":    m["metodo"],
        "temporada": m["temporada"],
        "fecha":     m["fecha"],
        "lat":       m["lat"],
        "lon":       m["lon"],
        "prof":      m["prof"],
        "activo":    True,
        "ph":        m["ph"],
        "cond":      m["cond"],
        "sal":       m["sal"],
        "temp":      m["temp"],
        "std":       m["std"],
        "estado":    m["estado"],
    }
