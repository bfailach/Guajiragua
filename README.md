<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marca/guajiragua-logo-oscuro.svg">
    <img src="docs/marca/guajiragua-logo.svg" alt="Guajiragua" height="48">
  </picture>
</p>

<p align="center"><strong>Calidad del agua subterránea en La Guajira, Colombia</strong></p>

<p align="center">
  <a href="https://majestic-biscuit-1790f6.netlify.app">Aplicación</a> ·
  <a href="https://guajiragua.onrender.com/docs">Documentación de la API</a> ·
  <a href="#instalación-local">Instalación</a> ·
  <a href="#licencia">Licencia</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-0f0f0f?style=flat-square" alt="Licencia MIT"></a>
  <img src="https://img.shields.io/badge/Python-3.10%2B-0f0f0f?style=flat-square" alt="Python 3.10 o superior">
  <img src="https://img.shields.io/badge/FastAPI-0.115-0f0f0f?style=flat-square" alt="FastAPI 0.115">
  <img src="https://img.shields.io/badge/React-18-0f0f0f?style=flat-square" alt="React 18">
  <img src="https://img.shields.io/badge/PostgreSQL-Supabase-0f0f0f?style=flat-square" alt="PostgreSQL en Supabase">
</p>

![Página de inicio de Guajiragua](docs/capturas/00-inicio.jpg)

Guajiragua es un sistema de inteligencia de negocios para el monitoreo de la calidad del agua subterránea en el departamento de La Guajira, Colombia.

Integra 1.735 mediciones fisicoquímicas de pozos, aljibes y manantiales de 15 municipios en una bodega de datos con modelo estrella. Las expone mediante una API REST y las presenta en un tablero web con mapa, tendencias estacionales, alertas por umbral y generación de reportes. Incluye una página de inicio con información en lenguaje sencillo para los habitantes de La Guajira.

La bodega de datos sigue la metodología de modelado dimensional de Kimball.

## Funcionalidades

- **Consulta para la comunidad.** Mapa satelital del departamento con el estado del agua de cada municipio, consulta por municipio y fuentes cercanas según la ubicación del teléfono, con recomendaciones en lenguaje sencillo.
- **Información fisicoquímica.** Mapa por municipio, indicadores y detalle de pH, conductividad, salinidad, temperatura y sólidos disueltos.
- **Tendencias.** Comparación entre época seca y época de lluvias por municipio.
- **Alertas.** Clasificación de cada fuente como `Apta`, `Precaución` o `Crítico` con una regla fija de conductividad, salinidad y pH.
- **Reportes.** Generación y descarga en PDF, CSV y XLSX.
- **Administración.** Registro de nuevos puntos de monitoreo, con inicio de sesión y bloqueo por intentos fallidos.
- **Funciona sin el servidor.** Si la API no responde, la aplicación usa una copia de los datos incluida en el frontend.

## Capturas

| | |
|---|---|
| ![Información fisicoquímica](docs/capturas/01-fisicoquimica.jpg) | ![Análisis de tendencias](docs/capturas/02-tendencias.jpg) |
| Información fisicoquímica | Análisis de tendencias |
| ![Centro de alertas](docs/capturas/03-alertas.jpg) | ![Administración](docs/capturas/05-administracion.jpg) |
| Centro de alertas | Administración de puntos de monitoreo |
| ![Inicio de sesión](docs/capturas/04-inicio-sesion.jpg) | |
| Inicio de sesión administrativo | |

## Contenido

1. [Arquitectura](#arquitectura)
2. [Página de inicio](#página-de-inicio)
3. [Datos](#datos)
4. [Modelo dimensional](#modelo-dimensional)
5. [Indicadores y reglas de clasificación](#indicadores-y-reglas-de-clasificación)
6. [Estructura del repositorio](#estructura-del-repositorio)
7. [Instalación local](#instalación-local)
8. [Configuración](#configuración)
9. [Despliegue](#despliegue)
10. [API](#api)
11. [Autenticación](#autenticación)
12. [Limitaciones conocidas](#limitaciones-conocidas)
13. [Contribuir](#contribuir)
14. [Marca](#marca)
15. [Licencia](#licencia)

## Arquitectura

```
 Fuente (CSV)           Bodega de datos            Servicio               Presentación
 ─────────────          ───────────────            ────────               ────────────
 Mapa_PH_Guajira  ──►   PostgreSQL (Supabase)  ──► API REST (FastAPI) ──► Aplicación web (React)
                        modelo estrella            Render                 Netlify
                        funciones SQL de           autenticación          mapa, tendencias,
                        agregación                 administrativa         alertas, reportes
                                                                              │
                        real-data.js  ◄───────────────────────────────────────┘
                        copia estática usada si la API no responde
```

| Capa | Tecnología | Ubicación |
|------|------------|-----------|
| Bodega de datos | PostgreSQL en Supabase | `api/schema.sql`, `api/create_functions.sql` |
| Carga de datos | Python, cliente Supabase | `api/load_to_supabase.py`, `api/migraciones/` |
| API | Python 3, FastAPI, Uvicorn | `api/` |
| Frontend | React 18, Leaflet con imágenes satelitales de Esri (World Imagery), SheetJS; compilado con esbuild para producción | raíz del repositorio (`build.mjs` genera `dist/`) |
| Pruebas | pytest (regla, ETL y API); Playwright con Chrome sin ventana (interfaz) | `tests/` |
| ETL de referencia | Python, pandas | `etl/etl_guajira.py` |

Mientras se descargan los archivos, la página muestra un esqueleto con su estructura. La app aparece de inmediato con la copia de datos incluida (`real-data.js`) y no espera al servidor, que en el plan gratuito de Render puede tardar hasta 35 segundos en despertar. En segundo plano consulta `GET /api/health` y descarga las mediciones paginadas desde `GET /api/puntos`; si llegan y son distintas de la copia, actualiza los datos. El pie de página indica el origen (`DATOS EN VIVO` o `COPIA DE LOS DATOS INCLUIDA EN LA APP`).

**Compilación.** En producción el JSX llega ya compilado y minificado, con React en versión de producción, y SheetJS se descarga solo al generar un XLSX. La descarga inicial pasa de unos 1.300 KB a unos 140 KB comprimidos, y en un celular lento la app queda usable en menos de un segundo, frente a unos cinco antes.

Cada sección tiene su propia dirección, así que el botón Atrás, recargar y compartir un enlace funcionan:

| Ruta | Sección |
|------|---------|
| `#/` | Página de inicio |
| `#/fisicoquimica` | Información fisicoquímica |
| `#/tendencias` | Análisis de tendencias |
| `#/alertas` | Alertas |
| `#/administracion` | Administración (requiere inicio de sesión) |

## Página de inicio

Es la página que se abre al entrar, y se vuelve a ella con **Inicio** o con el nombre Guajiragua del menú. Está dirigida a los habitantes de La Guajira:

- **Mapa satelital.** Ocupa la primera pantalla: una imagen satelital de La Guajira (Esri World Imagery) con los límites de los municipios y una etiqueta por cada uno de los 15, unida a su punto por una línea. La etiqueta muestra la parte de sus fuentes sin problemas detectados, en verde (70 % o más), naranja (45–69 %) o rojo (menos de 45 %). Las etiquetas se reparten en dos columnas a los lados del departamento para que ninguna tape a otra, ni al título, la leyenda o el resumen. Fuera del departamento la imagen se oscurece. El mapa no pasa del alto de la ventana, así que la leyenda y la atribución de las imágenes se ven sin desplazarse.
- **Nubes.** Sobre la imagen se mueven nubes con su luz y su sombra, hacia el suroeste como los vientos alisios. Son decorativas: no representan el clima del momento. Van debajo de los límites, las etiquetas y la atribución, y son menos densas sobre el departamento. Se detienen con el mapa fuera de la pantalla, quedan quietas con "reducir movimiento" activado y no aparecen si el navegador no tiene WebGL.
- **Resumen del municipio.** Al tocar una etiqueta, su resumen aparece en un panel a la derecha del mapa: la parte de fuentes sin problemas, una frase ("4 de cada 10 fuentes de Uribia no son aptas para beber"), el número de fuentes en cada estado y un botón para buscar las fuentes cercanas. Para cada fuente se usa su medición más reciente: 1.701 fuentes a partir de las 1.735 mediciones.
- **Tabla de municipios.** Los 15 municipios con su número de fuentes, una barra con la distribución por estado y la parte sin problemas. Al elegir uno, la página sube al mapa con su resumen.
- **Fuentes cerca de ti.** Con la ubicación del teléfono, lista las fuentes más cercanas, su distancia y su estado, e indica a qué distancia está la fuente sin problemas más cercana. El detalle de cada una explica en lenguaje sencillo por qué tiene ese estado, qué hacer con el agua y los valores medidos. La ubicación se usa solo en el navegador y no se envía a ningún servidor.
- **Qué hacer con el agua.** Una tabla con los usos (beber, cocinar, teteros de bebé, bañarse y lavar) según el estado de la fuente, presentados como "Sin problemas detectados" (`Apta`), "Usar con cuidado" (`Precaución`) y "No apta para beber" (`Crítico`). No se usa "potable", porque las mediciones no incluyen análisis microbiológico. Por eso la página recomienda hervir el agua de cualquier fuente antes de beberla, aclara que hervir no le quita la sal e indica acudir al centro de salud si alguien se enferma.

**En el celular.** El mapa ocupa toda la pantalla y las etiquetas muestran nombre y porcentaje (San Juan del Cesar se abrevia a "San Juan"). El resumen del municipio queda debajo del mapa, la tabla de qué hacer se muestra como una tarjeta por estado y el detalle de una fuente sube desde abajo, a todo el ancho.

## Datos

| Atributo | Valor |
|----------|-------|
| Fuente | `Mapa_PH_Guajira.csv` (Servicio Geológico Colombiano / Corpoguajira) |
| Mediciones | 1.735 |
| Municipios | Los 15 del departamento: Uribia, Riohacha, Maicao, Manaure, Albania, San Juan del Cesar, Fonseca, Urumita, Villanueva, Barrancas, Dibulla, La Jagua del Pilar, El Molino, Hatonuevo, Distracción |
| Tipos de captación | Pozo, aljibe, manantial |
| Campañas | Época seca, febrero de 2026 (1.543 mediciones); época húmeda, octubre de 2025 (192 mediciones) |
| Variables | pH, conductividad eléctrica (µS/cm), salinidad (mS/cm), temperatura (°C), sólidos totales disueltos (mg/L), profundidad (m) |
| Coordenadas | Convertidas de MAGNA-SIRGAS / Colombia Bogotá (EPSG:3116) a WGS84 |

**Valores ausentes.** Se almacenan como nulos, se muestran como "—" y no cuentan en los promedios. En la fuente aparecían como números:

| Variable | Registros | Valor en la fuente | Motivo |
|----------|-----------|--------------------|--------|
| Salinidad | 65 | 0 | El sensor no registró el dato |
| Sólidos totales disueltos | 64 | 0 | El sensor no registró el dato |
| Temperatura | 27 | 0 °C | El sensor no registró el dato |
| Profundidad | 703 | 10 m | Valor de relleno: aparece en el 40 % de los registros y en los 11 municipios asignados entonces |

La sonda multiparámetro calcula la salinidad y los sólidos disueltos a partir de la conductividad (aproximadamente 0,00055 y 0,49 veces su valor). Por eso un 0 en esas variables con conductividad normal indica un dato no registrado. No se imputan.

**Unidad de la salinidad.** La fuente la rotula en mS/cm, pero la relación con la conductividad (0,00055 por µS/cm) corresponde a una concentración en g/L. Con 1.000 µS/cm, la fuente registra 0,55; en mS/cm sería 1,0. La aplicación conserva el valor y el rótulo originales hasta que se confirme con quien tomó las mediciones.

## Modelo dimensional

Esquema estrella con una tabla de hechos al nivel de medición individual.

```
                 dim_municipio
                 id_municipio (PK)
                 nombre, zona, código DANE
                       │
 dim_punto ────── fact_medicion ────── dim_tiempo
 id_punto (PK)    id_medicion (PK)     id_tiempo (PK)
 tipo, uso,       id_punto (FK)        fecha, temporada
 método, lat,     id_municipio (FK)
 lon, prof_m,     id_tiempo (FK)
 activo           ph, conductividad, salinidad,
                  temperatura, std_mg_l, estado
```

La agregación se resuelve en la base de datos mediante funciones SQL invocadas por la API: `get_kpis`, `get_municipios`, `get_serie_base` y `get_alertas`. El diagrama completo y la matriz de bus empresarial están en `docs/modelo/`.

## Indicadores y reglas de clasificación

Cada medición se clasifica con una regla única, definida en `api/calidad.py`. La usan la carga a la base de datos, el ETL y el script de migración. El frontend replica la misma regla en `clasificarEstado` (`mock-data.jsx`).

| Estado | Condición (basta con una) |
|--------|---------------------------|
| `Crítico` | Conductividad > 5.000 µS/cm; salinidad > 4,0 mS/cm; pH < 6,0 o pH > 9,0 |
| `Precaución` | Conductividad > 1.000 µS/cm; pH < 6,5 o pH > 8,5 |
| `Apta` | Ninguna de las anteriores |

Un valor ausente no activa ningún criterio. Si se cambia un umbral, hay que cambiarlo en `api/calidad.py`, en `mock-data.jsx` en `api/create_functions.sql` y en las migraciones 001 y 004. `tests/test_datos.py` comprueba que todos coincidan.

De dónde sale cada umbral:

| Umbral | Origen |
|--------|--------|
| Conductividad 1.000 µS/cm | Máximo aceptable para agua de consumo humano: [Resolución 2115 de 2007](https://www.minvivienda.gov.co/sites/default/files/normativa/2115%20-%202007.pdf), artículo 3 |
| pH 6,5 y 9,0 | Rango de la misma resolución, artículo 4 |
| pH 8,5 | Criterio del proyecto, más estricto que la norma |
| Conductividad 5.000 µS/cm, salinidad 4,0 y pH 6,0 | Criterio del proyecto para separar lo crítico. No tienen una fuente normativa |

`Apta` no significa potable. La norma exige además análisis microbiológicos y de sustancias como nitratos o arsénico, y estas mediciones no los incluyen.

Hay una alerta por cada fuente cuya medición más reciente queda en `Crítico` (alerta crítica) o `Precaución` (advertencia). El código de la alerta indica el criterio principal que incumple, con el mismo orden de la regla:

| Código | Condición | Severidad |
|--------|-----------|-----------|
| `COND > 5.000` | Conductividad > 5.000 µS/cm | Crítica |
| `SAL > 4,0` | Salinidad > 4,0 mS/cm | Crítica |
| `pH < 6,0` / `pH > 9,0` | pH fuera de 6,0–9,0 | Crítica |
| `COND > 1.000` | Conductividad > 1.000 µS/cm | Advertencia |
| `pH < 6,5` / `pH > 8,5` | pH fuera de 6,5–8,5 | Advertencia |

La fecha de cada alerta es la de la medición. No hay detección en tiempo real: las alertas se recalculan cada vez que se cargan los datos, y una fuente sale de la lista cuando una medición nueva queda dentro de lo normal. La página de alertas las agrupa por municipio.

**Totales coherentes entre secciones.** Inicio, Alertas e Información fisicoquímica cuentan por defecto la medición más reciente de cada fuente (1.701 fuentes). En Información fisicoquímica el filtro **Época** permite ver en cambio las mediciones de la época seca, de la época de lluvias o todas, y la línea "Mostrando" indica siempre qué se está contando.

**Reportes.** El PDF y el XLSX calculan sus indicadores y su resumen por municipio con las mediciones que incluyen, después de aplicar los filtros. Los indicadores disponibles son el número de mediciones en cada estado, el pH promedio, la conductividad mediana y las fuentes en uso. Para la conductividad se usa la mediana porque unas pocas fuentes muy saladas suben mucho el promedio.

## Estructura del repositorio

```
.
├── index.html               Punto de entrada del frontend
├── logo.svg                 Logotipo de la barra superior
├── favicon.svg              Ícono del sitio
├── apple-touch-icon.png     Ícono para la pantalla de inicio del teléfono
├── config.js                URL de la API según el entorno (local o producción)
├── api-client.js            Carga de datos, modo sin conexión y sesión administrativa
├── real-data.js             Copia estática de las 1.735 mediciones
├── mock-data.jsx            Catálogos, agregaciones e indicadores en el cliente
├── components.jsx           Componentes compartidos de la interfaz
├── map-guajira.jsx          Mapa por municipio (Leaflet)
├── guajira-municipios.geojson  Contornos de los municipios de La Guajira para el mapa
├── guajira-contorno.png     Contorno del departamento, fondo de la sección de fuentes cercanas
├── nubes.jsx                Nubes en movimiento sobre el mapa del inicio (WebGL)
├── page-inicio.jsx          Página: inicio, información para los habitantes
├── page-fisicoquimica.jsx   Página: información fisicoquímica
├── page-tendencias.jsx      Página: análisis de tendencias
├── page-alertas.jsx         Página: centro de alertas
├── page-admin.jsx           Página: administración de puntos de monitoreo
├── admin-auth.jsx           Inicio de sesión de la página de administración
├── report-generator.jsx     Generador de reportes (PDF, CSV, XLSX)
├── styles.css
├── render.yaml              Definición del servicio en Render
├── netlify.toml             Compilación y publicación en Netlify
├── build.mjs                Compilación del frontend para producción (npm run build → dist/)
├── package.json             Herramientas de compilación (esbuild, React)
├── start-api.bat            Arranque local de la API (Windows)
├── start-frontend.bat       Arranque local del frontend (Windows)
├── api/
│   ├── main.py              Aplicación FastAPI, CORS y registro de rutas
│   ├── auth.py              Autenticación administrativa
│   ├── calidad.py           Regla única de clasificación de calidad
│   ├── crear_admin.py       Generador de credenciales del administrador
│   ├── database.py          Cliente de Supabase
│   ├── routers/             kpis, puntos, municipios, alertas, series
│   ├── schema.sql           Tablas, índices y vistas
│   ├── create_functions.sql Funciones de agregación
│   ├── load_to_supabase.py  Carga inicial de las mediciones
│   ├── migraciones/         Correcciones para bases ya cargadas
│   ├── requirements.txt
│   └── .env.example
├── etl/
│   ├── etl_guajira.py       Pipeline ETL de referencia (extracción, transformación, carga a Excel)
│   ├── municipios_mgn2023.csv   Municipio de cada medición según los límites DANE 2023
│   └── verificar_municipios.py  Compara el municipio asignado con los contornos simplificados
├── tests/
│   ├── test_datos.py        Pruebas de la regla, el ETL, la API y los datos incluidos
│   └── e2e.py               Pruebas de extremo a extremo del frontend compilado
└── docs/
    ├── REVISION.md          Revisión técnica: hallazgos, cambios y pendientes
    ├── modelo/              Diagrama del modelo estrella (draw.io y HTML)
    ├── marca/               Logotipo, ícono y vista previa para redes
    └── capturas/
```

## Instalación local

Requisitos: Python 3.10 o superior y un proyecto de Supabase.

### 1. Base de datos

En el editor SQL de Supabase, ejecutar en orden:

1. `api/schema.sql`
2. `api/create_functions.sql`
3. `api/migraciones/002_seguridad_rls.sql`, que activa RLS y deja la base accesible solo con la clave secreta
4. `api/migraciones/003_registrar_medicion.sql`, la función que usa la API para registrar puntos nuevos

En una base cargada antes de la corrección de valores ausentes, ejecutar además `api/migraciones/001_valores_ausentes.sql`. En una base cargada con el umbral anterior de conductividad (2.500 µS/cm), ejecutar `api/migraciones/004_umbral_conductividad.sql`, que recalcula el estado de las mediciones. Las dos son idempotentes. En una base cargada con los municipios asignados por cercanía, ejecutar `api/migraciones/005_municipio_por_coordenadas.sql`: comprueba que las 400 mediciones estén donde espera y, si no, no cambia nada. `005_municipio_por_coordenadas_deshacer.sql` la revierte. Después, `api/migraciones/006_municipio_limites_2023.sql` hace lo mismo con 126 mediciones; para revertir las dos, deshacer primero la 006.

### 2. API

```bash
cd api
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # Windows: copy .env.example .env
```

Completar `SUPABASE_URL` y `SUPABASE_KEY` en `api/.env`. Después:

```bash
python crear_admin.py              # genera las credenciales del administrador; copiar la salida a .env
python load_to_supabase.py         # carga inicial, una sola vez
uvicorn main:app --reload --port 8000
```

La API queda en `http://localhost:8000` y su documentación en `http://localhost:8000/docs`.

### 3. Frontend

**Desarrollo.** Desde la raíz del repositorio, sin instalar nada:

```bash
python -m http.server 3001
```

Abrir `http://localhost:3001`. En este modo el JSX se compila en el navegador, así que los cambios se ven al recargar. En Windows, `start-api.bat` y `start-frontend.bat` hacen los mismos pasos.

**Versión de producción.** Requiere Node.js 18 o superior:

```bash
npm install
npm run build                     # genera dist/
python -m http.server 3001 -d dist
```

`build.mjs` toma el orden de los scripts de `index.html`; un archivo `.jsx` nuevo solo necesita agregarse ahí.

**Pruebas de datos y API.** `tests/test_datos.py` revisa los límites de la regla y que el frontend, la API y el SQL usen los mismos, la limpieza del ETL, la paginación, las alertas y el inicio de sesión con un cliente de Supabase simulado, y que la copia incluida corresponda a lo que dice este README:

```bash
pip install -r api/requirements.txt pandas openpyxl httpx pytest
pytest tests/test_datos.py
```

**Pruebas de la interfaz.** `tests/e2e.py` abre la versión compilada en Chrome sin ventana y hace unas 1.500 comprobaciones en escritorio y en celular:

- cada sección carga sin errores de JavaScript y sin desplazamiento horizontal;
- el menú no se mueve al cambiar de sección, cada sección cabe en la barra y el menú no tapa el encabezado;
- en el inicio, en siete tamaños de pantalla: las 15 etiquetas del mapa con su nombre y su línea, sin chocar entre sí ni con el título, la leyenda, la atribución de las imágenes o el resumen; la leyenda y la atribución visibles sin desplazarse; el nombre del menú, el título y la leyenda alineados;
- las nubes del inicio: que cubran el mapa sin tapar las etiquetas, que se detengan fuera de la pantalla o con "reducir movimiento", y que sin WebGL el mapa quede igual;
- la elección de municipio desde el mapa y desde la tabla, las fuentes cercanas con una ubicación simulada, el detalle de una fuente y la tabla de qué hacer;
- el mapa de Información fisicoquímica, los filtros de tendencias y alertas, el acceso de administración y la búsqueda de puntos;
- en el celular: el mapa a pantalla completa, botones a todo el ancho, el detalle de una fuente desde abajo, las alertas como tarjetas y las leyendas sin cortes.

La red queda aislada: la API, los mosaicos del mapa y las fuentes tipográficas se simulan, así que las pruebas no revisan la imagen satelital en sí.

```bash
pip install playwright
npm run build
python3 tests/e2e.py                          # CHROME=/ruta/al/navegador si no está en /usr/bin/google-chrome
python3 tests/e2e.py --capturas capturas/      # además guarda una captura de cada página
LEAFLET_DIR=node_modules/leaflet/dist python3 tests/e2e.py   # Leaflet local en lugar de unpkg
```

## Configuración

Variables de entorno de la API (`api/.env` en local, panel de Render en producción):

| Variable | Obligatoria | Descripción |
|----------|-------------|-------------|
| `SUPABASE_URL` | Sí | URL del proyecto de Supabase |
| `SUPABASE_KEY` | Sí | Clave secreta de Supabase (`service_role` o `sb_secret_…`). La API no arranca con la clave pública |
| `ADMIN_USER` | Para administración | Usuario administrador |
| `ADMIN_PASSWORD_HASH` | Para administración | Hash PBKDF2-SHA256 de la contraseña; se genera con `crear_admin.py` |
| `AUTH_SECRET` | Para administración | Clave aleatoria de al menos 32 caracteres para firmar las sesiones |
| `AUTH_TTL_MIN` | No | Duración de la sesión en minutos; por defecto 60 |
| `FRONTEND_ORIGINS` | No | Orígenes adicionales permitidos por CORS, separados por coma |

`api/.env` está excluido del control de versiones y no debe subirse al repositorio.

La URL de la API que usa el frontend se define en `config.js`: `http://localhost:8000` cuando la página se sirve desde `localhost` y la URL de Render en cualquier otro caso.

## Despliegue

**API (Render).** `render.yaml` define el servicio web. Las variables `SUPABASE_URL`, `SUPABASE_KEY`, `ADMIN_USER` y `ADMIN_PASSWORD_HASH` se ingresan manualmente en el panel. `AUTH_SECRET` lo genera Render.

**Seguridad de la base.** El navegador nunca se conecta a Supabase: todas las consultas pasan por la API, que usa la clave secreta. `002_seguridad_rls.sql` activa RLS sin políticas y quita los permisos de las claves públicas, de modo que la clave `anon` no puede leer ni escribir nada aunque alguien la consiga. La clave secreta solo debe estar en Render y en `api/.env`, nunca en el frontend.

**Frontend (Netlify).** `netlify.toml` indica a Netlify que ejecute `npm ci && npm run build` y publique la carpeta `dist/`, con caché larga para los archivos con huella y sin caché para `index.html`. Esto aplica cuando el sitio está conectado al repositorio de GitHub. Si se publica arrastrando una carpeta, hay que ejecutar `npm run build` y subir `dist/`, no la raíz del repositorio. Si el dominio cambia, hay que agregarlo a la lista de orígenes de `api/main.py` o a `FRONTEND_ORIGINS`.

## API

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/health` | Estado del servicio y número de mediciones en la bodega |
| `GET` | `/api/kpis?temporada=` | Indicadores globales, opcionalmente por época (`Seca`, `Húmeda`) |
| `GET` | `/api/puntos` | Mediciones con filtros `temporada`, `muni`, `tipo`, `estado`, `zona`; paginación con `limit` (máx. 5.000) y `offset` |
| `GET` | `/api/municipios?temporada=` | Agregados por municipio |
| `GET` | `/api/alertas?limit=` | Mediciones en estado `Crítico` o `Precaución`, ordenadas por severidad y fecha |
| `GET` | `/api/series/{variable}?zona=` | Promedio de `ph`, `sal`, `cond` o `temp` en los meses medidos; los demás llegan vacíos |
| `POST` | `/api/auth/login` | Inicio de sesión administrativo |
| `GET` | `/api/auth/me` | Validación de la sesión actual |
| `POST` | `/api/puntos` | Registra un punto con su medición. Requiere sesión de administrador |

Los endpoints de consulta son públicos y de solo lectura. `POST /api/puntos` es el único que escribe: asigna el siguiente código `GJ-NNNNN`, calcula el estado con `api/calidad.py` y guarda el punto y la medición en una sola transacción (función `registrar_medicion`). Salinidad, temperatura, STD y profundidad son opcionales; pH, conductividad, fecha y coordenadas son obligatorios.

## Autenticación

La página de administración, que incluye el generador de reportes, exige iniciar sesión.

- Las credenciales se definen con variables de entorno. La contraseña se almacena solo como hash PBKDF2-SHA256 de 600.000 iteraciones con sal aleatoria.
- `POST /api/auth/login` devuelve un token firmado con HMAC-SHA256 y fecha de vencimiento. El cliente lo envía en la cabecera `Authorization: Bearer`.
- El frontend guarda la sesión en `sessionStorage`. La sesión termina al cerrar la pestaña, al vencer el token o con la opción de cerrar sesión.
- Tras 5 intentos fallidos desde una misma IP, o 20 en total, el inicio de sesión se bloquea durante 15 minutos.
- Los endpoints de escritura se protegen con la dependencia `require_admin` de `api/auth.py`, como `POST /api/puntos`:

```python
from fastapi import Depends
from auth import require_admin

@router.post("", dependencies=[Depends(require_admin)])
def crear_medicion(...):
    ...
```

## Limitaciones conocidas

- **Son datos recopilados, no un concepto técnico.** La aplicación reúne mediciones y las clasifica con reglas fijas. No certifica que el agua se pueda beber. Un especialista en calidad del agua debe revisar la unidad de la salinidad y los límites de la clasificación. De ellos, el de conductividad de 1.000 µS/cm viene de la Resolución 2115 de 2007; 5.000 µS/cm, salinidad 4,0 y pH 6,0 y 8,5 son criterios del proyecto. Las páginas públicas y los reportes en PDF y XLSX muestran este aviso; el CSV no lo incluye, para no alterar la tabla.
- **Municipios cerca de los límites.** El municipio se asignó al principio por cercanía a la cabecera y se corrigió en dos pasos: 400 mediciones con los contornos simplificados del repositorio (migración 005) y 126 con los límites municipales del DANE de 2023 (migración 006), consultados en la copia que publica la RMBC. 55 mediciones quedan a menos de 200 m de un límite y conservan su municipio, porque las coordenadas no alcanzan para decidirlas. El corte de 200 m es un criterio de esta revisión, no una norma. El resultado de cada medición está en `etl/municipios_mgn2023.csv`.
- **Mediciones fuera de La Guajira.** Según los límites de 2023, 51 mediciones quedan fuera del departamento, hasta 3,6 km. Conservan su municipio. Sin los registros originales no se sabe si el error está en las coordenadas.
- **El mapa usa contornos simplificados.** Cerca de un límite, un punto puede verse dibujado sobre el municipio vecino aunque el asignado sea el correcto.
- **Dos campañas.** Los datos cubren febrero de 2026 (época seca) y octubre de 2025 (época húmeda). No hay valores para los demás meses, y la aplicación no los estima.
- **Fuente original.** `Mapa_PH_Guajira.csv` no está en el repositorio, así que la conversión de coordenadas y la asignación de municipios no se pueden repetir desde aquí.
- **Épocas no comparables del todo.** Las dos campañas no midieron las mismas fuentes (1.543 mediciones en época seca y 192 en lluvias), por lo que la comparación entre épocas es orientativa. La página lo indica.
- **Imágenes satelitales.** Los mapas usan los mosaicos de Esri World Imagery, que se descargan al abrir la página y requieren conexión a internet. Sin conexión, el mapa del inicio muestra un fondo oscuro con las etiquetas en su lugar. La atribución "Imágenes: Esri, Maxar, Earthstar Geographics" debe quedar visible.
- **Nombres en el mapa de datos en el celular.** En Información fisicoquímica, los nombres de los municipios se ocultan en pantallas pequeñas, donde se encimaban; aparecen al tocar cada municipio.
- **Contornos del mapa.** Los límites de los municipios van incluidos en `guajira-municipios.geojson` (extraídos de [TakaraDasein/JSON-Colombia](https://github.com/TakaraDasein/JSON-Colombia), basado en DANE 2018). Si ese archivo falta, el mapa intenta descargar el de todo el país y, si tampoco lo logra, muestra círculos por municipio.
- **Puntos registrados.** Se pueden crear desde Administración, pero no editar ni desactivar desde la interfaz; eso se hace por ahora en el editor de tablas de Supabase.
- **Reportes.** El generador produce y descarga reportes en PDF, CSV y XLSX en el momento. No hay programación, envío por correo ni historial guardado en el servidor: la lista de reportes generados se limita a la sesión actual.
- **Salinidades inconsistentes.** En cuatro mediciones (GJ-00165, GJ-00200, GJ-01612, GJ-01717) la salinidad es entre 2 y 10 veces mayor que la correspondiente a su conductividad. En GJ-00165 los sólidos disueltos sí corresponden a la conductividad; en las otras tres también son anómalos. Probablemente son errores de registro. Se conservan tal como están en la fuente y las cuatro quedan clasificadas como `Crítico` por salinidad > 4,0 mS/cm.


## Contribuir

Los reportes de errores y las propuestas se reciben como *issues* en GitHub. Para proponer un cambio:

1. Crea una rama a partir de `main`.
2. Sigue la instalación local y comprueba que el frontend compila con `npm run build`.
3. Abre un *pull request* que explique qué cambia y por qué. Si cambia la interfaz, incluye una captura.

Los cambios en las reglas de clasificación (`api/calidad.py` y `mock-data.jsx`) deben mantener las dos implementaciones iguales y actualizar la sección [Indicadores y reglas de clasificación](#indicadores-y-reglas-de-clasificación).

## Marca

El logotipo es el nombre, sin símbolo, en Inter Display Bold con espaciado cerrado. Para tamaños pequeños, como el ícono del sitio, se usa una G mayúscula blanca sobre fondo negro, con la mitad inferior llena como el nivel del agua en un pozo.

La aplicación usa Inter para el texto, Inter Tight para los títulos y JetBrains Mono para cifras, códigos y etiquetas. La interfaz es en blanco y negro; el color queda solo para los tres estados del agua: verde (sin problemas detectados), naranja (usar con cuidado) y rojo (no apta para beber). Las épocas se distinguen en negro (seca) y gris (lluvias), para no confundirlas con los estados.

El menú ocupa todo el ancho de la ventana y queda fijo al cambiar de sección. En escritorio, el nombre del menú y los elementos del mapa del inicio comparten el mismo margen lateral: 56 px, o 32 px entre 781 y 1.200 px de ancho. En el celular, el menú tiene dos filas: el nombre arriba y las cinco secciones con nombres cortos debajo.

Los archivos están en [`docs/marca`](docs/marca): el logotipo para fondo claro y oscuro, el ícono y una imagen de 1280 × 640 para la vista previa del repositorio en redes. Las letras están convertidas en trazos, así que no necesitan la fuente instalada.

## Licencia

El código se distribuye bajo la [licencia MIT](LICENSE).

Las mediciones provienen del Servicio Geológico Colombiano y Corpoguajira; los contornos municipales, de [TakaraDasein/JSON-Colombia](https://github.com/TakaraDasein/JSON-Colombia), basados en el DANE; y las imágenes satelitales, de Esri World Imagery (Esri, Maxar, Earthstar Geographics). Su uso está sujeto a las condiciones de cada fuente.
