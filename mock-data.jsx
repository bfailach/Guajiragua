// Datos reales — Modelo Hidrogeológico de La Guajira
// Fuente: Mapa_PH_Guajira.csv (SGC / Corpoguajira)
// Procesado: coordenadas Magna-Sirgas EPSG:3116 → WGS84, municipio según etl/verificar_municipios.py

const MUNICIPIOS = [
  { id: 'URI', name: 'Uribia',             zona: 'Alta',  lat: 11.71, lon: -72.27 },
  { id: 'MAN', name: 'Manaure',            zona: 'Alta',  lat: 11.78, lon: -72.45 },
  { id: 'MAI', name: 'Maicao',             zona: 'Alta',  lat: 11.39, lon: -72.24 },
  { id: 'RIO', name: 'Riohacha',           zona: 'Media', lat: 11.54, lon: -72.91 },
  { id: 'ALB', name: 'Albania',            zona: 'Media', lat: 11.16, lon: -72.59 },
  { id: 'DIB', name: 'Dibulla',            zona: 'Media', lat: 11.27, lon: -73.30 },
  { id: 'HAT', name: 'Hatonuevo',          zona: 'Media', lat: 11.07, lon: -72.76 },
  { id: 'BAR', name: 'Barrancas',          zona: 'Media', lat: 10.96, lon: -72.79 },
  { id: 'SJC', name: 'San Juan del Cesar', zona: 'Baja',  lat: 10.77, lon: -73.00 },
  { id: 'FON', name: 'Fonseca',            zona: 'Baja',  lat: 10.89, lon: -72.85 },
  { id: 'DIS', name: 'Distracción',        zona: 'Baja',  lat: 10.90, lon: -72.90 },
  { id: 'MOL', name: 'El Molino',          zona: 'Baja',  lat: 10.65, lon: -72.92 },
  { id: 'JAG', name: 'La Jagua del Pilar', zona: 'Baja',  lat: 10.51, lon: -73.07 },
  { id: 'URM', name: 'Urumita',            zona: 'Baja',  lat: 10.56, lon: -73.01 },
  { id: 'VIL', name: 'Villanueva',         zona: 'Baja',  lat: 10.60, lon: -72.98 },
];

const TIPOS   = ['Pozo', 'Aljibe', 'Manantial'];
const METODOS = ['Sonda multiparámetro', 'Conductivímetro', 'pHmetro portátil', 'Refractómetro'];
const USOS    = ['Doméstico', 'Agropecuario', 'Industrial', 'Ecosistémico'];

// ── Clasificación de calidad ─────────────────────────────────────────────────
// Misma regla que api/calidad.py (referencia del sistema). Si se cambia un
// umbral, debe cambiarse en ambos lugares. Un valor ausente no activa criterios.
// 1.000 µS/cm es el máximo para agua de consumo de la Resolución 2115 de 2007.
const UMBRALES = {
  critico:    { condMax: 5000, salMax: 4.0, phMin: 6.0, phMax: 9.0 },
  precaucion: { condMax: 1000,              phMin: 6.5, phMax: 8.5 },
};

function clasificarEstado({ ph, cond, sal }) {
  const has = v => v != null && !isNaN(v);
  const c = UMBRALES.critico, w = UMBRALES.precaucion;
  if ((has(cond) && cond > c.condMax) || (has(sal) && sal > c.salMax) ||
      (has(ph) && (ph < c.phMin || ph > c.phMax))) return 'Crítico';
  if ((has(cond) && cond > w.condMax) ||
      (has(ph) && (ph < w.phMin || ph > w.phMax))) return 'Precaución';
  return 'Apta';
}

// Criterios de la regla que cumple una medición, para explicar su estado
function motivosEstado({ ph, cond, sal }) {
  const has = v => v != null && !isNaN(v);
  const c = UMBRALES.critico, w = UMBRALES.precaucion, m = [];
  if (has(cond) && cond > c.condMax) m.push({ sev:'Crítico', txt:`Conductividad ${fmtMiles(cond)} µS/cm > ${fmtMiles(c.condMax)}` });
  else if (has(cond) && cond > w.condMax) m.push({ sev:'Precaución', txt:`Conductividad ${fmtMiles(cond)} µS/cm > ${fmtMiles(w.condMax)}` });
  if (has(sal) && sal > c.salMax) m.push({ sev:'Crítico', txt:`Salinidad ${fmtNum(sal, 3)} mS/cm > ${fmtNum(c.salMax, 1)}` });
  if (has(ph) && (ph < c.phMin || ph > c.phMax)) m.push({ sev:'Crítico', txt:`pH ${fmtNum(ph)} fuera del rango ${fmtNum(c.phMin, 1)}–${fmtNum(c.phMax, 1)}` });
  else if (has(ph) && (ph < w.phMin || ph > w.phMax)) m.push({ sev:'Precaución', txt:`pH ${fmtNum(ph)} fuera del rango ${fmtNum(w.phMin, 1)}–${fmtNum(w.phMax, 1)}` });
  return m;
}

// Aviso que acompaña las cifras en las páginas y en los reportes
const AVISO_DATOS = {
  titulo: 'Son datos recopilados, no un concepto técnico',
  texto: 'Guajiragua reúne mediciones y las clasifica con reglas fijas. No certifica que el agua se pueda beber. Un especialista en calidad del agua debe revisar la unidad de la salinidad y los límites de la clasificación.',
};

// ── Formato de valores (colombiano: miles con punto, decimales con coma) ────
// fmtNum(v)    → hasta 3 decimales          fmtNum(v, 2) → exactamente 2 decimales
// fmtMiles(v)  → entero con separador de miles
// Un valor ausente se muestra como "—".
function fmtNum(v, decimals) {
  if (v == null || v === '' || isNaN(v)) return '—';
  const n = Number(v);
  return decimals == null
    ? n.toLocaleString('es-CO', { maximumFractionDigits: 3 })
    : n.toLocaleString('es-CO', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function fmtMiles(v) {
  if (v == null || v === '' || isNaN(v)) return '—';
  return Number(v).toLocaleString('es-CO', { maximumFractionDigits: 0 });
}

// ── Helpers de agregación ────────────────────────────────────────────────────
// Promedio de los valores presentes; los ausentes (null) no cuentan.
// Sin ningún valor devuelve null (se muestra "—"), nunca 0: un pH de 0 no existe.
function avg(arr, key) {
  const vals = arr.filter(p => p[key] != null && p[key] > 0);
  return vals.length ? vals.reduce((a, b) => a + b[key], 0) / vals.length : null;
}
// Redondeo que conserva el null de un promedio sin datos
function red(v, d) { return v == null ? null : +v.toFixed(d); }

function distByEstado(pts) {
  return {
    apta:       pts.filter(p => p.estado === 'Apta').length,
    precaucion: pts.filter(p => p.estado === 'Precaución').length,
    critico:    pts.filter(p => p.estado === 'Crítico').length,
  };
}

// Mediana de los valores presentes. En estos datos unas pocas fuentes muy saladas
// suben mucho el promedio; la mediana describe mejor la fuente típica.
function mediana(arr, key) {
  const v = arr.map(p => p[key]).filter(x => x != null && x > 0).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// Resumen de un conjunto cualquiera de mediciones. Lo usan la pantalla (todas) y
// los reportes (solo las que se exportan), para que las cifras correspondan.
function resumirPuntos(pts) {
  const d = distByEstado(pts), n = Math.max(pts.length, 1);
  return {
    total:          pts.length,
    puntosActivos:  pts.filter(p => p.activo).length,
    puntosCriticos: d.critico,
    precaucion:     d.precaucion,
    aptos:          d.apta,
    pctAptos:       +(100 * d.apta / n).toFixed(1),
    pctCriticos:    +(100 * d.critico / n).toFixed(1),
    coberturaPct:   +(100 * pts.filter(p => p.activo).length / n).toFixed(1),
    phPromedio:     red(avg(pts, 'ph'), 2),
    condMediana:    red(mediana(pts, 'cond'), 0),
    salMediana:     red(mediana(pts, 'sal'), 2),
  };
}

function agruparPorMunicipio(points) {
  return MUNICIPIOS.map(m => {
    const pts  = points.filter(p => p.muni === m.id);
    const seca = pts.filter(p => p.temporada === 'Seca');
    const hum  = pts.filter(p => p.temporada === 'Húmeda');
    return {
      ...m,
      capt:    pts.length,
      n:       pts.length,
      activos: pts.filter(p => p.activo).length,
      ph:      red(avg(pts,  'ph'), 2),
      phSeca:  red(avg(seca, 'ph'), 2),
      phHum:   red(avg(hum,  'ph'), 2),
      cond:    red(avg(pts, 'cond'), 0),
      sal:     red(avg(pts, 'sal'), 2),
      temp:    red(avg(pts, 'temp'), 1),
      std:     red(avg(pts, 'std'), 0),
      nSeca:   seca.length,
      nHum:    hum.length,
      criticos:   pts.filter(p => p.estado === 'Crítico').length,
      precaucion: pts.filter(p => p.estado === 'Precaución').length,
      apta:       pts.filter(p => p.estado === 'Apta').length,
    };
  });
}

// ── buildGJ(points) — construye window.GJ desde cualquier array de puntos ────
// Llamado al inicio con datos estáticos y re-llamado si el API trae datos live.
function buildGJ(points) {
  // El estado se calcula siempre aquí, con la regla vigente. Así la copia incluida,
  // la base y la pantalla no pueden quedar con reglas distintas.
  const ALL_POINTS = (points || []).map(p => {
    const estado = clasificarEstado(p);
    return estado === p.estado ? p : { ...p, estado };
  });

const KPIS     = resumirPuntos(ALL_POINTS);
const MUNI_AGG = agruparPorMunicipio(ALL_POINTS);

// ── Series temporales ────────────────────────────────────────────────────────
// Solo los meses medidos: febrero (época seca) y octubre (época de lluvias). Los
// demás quedan vacíos: no hay datos con los que estimarlos.
const MONTHS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const SECA_IDX = [1];
const HUM_IDX  = [9];

function buildSeries(pts, key) {
  const secaVal = red(avg(pts.filter(p => p.temporada === 'Seca'),   key), 2);
  const humVal  = red(avg(pts.filter(p => p.temporada === 'Húmeda'), key), 2);
  return MONTHS.map((_, i) => SECA_IDX.includes(i) ? secaVal : HUM_IDX.includes(i) ? humVal : null);
}

const SERIES_PH_SECA   = buildSeries(ALL_POINTS, 'ph'  ).map((v,i) => SECA_IDX.includes(i) ? v : null);
const SERIES_PH_HUM    = buildSeries(ALL_POINTS, 'ph'  ).map((v,i) => HUM_IDX .includes(i) ? v : null);
const SERIES_SAL_SECA  = buildSeries(ALL_POINTS, 'sal' ).map((v,i) => SECA_IDX.includes(i) ? v : null);
const SERIES_SAL_HUM   = buildSeries(ALL_POINTS, 'sal' ).map((v,i) => HUM_IDX .includes(i) ? v : null);
const SERIES_COND_SECA = buildSeries(ALL_POINTS, 'cond').map((v,i) => SECA_IDX.includes(i) ? v : null);
const SERIES_COND_HUM  = buildSeries(ALL_POINTS, 'cond').map((v,i) => HUM_IDX .includes(i) ? v : null);
const SERIES_TEMP_SECA = buildSeries(ALL_POINTS, 'temp').map((v,i) => SECA_IDX.includes(i) ? v : null);
const SERIES_TEMP_HUM  = buildSeries(ALL_POINTS, 'temp').map((v,i) => HUM_IDX .includes(i) ? v : null);

// ── Alertas — una por fuente que incumple la regla de calidad ────────────────
// Se toma la medición más reciente de cada fuente (lugar de captación) y se
// aplica la misma regla que clasificarEstado: estado Crítico → alerta crítica,
// Precaución → advertencia. El código indica el criterio principal incumplido.
const MESES_CORTOS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function fechaCorta(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MESES_CORTOS[m - 1]} ${y}`;
}

function criterioPrincipal(p) {
  const c = UMBRALES.critico, w = UMBRALES.precaucion;
  const has = v => v != null && !isNaN(v);
  const cond = v => `${Number(v).toLocaleString('es-CO')} µS/cm`;
  if (has(p.cond) && p.cond > c.condMax) return { code: 'COND > 5.000', value: cond(p.cond), body: `Conductividad muy alta (agua muy salada) · ${p.tipo.toLowerCase()}` };
  if (has(p.sal) && p.sal > c.salMax)    return { code: 'SAL > 4,0',    value: `${fmtNum(p.sal)} mS/cm`, body: `Salinidad muy alta · ${p.tipo.toLowerCase()}` };
  if (has(p.ph) && p.ph < c.phMin)       return { code: 'pH < 6,0',     value: `pH ${fmtNum(p.ph)}`,     body: `Agua muy ácida · ${p.tipo.toLowerCase()}` };
  if (has(p.ph) && p.ph > c.phMax)       return { code: 'pH > 9,0',     value: `pH ${fmtNum(p.ph)}`,     body: `Agua muy alcalina · ${p.tipo.toLowerCase()}` };
  if (has(p.cond) && p.cond > w.condMax) return { code: 'COND > 1.000', value: cond(p.cond), body: `Conductividad elevada · ${p.tipo.toLowerCase()}` };
  if (has(p.ph) && p.ph < w.phMin)       return { code: 'pH < 6,5',     value: `pH ${fmtNum(p.ph)}`,     body: `Acidez fuera de lo normal · ${p.tipo.toLowerCase()}` };
  if (has(p.ph) && p.ph > w.phMax)       return { code: 'pH > 8,5',     value: `pH ${fmtNum(p.ph)}`,     body: `Alcalinidad fuera de lo normal · ${p.tipo.toLowerCase()}` };
  return null;
}

const ULTIMA_POR_FUENTE = (() => {
  const m = new Map();
  ALL_POINTS.forEach(p => {
    const k = p.lat + '|' + p.lon + '|' + p.tipo;
    const prev = m.get(k);
    if (!prev || p.fecha > prev.fecha) m.set(k, p);
  });
  return Array.from(m.values());
})();

const ALERTS = ULTIMA_POR_FUENTE
  .filter(p => p.estado === 'Crítico' || p.estado === 'Precaución')
  .map(p => {
    const c = criterioPrincipal(p) || { code: '—', value: '—', body: `Calidad fuera de rango · ${p.tipo.toLowerCase()}` };
    return {
      id:     'AL-' + p.id.replace(/^GJ-/, ''),
      sev:    p.estado === 'Crítico' ? 'crit' : 'warn',
      code:   c.code,
      body:   c.body,
      value:  c.value,
      muni:   p.muniName,
      muniId: p.muni,
      point:  p.id,
      fecha:  p.fecha,
      time:   fechaCorta(p.fecha),
      cond:   p.cond,
    };
  })
  .sort((a, b) => (a.sev === b.sev ? 0 : a.sev === 'crit' ? -1 : 1) || (b.cond || 0) - (a.cond || 0) || a.point.localeCompare(b.point));

// Fuentes de los datos. Solo se nombran las entidades que produjeron las
// mediciones, para no sugerir que otras respaldan la aplicación.
const ACTORS = [
  { code:'SGC', name:'Servicio Geológico Colombiano', role:'Mediciones hidrogeológicas' },
  { code:'CGJ', name:'Corpoguajira',                  role:'Autoridad ambiental' },
];

  window.GJ = {
    MUNICIPIOS, ALL_POINTS, KPIS, MUNI_AGG, MONTHS,
    SERIES_PH_SECA,   SERIES_PH_HUM,
    SERIES_SAL_SECA,  SERIES_SAL_HUM,
    SERIES_COND_SECA, SERIES_COND_HUM,
    SERIES_TEMP_SECA, SERIES_TEMP_HUM,
    ALERTS, ACTORS, distByEstado, TIPOS, USOS, METODOS,
    buildSeries, resumirPuntos, agruparPorMunicipio,
    SECA_IDX, HUM_IDX,
    AVISO_DATOS, UMBRALES, clasificarEstado, motivosEstado, fmtNum, fmtMiles,
    ULTIMA_POR_FUENTE, fechaCorta,
  };
}

// Exponer buildGJ para que main.jsx pueda reconstruir GJ con datos del API
window.buildGJ = buildGJ;

// Build inicial con datos estáticos (real-data.js o vacío si el API aún no llegó)
buildGJ(window.GJ_REAL_POINTS || []);
