// Página de inicio — información para los habitantes de La Guajira
// Se abre al entrar y desde el nombre GUAJIRAGUA de la barra superior.
//
// Explica en lenguaje sencillo el estado del agua por municipio y de las
// fuentes cercanas, y qué hacer según el estado. Usa la misma regla de
// clasificación que el resto del sistema (GJ.clasificarEstado / api/calidad.py).

const INI_COLOR = { 'Apta': '#2E7D4F', 'Precaución': '#D9822B', 'Crítico': '#C0392B' };
const INI_TXT   = { 'Apta': '#1F6B40', 'Precaución': '#A85A12', 'Crítico': '#A8281C' };
const INI_SIMPLE = {
  'Apta':       'Sin problemas detectados',
  'Precaución': 'Usar con cuidado',
  'Crítico':    'No apta para beber',
};
const INI_DESC = {
  'Apta':       'La sal y la acidez están dentro de lo aceptable. No se han medido bacterias, nitratos ni metales.',
  'Precaución': 'El agua tiene más sal de la que permite la norma para beber, o su acidez está fuera de lo normal.',
  'Crítico':    'El agua tiene demasiada sal o acidez para tomarla.',
};
const INI_USOS = {
  'Apta':       [['Beber', 'Solo después de hervirla'], ['Cocinar', 'Sí'], ['Teteros de bebé', 'Mejor agua tratada'], ['Bañarse y lavar', 'Sí']],
  'Precaución': [['Beber', 'Mejor otra fuente sin problemas'], ['Cocinar', 'Mejor otra fuente sin problemas'], ['Teteros de bebé', 'No'], ['Bañarse y lavar', 'Sí']],
  'Crítico':    [['Beber', 'No'], ['Cocinar', 'No'], ['Teteros de bebé', 'No'], ['Bañarse y lavar', 'Sí']],
};
const MESES_ES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

// ── Datos ────────────────────────────────────────────────────────────────────
// Una fuente = un lugar de captación; se toma su medición más reciente.
let _iniCache = { src: null, list: [] };
function fuentesActuales() {
  if (_iniCache.src === GJ.ALL_POINTS) return _iniCache.list;
  const porLugar = new Map();
  GJ.ALL_POINTS.forEach(p => {
    const k = p.lat + '|' + p.lon + '|' + p.tipo;
    const prev = porLugar.get(k);
    if (!prev || p.fecha > prev.fecha) porLugar.set(k, p);
  });
  _iniCache = { src: GJ.ALL_POINTS, list: Array.from(porLugar.values()) };
  return _iniCache.list;
}

const iniMesAnio = iso => { if (!iso) return ''; const [y, m] = iso.split('-').map(Number); return `${MESES_ES[m - 1]} de ${y}`; };
const iniFecha   = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return `${d} de ${MESES_ES[m - 1]} de ${y}`; };
const iniUltima  = list => list.reduce((max, p) => (p.fecha > max ? p.fecha : max), '');

function iniKm(a, b) {
  const R = 6371, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function iniFmtKm(km) {
  if (km < 0.1) return 'menos de 100 m';
  if (km < 10) return GJ.fmtNum(km, 1) + ' km';
  return Math.round(km).toLocaleString('es-CO') + ' km';
}

// Explicación en lenguaje sencillo, con los mismos umbrales que la regla
function iniMotivo(p) {
  const c = GJ.UMBRALES.critico, w = GJ.UMBRALES.precaucion, m = [];
  const has = v => v != null && !isNaN(v);
  if ((has(p.cond) && p.cond > c.condMax) || (has(p.sal) && p.sal > c.salMax)) m.push('tiene demasiada sal para beberla');
  else if (has(p.cond) && p.cond > w.condMax) m.push('tiene más sal de la que permite la norma para beberla todos los días');
  if (has(p.ph) && p.ph < c.phMin) m.push('es demasiado ácida');
  else if (has(p.ph) && p.ph < w.phMin) m.push('es algo ácida');
  else if (has(p.ph) && p.ph > c.phMax) m.push('es demasiado alcalina');
  else if (has(p.ph) && p.ph > w.phMax) m.push('es algo alcalina');
  return m.length ? 'El agua ' + m.join(' y ') + '.' : 'La sal y la acidez están dentro de lo aceptable. No se han medido bacterias, nitratos ni metales.';
}

// Porcentajes enteros que suman 100 (mayor residuo)
function iniPct(counts, total) {
  const crudos = counts.map(c => 100 * c / Math.max(total, 1));
  const pct = crudos.map(Math.floor);
  let resto = total ? 100 - pct.reduce((a, b) => a + b, 0) : 0;
  crudos.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => { if (resto > 0) { pct[i]++; resto--; } });
  return pct;
}

// ── Componentes ──────────────────────────────────────────────────────────────
const MonoLabel = ({ children, style }) => (
  <span className="mono" style={{ fontSize: 10, color: 'var(--text-3)', letterSpacing: '0.12em', textTransform: 'uppercase', ...style }}>{children}</span>
);

function EstadoTag({ estado }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: 10, height: 10, borderRadius: 2, background: INI_COLOR[estado], flexShrink: 0 }} />
      <span style={{ fontSize: 14, fontWeight: 500, color: INI_TXT[estado] }}>{INI_SIMPLE[estado]}</span>
    </span>
  );
}

function DetalleFuente({ p, km, onClose }) {
  const phNormal = p.ph >= GJ.UMBRALES.precaucion.phMin && p.ph <= GJ.UMBRALES.precaucion.phMax;
  return (
    <Modal title={`${p.tipo} · ${p.muniName}`} crumb={`FUENTE ${p.id}${km != null ? ' · A ' + iniFmtKm(km).toUpperCase() : ''}`} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ padding: '14px 16px', border: `1px solid ${INI_COLOR[p.estado]}`, borderLeftWidth: 4, borderRadius: 3, background: 'var(--surface-2)' }}>
          <div style={{ fontSize: 18, fontWeight: 600, color: INI_TXT[p.estado], marginBottom: 6 }}>{INI_SIMPLE[p.estado]}</div>
          <div style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--text)' }}>{iniMotivo(p)}</div>
        </div>

        <div>
          <MonoLabel>Qué hacer con esta agua</MonoLabel>
          <div style={{ marginTop: 8 }}>
            {INI_USOS[p.estado].map(([uso, resp]) => (
              <div key={uso} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '9px 0', borderBottom: '1px solid var(--border)', fontSize: 14 }}>
                <span style={{ color: 'var(--text-2)' }}>{uso}</span>
                <b style={{ fontWeight: 500, textAlign: 'right', color: resp === 'No' ? '#A8281C' : 'var(--text)' }}>{resp}</b>
              </div>
            ))}
          </div>
          {p.estado !== 'Apta' && (
            <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text-2)', lineHeight: 1.5 }}>Hervir el agua no le quita la sal: al hervir, queda todavía más salada.</p>
          )}
        </div>

        <div>
          <MonoLabel>Valores medidos</MonoLabel>
          <div className="mono tabular" style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 16px', marginTop: 8, fontSize: 12 }}>
            <span style={{ color: 'var(--text-3)' }}>CONDUCTIVIDAD (SAL)</span><span>{GJ.fmtMiles(p.cond)} µS/cm</span>
            <span style={{ color: 'var(--text-3)' }}>ACIDEZ (pH)</span><span>{GJ.fmtNum(p.ph)}{phNormal ? ' · normal' : ''}</span>
            <span style={{ color: 'var(--text-3)' }}>SALINIDAD</span><span>{p.sal != null ? GJ.fmtNum(p.sal) + ' mS/cm' : '—'}</span>
            <span style={{ color: 'var(--text-3)' }}>TEMPERATURA</span><span>{p.temp != null ? GJ.fmtNum(p.temp) + ' °C' : '—'}</span>
          </div>
          <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--text-3)' }}>
            Medido el {iniFecha(p.fecha)}, en época {p.temporada === 'Seca' ? 'seca' : 'de lluvias'}. El agua puede cambiar con las lluvias.
            {!p.activo && ' Esta fuente figura como fuera de uso en el último registro.'}
          </p>
        </div>
      </div>
    </Modal>
  );
}

// ── Resumen por municipio (medición más reciente de cada fuente) ─────────────
// Las etiquetas del mapa van en dos columnas, a la izquierda y a la derecha del
// departamento, unidas a su municipio por una línea; Uribia va encima de su punto.
// Así ninguna etiqueta tapa a otra.
const INI_LADO = {
  RIO: 'izq', DIB: 'izq', HAT: 'izq', DIS: 'izq', SJC: 'izq', URM: 'izq', JAG: 'izq',
  URI: 'arriba', MAN: 'der', MAI: 'der', ALB: 'der', BAR: 'der', FON: 'der', MOL: 'der', VIL: 'der',
};
const INI_LIMITES = [[10.38, -73.68], [12.46, -71.10]];
const INI_ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
// Color del municipio según la parte de sus fuentes sin problemas
const iniNivel = pct => pct >= 70 ? 'Apta' : pct >= 45 ? 'Precaución' : 'Crítico';

function resumenMunicipios() {
  const por = {};
  fuentesActuales().forEach(p => {
    const r = por[p.muni] || (por[p.muni] = { id: p.muni, name: p.muniName, n: 0, a: 0, w: 0, c: 0, lat: 0, lon: 0, ultima: '' });
    r.n++; r.lat += p.lat; r.lon += p.lon;
    if (p.estado === 'Apta') r.a++; else if (p.estado === 'Precaución') r.w++; else r.c++;
    if (p.fecha > r.ultima) r.ultima = p.fecha;
  });
  return Object.values(por)
    .map(r => ({ ...r, lat: r.lat / r.n, lon: r.lon / r.n, pct: Math.round(100 * r.a / r.n) }))
    .sort((x, y) => y.n - x.n);
}

// Bordes compartidos entre municipios (sin la costa, que en el contorno
// simplificado no coincide con la imagen satelital)
function bordesInternos(features) {
  const cuenta = new Map();
  const clave = (a, b) => { const k1 = a.join(','), k2 = b.join(','); return k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1; };
  const anillos = [];
  features.forEach(f => {
    const g = f.geometry || {};
    const polis = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    polis.forEach(pl => pl.forEach(r => anillos.push(r)));
  });
  anillos.forEach(r => { for (let i = 1; i < r.length; i++) { const k = clave(r[i - 1], r[i]); cuenta.set(k, (cuenta.get(k) || 0) + 1); } });
  const tramos = [];
  anillos.forEach(r => { for (let i = 1; i < r.length; i++) { if (cuenta.get(clave(r[i - 1], r[i])) > 1) tramos.push([[r[i - 1][1], r[i - 1][0]], [r[i][1], r[i][0]]]); } });
  return { anillos, tramos };
}

function ubicarEtiquetas(munis, pos, anchos) {
  const { w, h, pts } = pos;
  const movil = w <= 780;
  const alto = movil ? 26 : 34, sep = movil ? 5 : 10, margen = movil ? 12 : 36;
  const nombre = n => movil && n === 'San Juan del Cesar' ? 'San Juan' : n;
  // El ancho medido en pantalla; el cálculo por letras solo sirve para el primer dibujo
  const ancho = m => anchos[m.id] || Math.round((movil ? 40 : 66) + nombre(m.name).length * (movil ? 6.1 : 7.6));
  const panelIzq = movil ? w - 8 : (pos.panelIzq || w - 56 - 340) - 20;
  const base = munis.map(m => {
    const [x, y] = pts[m.id] || [0, 0];
    return { ...m, x, y, corto: nombre(m.name), lado: INI_LADO[m.id] || 'der', ancho: ancho(m) };
  });
  const fuera = [];
  // Una columna: x del borde que mira al mapa y posiciones verticales sin choques
  const columna = (grupo, lado, minY, maxY) => {
    if (!grupo.length) return;
    const xs = grupo.map(e => e.x), anchoMax = Math.max(...grupo.map(e => e.ancho));
    let colX = lado === 'izq' ? Math.min(...xs) - margen : Math.max(...xs) + margen;
    if (lado === 'izq') colX = Math.max(colX, anchoMax + 8);
    else colX = Math.min(colX, panelIzq - anchoMax);
    const orden = grupo.slice().sort((a, b) => a.y - b.y);
    // Si la columna no cabe con la separación normal, las etiquetas se acercan
    const paso = Math.max(alto + 2, Math.min(alto + sep, (maxY - minY) / Math.max(1, grupo.length - 1)));
    orden.forEach((e, i) => { e.ly = Math.max(e.y, minY, i ? orden[i - 1].ly + paso : -Infinity); });
    for (let i = orden.length - 1; i >= 0; i--) {
      const tope = i === orden.length - 1 ? maxY : orden[i + 1].ly - paso;
      if (orden[i].ly > tope) orden[i].ly = tope;
    }
    orden.forEach(e => { e.lx = colX; fuera.push(e); });
  };
  const abajo = h - (movil ? 92 : Math.max(90, h * 0.12));
  // La columna izquierda termina encima de la leyenda
  const abajoIzq = pos.leyendaArriba ? Math.min(abajo, pos.leyendaArriba - alto / 2 - 8) : abajo;
  const debajoTexto = (pos.textoAbajo || 0) + alto / 2 + 14;
  // Uribia primero; la columna derecha empieza debajo de su etiqueta
  let minDer = movil ? debajoTexto : 90;
  base.filter(e => e.lado === 'arriba').forEach(e => {
    e.lx = Math.max(e.ancho / 2 + 8, Math.min(panelIzq - e.ancho / 2, e.x));
    e.ly = Math.max(movil ? debajoTexto : 90, e.y - (movil ? 34 : 54));
    // Si quedaría junto al título, se corre a su derecha o, si no cabe, debajo
    if (e.ly < debajoTexto && e.lx - e.ancho / 2 < (pos.textoDerecha || 0) + 12) {
      const x = (pos.textoDerecha || 0) + 12 + e.ancho / 2;
      if (x + e.ancho / 2 <= panelIzq) e.lx = x; else e.ly = debajoTexto;
    }
    minDer = Math.max(minDer, e.ly + alto + sep);
    fuera.push(e);
  });
  columna(base.filter(e => e.lado === 'izq'), 'izq', debajoTexto, abajoIzq);
  columna(base.filter(e => e.lado === 'der'), 'der', minDer, abajo);
  return fuera;
}

function HeroMapa({ munis, sel, onSel, total, ultima }) {
  const cajaRef = useRef(null);
  const mapaRef = useRef(null);
  const textoRef = useRef(null);
  const [pos, setPos] = useState(null);
  const [anchos, setAnchos] = useState({});

  // Mide las etiquetas ya dibujadas: su ancho depende de la letra que cargue el navegador
  const medir = () => {
    const nuevos = {};
    cajaRef.current.querySelectorAll('.hero-callout').forEach(b => { nuevos[b.dataset.muni] = Math.ceil(b.getBoundingClientRect().width); });
    setAnchos(v => Object.keys(nuevos).every(k => v[k] === nuevos[k]) ? v : nuevos);
  };
  React.useLayoutEffect(() => { if (pos) medir(); }, [pos]);
  useEffect(() => {
    if (!document.fonts) return;
    const alCargar = () => { if (cajaRef.current) medir(); };
    document.fonts.addEventListener('loadingdone', alCargar);
    return () => document.fonts.removeEventListener('loadingdone', alCargar);
  }, []);

  useEffect(() => {
    const caja = cajaRef.current;
    let map = null, vivo = true, nubes = null, lienzo = null;
    const esMovil = () => caja.clientWidth <= 780;
    // Sin Leaflet (sin conexión), las etiquetas se ubican con una proyección simple
    const lineal = (m, w, h) => ({ x: (m.lon + 74.3) / 3.8 * w, y: (12.95 - m.lat) / 2.8 * h });
    const proyectar = () => {
      if (!vivo) return;
      const w = caja.clientWidth, h = caja.clientHeight, pts = {};
      munis.forEach(m => { const p = map ? map.latLngToContainerPoint([m.lat, m.lon]) : lineal(m, w, h); pts[m.id] = [p.x, p.y]; });
      const t = textoRef.current;
      const panel = document.querySelector('.muni-panel');
      const leyenda = document.querySelector('.hero-leyenda');
      setPos({ w, h, pts, textoAbajo: t ? t.offsetTop + t.offsetHeight : 0, textoDerecha: t ? t.offsetLeft + t.offsetWidth : 0, panelIzq: panel ? panel.offsetLeft : 0, leyendaArriba: leyenda ? leyenda.offsetTop : 0 });
    };
    // El lienzo de las nubes cubre siempre la parte visible del mapa
    const ajustarNubes = () => {
      if (!nubes) return;
      L.DomUtil.setPosition(lienzo, map.containerPointToLayerPoint([0, 0]));
      nubes.ajustar();
    };
    const medidasNubes = () => {
      const [[sur, oeste], [norte, este]] = INI_LIMITES;
      const a = map.latLngToContainerPoint([norte, oeste]), b = map.latLngToContainerPoint([sur, este]);
      return { w: caja.clientWidth, h: caja.clientHeight, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, grado: (b.y - a.y) / (norte - sur) };
    };
    const encuadrar = () => {
      if (!map) return;
      const w = caja.clientWidth, h = caja.clientHeight;
      const margen = esMovil()
        ? { paddingTopLeft: [24, (textoRef.current ? textoRef.current.offsetTop + textoRef.current.offsetHeight : Math.round(h * 0.35)) + 56], paddingBottomRight: [24, 76] }
        : { paddingTopLeft: [Math.round(w * 0.20), Math.round(h * 0.16)], paddingBottomRight: [Math.round(w * 0.06) + 380, Math.round(h * 0.08)] };
      map.invalidateSize(false);
      map.fitBounds(INI_LIMITES, { ...margen, animate: false });
      ajustarNubes();
    };
    if (window.L) {
      map = L.map(mapaRef.current, {
        zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false,
        boxZoom: false, keyboard: false, touchZoom: false, zoomSnap: 0, inertia: false,
      });
      map.attributionControl.setPrefix(false);
      L.tileLayer(INI_ESRI, { attribution: 'Imágenes: Esri, Maxar, Earthstar Geographics · límites municipales DANE 2018', maxZoom: 18 }).addTo(map);
      encuadrar();
      // Entre la imagen (200) y los límites municipales (400)
      const capa = map.createPane('nubes');
      capa.style.zIndex = 300;
      capa.style.pointerEvents = 'none';
      lienzo = document.createElement('canvas');
      lienzo.className = 'hero-nubes';
      capa.appendChild(lienzo);
      nubes = crearNubes(lienzo, medidasNubes);
      if (nubes) ajustarNubes(); else lienzo.remove();
      map.on('zoomend moveend', proyectar);
      fetchFirst(GEOJSON_URLS).then(r => {
        if (!vivo || !r) return;
        const feats = (r.data.features || []).filter(isGuajira);
        if (!feats.length) return;
        const { anillos, tramos } = bordesInternos(feats);
        const mundo = [[-89, -179], [-89, 179], [89, 179], [89, -179]];
        L.polygon([mundo, ...anillos.map(a => a.map(([lo, la]) => [la, lo]))],
                  { stroke: false, fillColor: '#04090d', fillOpacity: 0.42, interactive: false }).addTo(map);
        L.polyline(tramos, { color: '#ffffff', weight: 0.8, opacity: 0.45, interactive: false }).addTo(map);
      });
    }
    proyectar();
    const ro = new ResizeObserver(() => { encuadrar(); proyectar(); });
    ro.observe(caja);
    return () => { vivo = false; ro.disconnect(); if (nubes) nubes.destruir(); if (map) map.remove(); };
  }, []);

  const etiquetas = pos ? ubicarEtiquetas(munis, pos, anchos) : [];

  return (
    <section className="ini-hero" ref={cajaRef} aria-label="Mapa de La Guajira con el estado del agua por municipio">
      <div className="hero-map" ref={mapaRef} aria-hidden="true" />
      <div className="hero-sombra" />
      <div className="hero-capa">
        <div className="hero-texto" ref={textoRef}>
          <div className="eyebrow">CALIDAD DEL AGUA SUBTERRÁNEA — LA GUAJIRA</div>
          <h1>Guajiragua</h1>
          <p>El estado del agua de los pozos, aljibes y manantiales de La Guajira, municipio por municipio.</p>
          <div className="hero-datos">
            <div><b>{total.toLocaleString('es-CO')}</b><span>fuentes medidas</span></div>
            <div><b>{munis.length}</b><span>municipios</span></div>
            <div><b>{ultima ? ultima.slice(5, 7) + '/' + ultima.slice(0, 4) : '—'}</b><span>última medición</span></div>
          </div>
        </div>
        {pos && (
          <svg className="hero-lineas" viewBox={`0 0 ${pos.w} ${pos.h}`} aria-hidden="true">
            {etiquetas.map(e => (
              <line key={e.id} x1={e.x} y1={e.y} x2={e.lx} y2={e.ly} stroke="rgba(255,255,255,0.6)" strokeWidth="1" />
            ))}
          </svg>
        )}
        {etiquetas.map(e => (
          <span key={'p' + e.id} className="hero-punto" style={{ left: e.x, top: e.y, background: INI_COLOR[iniNivel(e.pct)] }} />
        ))}
        {etiquetas.map(e => (
          <button key={e.id} data-muni={e.id} type="button" className={'hero-callout ' + e.lado + (sel === e.id ? ' sel' : '')}
                  style={{ left: e.lx, top: e.ly }} aria-pressed={sel === e.id} onClick={() => onSel(e.id)}
                  aria-label={`${e.name}: ${e.pct} % de ${e.n} fuentes sin problemas detectados`}>
            <span className="sw" style={{ background: INI_COLOR[iniNivel(e.pct)] }} />
            <b>{e.corto}</b>
            <span className="pct">{e.pct}%</span>
          </button>
        ))}
        <div className="hero-leyenda">
          <div className="etq">Fuentes sin problemas detectados</div>
          <div>
            <span><i style={{ background: INI_COLOR['Apta'] }} />70 % o más</span>
            <span><i style={{ background: INI_COLOR['Precaución'] }} />45–69 %</span>
            <span><i style={{ background: INI_COLOR['Crítico'] }} />menos de 45 %</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function PanelMunicipio({ m }) {
  const k = x => Math.max(1, Math.round(10 * x / Math.max(m.n, 1)));
  let frase;
  if (m.c / m.n >= 0.25) frase = `${k(m.c)} de cada 10 fuentes de ${m.name} no son aptas para beber.`;
  else if ((m.c + m.w) / m.n >= 0.35) frase = `En ${m.name}, ${k(m.c + m.w)} de cada 10 fuentes requieren cuidado o no son aptas para beber.`;
  else frase = `En ${m.name}, ${k(m.a)} de cada 10 fuentes no muestran problemas.`;
  const nivel = iniNivel(m.pct);
  return (
    <aside className="muni-panel" aria-live="polite">
      <div>
        <div className="etq">Municipio seleccionado</div>
        <h3>{m.name}</h3>
      </div>
      <div className="grande"><b style={{ color: INI_TXT[nivel] }}>{m.pct}%</b><span>sin problemas detectados</span></div>
      <p className="frase">{frase}</p>
      <dl>
        {[['Apta', m.a], ['Precaución', m.w], ['Crítico', m.c]].map(([e, v]) => (
          <div key={e}><dt><span className="cuadro" style={{ background: INI_COLOR[e] }} />{INI_SIMPLE[e]}</dt><dd>{v.toLocaleString('es-CO')}</dd></div>
        ))}
      </dl>
      <div style={{ fontSize: 13, color: 'var(--text-3)' }}>
        {m.n.toLocaleString('es-CO')} fuentes medidas · medición de {iniMesAnio(m.ultima)}. Cada fuente es distinta: una puede estar bien y la de al lado no.
      </div>
      <button type="button" className="btn-negro" style={{ justifyContent: 'space-between' }}
              onClick={() => { const el = document.getElementById('cerca'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
        Buscar fuentes cerca de mí <span aria-hidden="true">↓</span>
      </button>
    </aside>
  );
}

function FuentesCercanas() {
  const [pos, setPos] = useState(() => { try { return JSON.parse(sessionStorage.getItem('gj_pos') || 'null'); } catch (e) { return null; } });
  const [estado, setEstado] = useState('inicial');   // inicial | pidiendo | negada | no-disponible
  const [limite, setLimite] = useState(6);
  const [detalle, setDetalle] = useState(null);

  function ubicar() {
    if (!navigator.geolocation) { setEstado('no-disponible'); return; }
    setEstado('pidiendo');
    navigator.geolocation.getCurrentPosition(
      r => {
        const p = { lat: r.coords.latitude, lon: r.coords.longitude };
        try { sessionStorage.setItem('gj_pos', JSON.stringify(p)); } catch (e) {}
        setPos(p); setEstado('inicial'); setLimite(6);
      },
      () => setEstado('negada'),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }
    );
  }

  const cercanas = useMemo(() => {
    if (!pos) return [];
    return fuentesActuales().map(p => ({ p, km: iniKm(pos, p) })).sort((a, b) => a.km - b.km);
  }, [pos]);
  const aptaCercana = cercanas.find(x => x.p.estado === 'Apta');

  return (
    <section id="cerca" className="ini-cerca" aria-labelledby="h-cerca" style={{ scrollMarginTop: 24 }}>
      <img className="contorno" src="guajira-contorno.png" alt="" aria-hidden="true" />
      <div className="banda">
        <div className="texto">
          <div className="mono" style={{ fontSize: 12, letterSpacing: '0.14em', color: 'var(--text-3)' }}>02 — CERCA DE TI</div>
          <h2 id="h-cerca">¿Qué fuentes hay cerca de tu casa?</h2>
          <p>Usamos la ubicación de tu teléfono solo para buscar las fuentes más cercanas. No la guardamos ni la enviamos a ningún servidor.</p>
          {(estado === 'negada' || estado === 'no-disponible') && (
            <p role="alert" style={{ color: 'var(--prec-txt)' }}>No pudimos saber dónde estás. Puedes permitir la ubicación en tu teléfono o consultar tu municipio.</p>
          )}
        </div>
        <button type="button" className="btn-negro" onClick={ubicar} disabled={estado === 'pidiendo'}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8" /><path d="M12 1v3M12 20v3M1 12h3M20 12h3" /></svg>
          {estado === 'pidiendo' ? 'Buscando tu ubicación…' : pos ? 'Actualizar mi ubicación' : 'Usar mi ubicación'}
        </button>
      </div>

      {pos && (
        <div className="lista">
          <div className="mono" style={{ fontSize: 12, color: 'var(--text-3)', letterSpacing: '0.08em', padding: '14px 0 6px' }}>ORDENADAS POR DISTANCIA</div>
          {cercanas[0] && cercanas[0].km > 25 && (
            <p style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--prec-txt)' }}>
              Estás a {iniFmtKm(cercanas[0].km)} de la fuente medida más cercana. Es posible que tu zona no tenga mediciones.
            </p>
          )}
          {aptaCercana && (
            <p style={{ margin: '0 0 10px', fontSize: 14, padding: '10px 12px', background: 'var(--apta-bg)', color: 'var(--apta-txt)' }}>
              La fuente sin problemas más cercana está a <b style={{ fontWeight: 600 }}>{iniFmtKm(aptaCercana.km)}</b>.
            </p>
          )}
          <div>
            {cercanas.slice(0, limite).map(({ p, km }) => (
              <button key={p.id} type="button" className="cercana" onClick={() => setDetalle({ p, km })}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 15, fontWeight: 500 }}>{p.tipo} · a {iniFmtKm(km)} <span className="mono" style={{ fontSize: 12, color: 'var(--text-3)', fontWeight: 400 }}>{p.id}</span></span>
                  <EstadoTag estado={p.estado} />
                </span>
                <span className="mono ver" style={{ fontSize: 12, color: 'var(--text-3)' }}>VER ›</span>
              </button>
            ))}
          </div>
          {cercanas.length > limite && (
            <button type="button" className="btn-borde" style={{ marginTop: 12 }} onClick={() => setLimite(limite + 6)}>Mostrar más</button>
          )}
        </div>
      )}

      {detalle && <DetalleFuente p={detalle.p} km={detalle.km} onClose={() => setDetalle(null)} />}
    </section>
  );
}

// ── Página ───────────────────────────────────────────────────────────────────
function PageInicio() {
  const fuentes = fuentesActuales();
  const munis = useMemo(resumenMunicipios, [fuentes]);
  const [muni, setMuni] = useState(() => {
    try { const g = localStorage.getItem('gj_muni'); if (g && munis.some(m => m.id === g)) return g; } catch (e) {}
    return munis.some(m => m.id === 'URI') ? 'URI' : (munis[0] && munis[0].id);
  });
  function elegir(id) { setMuni(id); try { localStorage.setItem('gj_muni', id); } catch (e) {} }
  // Desde la tabla: elige el municipio y sube al mapa, donde está su resumen
  function verEnMapa(id) {
    elegir(id);
    const movil = window.innerWidth <= 780;
    const el = document.querySelector(movil ? '.muni-panel' : '#mapa-inicio');
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const sel = munis.find(m => m.id === muni) || munis[0];
  const ultima = iniUltima(fuentes);
  const USOS = ['Beber', 'Cocinar', 'Teteros de bebé', 'Bañarse y lavar'];
  const colorUso = r => r === 'No' ? 'var(--crit-txt)' : r.startsWith('Mejor') ? 'var(--prec-txt)' : 'var(--text)';

  return (
    <>
      <div className="ini-hero-envoltura" id="mapa-inicio">
        <HeroMapa munis={munis} sel={muni} onSel={elegir} total={fuentes.length} ultima={ultima} />
        {sel && <PanelMunicipio m={sel} />}
      </div>

      <div className="ini-main">
        <AvisoDatos> Mientras tanto, no bebas de una fuente marcada como no apta.</AvisoDatos>

        <section aria-labelledby="h-mun">
          <div className="ini-sec-head">
            <div>
              <div className="num">01 — MUNICIPIOS</div>
              <h2 id="h-mun">El agua, municipio por municipio</h2>
            </div>
            <div className="nota">Medición más reciente de cada fuente · {iniMesAnio(ultima)}</div>
          </div>
          <p className="nota-municipios" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-2)', margin: '0 0 16px', maxWidth: 760 }}>
            El municipio sale de las coordenadas de cada fuente y de los límites del DANE de 2023. A menos de 200 m de un
            límite municipal, una fuente puede figurar en el municipio vecino.
          </p>
          <div className="ini-municipios">
            <div className="tabla-caja">
              <table className="muni-tabla">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '30%' }}>Municipio</th>
                    <th scope="col" className="der" style={{ width: '14%' }}>Fuentes</th>
                    <th scope="col" style={{ width: '36%' }}>Distribución</th>
                    <th scope="col" className="der" style={{ width: '20%', whiteSpace: 'nowrap' }}>Sin problemas</th>
                  </tr>
                </thead>
                <tbody>
                  {munis.map(m => (
                    <tr key={m.id} data-sel={m.id === muni ? 'true' : 'false'}>
                      <th scope="row"><button type="button" aria-pressed={m.id === muni} onClick={() => verEnMapa(m.id)}>{m.name}</button></th>
                      <td className="der mono" style={{ color: 'var(--text-2)' }}>{m.n.toLocaleString('es-CO')}</td>
                      <td>
                        <div className="barra-estado" role="img" aria-label={`${m.a} sin problemas, ${m.w} usar con cuidado, ${m.c} no aptas`}>
                          <span style={{ width: 100 * m.a / m.n + '%', background: INI_COLOR['Apta'] }} />
                          <span style={{ width: 100 * m.w / m.n + '%', background: INI_COLOR['Precaución'] }} />
                          <span style={{ width: 100 * m.c / m.n + '%', background: INI_COLOR['Crítico'] }} />
                        </div>
                      </td>
                      <td className="der mono" style={{ fontWeight: 500, color: INI_TXT[iniNivel(m.pct)] }}>{m.pct} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <FuentesCercanas />

        <section id="que-hacer" aria-labelledby="h-qh">
          <div className="ini-sec-head">
            <div>
              <div className="num">03 — QUÉ HACER CON EL AGUA</div>
              <h2 id="h-qh">Según el estado de tu fuente</h2>
            </div>
          </div>
          <div className="usos-tabla-caja" style={{ overflowX: 'auto', borderTop: '2px solid #111111' }}>
            <table className="tabla-usos">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '19%', fontSize: 12, fontWeight: 500, color: 'var(--text-3)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Uso</th>
                  {['Apta', 'Precaución', 'Crítico'].map(e => (
                    <th key={e} scope="col" style={{ width: '27%' }}>
                      <span className="tit"><span className="cuadro" style={{ background: INI_COLOR[e] }} />{INI_SIMPLE[e]}</span>
                      <span className="desc">{INI_DESC[e]}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {USOS.map((uso, i) => (
                  <tr key={uso}>
                    <th scope="row" style={{ fontWeight: 500 }}>{uso}</th>
                    {['Apta', 'Precaución', 'Crítico'].map(e => {
                      const r = INI_USOS[e][i][1];
                      return <td key={e} style={{ color: colorUso(r), fontWeight: r === 'No' ? 600 : 400 }}>{r}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="usos-movil">
            {['Apta', 'Precaución', 'Crítico'].map(e => (
              <div key={e}>
                <h3><span className="cuadro" style={{ background: INI_COLOR[e] }} />{INI_SIMPLE[e]}</h3>
                <p>{INI_DESC[e]}</p>
                <dl>
                  {INI_USOS[e].map(([uso, r]) => (
                    <div key={uso}><dt style={{ color: 'var(--text-2)' }}>{uso}</dt><dd style={{ color: colorUso(r), fontWeight: r === 'No' ? 600 : 500 }}>{r}</dd></div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          <p style={{ margin: '14px 0 0', fontSize: 14, color: 'var(--text-2)' }}>Hervir el agua no le quita la sal: al hervir, queda todavía más salada.</p>
          <div className="ini-notas">
            <div>
              <MonoLabel>Para cualquier fuente</MonoLabel>
              <h3>Antes de beber, hierve el agua</h3>
              <p>Estas mediciones revisan la sal y la acidez, no los microbios. Déjala hervir con burbujas durante 1 minuto y guárdala en recipientes limpios y tapados.</p>
            </div>
            <div>
              <MonoLabel>Salud</MonoLabel>
              <h3>Si alguien se enferma</h3>
              <p>Si alguien tiene diarrea, vómito u otro malestar después de tomar agua, acude al centro de salud más cercano.</p>
            </div>
          </div>
        </section>

        <div className="ini-pie">
          <a href={GJ_RUTAS.fisico.hash} style={{ color: 'var(--text)' }}>Ver el detalle técnico en Información fisicoquímica</a>
        </div>
      </div>
    </>
  );
}

window.PageInicio = PageInicio;
