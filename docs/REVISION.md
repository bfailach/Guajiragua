# Revisión técnica

Diciembre de 2026. Alcance: datos, regla de calidad, ETL, base de datos, API, interfaz, reportes, pruebas y documentación.

## Lo que cambia para quien usa la aplicación

El estado de 651 de las 1.735 mediciones pasa de `Apta` a `Precaución`. No cambió ningún dato medido: cambió el límite de conductividad, que era de 2.500 µS/cm y ahora es de 1.000, el máximo de la [Resolución 2115 de 2007](https://www.minvivienda.gov.co/sites/default/files/normativa/2115%20-%202007.pdf) para agua de consumo.

| Estado | Antes | Ahora |
|--------|-------|-------|
| `Apta` | 1.075 | 424 |
| `Precaución` | 382 | 1.033 |
| `Crítico` | 278 | 278 |

En las 1.701 fuentes (medición más reciente), las advertencias pasan de 374 a 1.012. Las críticas siguen en 267.

## Hallazgos y correcciones

| # | Hallazgo | Corrección |
|---|----------|------------|
| 1 | La página dirigida a los habitantes mostraba como "sin problemas detectados" agua con más del doble de la conductividad que permite la norma | Límite de 1.000 µS/cm en Python, JavaScript y SQL, con su fuente. Migración `004` para las bases ya cargadas |
| 2 | Recomendaba usar esa agua hervida para teteros de bebé, sin análisis de nitratos ni bacterias | Recomienda agua tratada y dice qué no se midió |
| 3 | Los indicadores y el resumen por municipio de los reportes salían de todas las mediciones, no de las filtradas | Se calculan con las mediciones del reporte |
| 4 | Las fechas del periodo "Personalizado" no hacían nada, y en los demás periodos se perdía el primer día por la zona horaria | Campos de fecha reales y comparación por fecha, sin hora |
| 5 | El generador anunciaba páginas, filas y tamaños inventados, y descripciones que no correspondían (gráficas, tableros, otros umbrales) | Muestra el número de mediciones que va a exportar. Se quitaron las descripciones falsas |
| 6 | Los índices IPH e IDA no tenían fuente. El IPH bajaba cuando el pH era neutro | Retirados de los reportes, la API y la documentación |
| 7 | La "curva mensual" completaba diez meses con factores estacionales inventados, distintos en la API y en la interfaz | Retirada. La API devuelve solo los meses medidos |
| 8 | Si faltaba el archivo de origen, el ETL generaba 350 mediciones falsas y seguía sin avisar | Falla con un mensaje. Los datos inventados requieren `--demo` y se guardan en otro archivo |
| 9 | El ETL clasificaba como `Apta` una fila sin pH ni conductividad, aceptaba fechas inválidas e identificadores repetidos, y no quitaba el relleno de 10 m de profundidad | Los descarta o los convierte a nulo, e informa cuántos |
| 10 | `/api/puntos` paginaba sin orden: una medición podía repetirse y otra faltar. `total` era el tamaño de la página | Orden por identificador y total real. El cliente rechaza una descarga incompleta |
| 11 | Las alertas de la API mostraban el pH como valor aunque la causa fuera la conductividad, y un dato ausente como 0 o 7 | Muestran el criterio que se incumple y su valor |
| 12 | La API devolvía 0 en promedios sin datos | Devuelve nulo |

## Sin resolver: requiere una decisión o la fuente original

1. **Municipio asignado.** 514 de las 1.735 mediciones (30 %) están, según los límites del DANE, en un municipio distinto del asignado. Reasignarlas cambia todas las cifras por municipio y agrega cuatro que hoy no aparecen, así que no se hizo sin confirmarlo. La página de inicio y el README lo advierten, y `etl/verificar_municipios.py` produce la lista.
2. **Unidad de la salinidad.** El rótulo dice mS/cm, pero los valores corresponden a g/L. Afecta el criterio de salinidad > 4,0. Hay que confirmarlo con quien tomó las mediciones.
3. **Criterios sin norma.** Conductividad 5.000 µS/cm, salinidad 4,0, pH 6,0 y pH 8,5 son del proyecto. Conviene que los valide un profesional de calidad del agua.
4. **Fuente original.** `Mapa_PH_Guajira.csv` no está en el repositorio. No se pudo comprobar que la copia incluida corresponda a él.

## Validación

| Prueba | Antes | Después |
|--------|-------|---------|
| `tests/e2e.py` | 983 correctas | 988 correctas, con comprobaciones nuevas del CSV y el PDF |
| `tests/test_datos.py` | No existía | 32 correctas |
| `npm run build` | Correcto | Correcto |
| Esquema, funciones y migraciones 002, 003 y 004 en PostgreSQL 16 | — | Sin errores. Tras la 004, los 1.735 estados y los 1.311 códigos de alerta coinciden con la regla de Python |

Se agregó `.github/workflows/pruebas.yml`, que ejecuta estas pruebas. El archivo no se ha ejecutado en GitHub.

No se probó: la base real de Supabase, los sitios publicados en Render y Netlify, ni las imágenes satelitales (la red del entorno las bloquea; en las pruebas se simulan).

## Al publicar

1. Ejecutar `api/migraciones/004_umbral_conductividad.sql` en Supabase.
2. Publicar la API y después el frontend. La interfaz calcula el estado con la regla nueva aunque la base no se haya actualizado.
3. Repetir las capturas `00-inicio.jpg` y `01-fisicoquimica.jpg`: muestran cifras de la regla anterior y no se pudieron rehacer sin las imágenes satelitales.

**Límite de intentos de inicio de sesión.** Uvicorn acepta la IP que declare la cabecera `X-Forwarded-For` (`--forwarded-allow-ips "*"`). Quien la falsifique evita el límite de 5 intentos por IP, pero no el de 20 en total. Como ese límite es compartido, también puede bloquear el acceso del administrador durante 15 minutos.

## Referencias a herramientas de IA

Había una: la exclusión de `.claude/` en `.gitignore`. Se eliminó. No había dependencias ni llamadas a proveedores de IA.
