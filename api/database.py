"""
database.py — Cliente Supabase (REST/HTTPS, sin psycopg2)
Guajiragua · Sistema BI Hidrogeológico
"""

import base64
import json
import os
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError(
        "Faltan SUPABASE_URL o SUPABASE_KEY en api/.env\n"
        "Copia api/.env.example → api/.env y rellena tus credenciales."
    )


def _es_clave_publica(key: str) -> bool:
    """True si la clave es la pública de Supabase (anon / publishable)."""
    if key.startswith("sb_publishable_"):
        return True
    partes = key.split(".")
    if len(partes) == 3:  # clave JWT antigua: el rol va en el payload
        try:
            payload = partes[1] + "=" * (-len(partes[1]) % 4)
            datos = json.loads(base64.urlsafe_b64decode(payload))
            return datos.get("role") != "service_role"
        except ValueError:
            return False
    return False


# Con RLS activo (migraciones/002_seguridad_rls.sql) la clave pública no ve
# ningún dato, así que la API no arranca con ella en vez de servir tablas vacías.
if _es_clave_publica(SUPABASE_KEY):
    raise RuntimeError(
        "SUPABASE_KEY es la clave pública (anon). La API necesita la clave "
        "secreta: Supabase → Project Settings → API Keys → service_role "
        "o una clave 'sb_secret_…'."
    )


def get_client() -> Client:
    """Retorna un cliente Supabase listo para usar."""
    return create_client(SUPABASE_URL, SUPABASE_KEY)
