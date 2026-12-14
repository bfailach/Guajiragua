// Mapa de La Guajira con Leaflet + tiles reales + POLÍGONOS de los municipios.
// Cargamos un GeoJSON público de Colombia (TakaraDasein/caticoa3) y filtramos
// a los municipios del departamento de La Guajira (código DANE = 44xxx).

// Mapa: id interno → posible nombre en el GeoJSON (UPPERCASE)
const NAME_MAP = {
  URI: ['URIBIA'],
  MAN: ['MANAURE'],
  MAI: ['MAICAO'],
  RIO: ['RIOHACHA'],
  ALB: ['ALBANIA'],
  DIB: ['DIBULLA'],
  HAT: ['HATONUEVO'],
  BAR: ['BARRANCAS'],
  SJC: ['SAN JUAN DEL CESAR'],
  FON: ['FONSECA'],
  DIS: ['DISTRACCIÓN', 'DISTRACCION'],
};

function muniIdFromFeature(feat) {
  const p = feat.properties || {};
  const name = String(p.NOMBRE_MPI || p.NOMBRE || p.MPIO_CNMBR || p.name || p.NAME || '').toUpperCase().trim();
  const code = String(p.MPIO_CCNCT || p.MPIO || p.codigo || p.code || p.id || '').padStart(5, '0');
  for (const [id, names] of Object.entries(NAME_MAP)) {
    if (names.includes(name)) return id;
  }
  // Fallback: match by DANE code if name didn't match
  const CODE_MAP = {
    '44847':'URI', '44560':'MAN', '44430':'MAI', '44001':'RIO',
    '44035':'ALB', '44090':'DIB', '44378':'HAT', '44078':'BAR',
    '44650':'SJC', '44279':'FON', '44098':'DIS',
  };
  return CODE_MAP[code] || null;
}

function isGuajira(feat) {
  const p = feat.properties || {};
  const dpt = String(p.DPTO_CNMBR || p.dpt || p.departamento || p.DPTO || p.NOMBRE_DPT || '').toUpperCase().trim();
  const code = String(p.MPIO_CCNCT || p.MPIO || p.codigo || p.code || p.id || '');
  if (dpt.includes('GUAJIRA')) return true;
  if (code.startsWith('44')) return true;
  return false;
}

function colorForMuni(agg, filter) {
  if (!agg) return { fill: '#cccccc', op: 0.25 };
  if (filter === 'estado') {
    const t = agg.criticos / Math.max(agg.n, 1);
    if (t > 0.18) return { fill: '#b5403d', op: 0.70 };
    if (t > 0.10) return { fill: '#c97a2b', op: 0.65 };
    return { fill: '#2e8b57', op: 0.55 };
  }
  if (filter === 'sal') {
    const t = Math.min(1, agg.sal / 3.5);
    return { fill: '#c97a2b', op: 0.20 + t * 0.55 };
  }
  if (filter === 'cond') {
    const t = Math.min(1, agg.cond / 3500);
    return { fill: '#2c5fa6', op: 0.20 + t * 0.55 };
  }
  return { fill: '#888888', op: 0.4 };
}

function tooltipHTML(m, a) {
  return `
    <div class="tt-name">${m.name} · <span style="color:#6b6b6b">${a.zona} Guajira</span></div>
    <div class="tt-row"><span>Puntos</span><b>${a.n}</b></div>
    <div class="tt-row"><span>Activos</span><b>${a.activos}</b></div>
    <div class="tt-row"><span>pH promedio</span><b>${GJ.fmtNum(a.ph, 2)}</b></div>
    <div class="tt-row"><span>Conductividad</span><b>${GJ.fmtMiles(a.cond)} µS/cm</b></div>
    <div class="tt-row"><span>Salinidad</span><b>${GJ.fmtNum(a.sal, 2)} mS/cm</b></div>
    <div class="tt-row"><span>Críticos</span><b style="color:${a.criticos > 20 ? '#b5403d' : '#0f0f0f'}">${a.criticos}</b></div>
  `;
}

// Candidate GeoJSON sources (try in order)
// Los contornos de La Guajira van incluidos en la app (guajira-municipios.geojson,
// unos 9 KB, extraídos de TakaraDasein/JSON-Colombia). Antes se descargaba el
// archivo de todo el país (2,8 MB) de GitHub tras dos direcciones que ya no existen.
const GEOJSON_URLS = [
  'guajira-municipios.geojson',
  'https://raw.githubusercontent.com/TakaraDasein/JSON-Colombia/main/colombia-por-municipios.geojson',
];

// Los contornos se descargan una sola vez por visita y se reutilizan al volver
// a la sección.
let _contornos = null;
function fetchFirst(urls) {
  if (!_contornos) _contornos = descargarPrimero(urls).then(r => { if (!r) _contornos = null; return r; });
  return _contornos;
}

async function descargarPrimero(urls) {
  for (const url of urls) {
    try {
      const r = await fetch(url);
      if (!r.ok) continue;
      const j = await r.json();
      return { url, data: j };
    } catch (e) { /* try next */ }
  }
  return null;
}

function MapGuajira({ selected, onSelect, filter = 'estado', temporada }) {
  const wrapRef = useRef(null);
  const mapRef = useRef(null);
  const polyLayerRef = useRef({});
  const labelLayerRef = useRef({});
  const selectedFromRef = useRef(selected);
  const [status, setStatus] = useState('loading'); // loading | polygons | circles | error

  const aggByMuni = useMemo(() => {
    const m = {};
    GJ.MUNI_AGG.forEach(a => { m[a.id] = a; });
    return m;
  }, []);

  // Init map once
  useEffect(() => {
    if (mapRef.current) return;
    if (!window.L) { setStatus('error'); return; }

    const map = L.map(wrapRef.current, {
      center: [11.45, -72.55],
      zoom: 8,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    // Mapa base de OpenStreetMap, sin clave. Se muestra en gris (clase
    // mapa-base-gris en styles.css) para que no compita con los colores de los
    // municipios. CARTO, que se usaba antes, ahora exige una clave y sin ella
    // marca cada mosaico con "API key required".
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
      className: 'mapa-base-gris',
    }).addTo(map);

    mapRef.current = map;

    // Si se sale de la sección antes de que lleguen los contornos, el mapa ya no
    // existe: la respuesta se descarta (antes intentaba dibujar sobre él y fallaba).
    let vivo = true;

    // Load GeoJSON polygons asynchronously
    (async () => {
      const fetched = await fetchFirst(GEOJSON_URLS);
      if (!vivo) return;
      if (!fetched) {
        addCircleFallback(map, aggByMuni, onSelect, selectedFromRef, polyLayerRef, labelLayerRef, filter);
        setStatus('circles');
        return;
      }
      const guajiraFeatures = (fetched.data.features || []).filter(isGuajira);
      if (guajiraFeatures.length === 0) {
        addCircleFallback(map, aggByMuni, onSelect, selectedFromRef, polyLayerRef, labelLayerRef, filter);
        setStatus('circles');
        return;
      }
      addPolygons(map, guajiraFeatures, aggByMuni, onSelect, selectedFromRef, polyLayerRef, labelLayerRef, filter);
      // Fit map bounds to the polygons
      const allBounds = Object.values(polyLayerRef.current).reduce((b, layer) => {
        const lb = layer.getBounds && layer.getBounds();
        return lb ? (b ? b.extend(lb) : lb) : b;
      }, null);
      if (allBounds) map.fitBounds(allBounds, { padding: [10, 10], animate: false });
      setStatus('polygons');
    })();

    return () => {
      vivo = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => { selectedFromRef.current = selected; }, [selected]);

  // Re-style when filter/selected changes
  useEffect(() => {
    if (!mapRef.current) return;
    Object.entries(polyLayerRef.current).forEach(([id, layer]) => {
      const a = aggByMuni[id];
      const { fill, op } = colorForMuni(a, filter);
      const isSel = selected === id;
      if (layer.setStyle) {
        layer.setStyle({
          fillColor: fill,
          fillOpacity: op,
          color: isSel ? '#0f0f0f' : '#404040',
          weight: isSel ? 2.4 : 0.8,
          opacity: 1,
        });
      }
      if (layer.setTooltipContent && a) {
        layer.setTooltipContent(tooltipHTML({ name: a.name }, a));
      }
      if (isSel && layer.bringToFront) layer.bringToFront();
    });
  }, [filter, selected, aggByMuni, status]);

  return (
    <div className="map-wrap" ref={wrapRef}>
      {status === 'loading' && (
        <div style={statusBoxStyle()}>Cargando mapa…</div>
      )}
      {status === 'error' && (
        <div style={statusBoxStyle()}>No se pudo cargar el mapa</div>
      )}
    </div>
  );
}

function statusBoxStyle() {
  return {
    position:'absolute', top:8, right:8, zIndex:1000,
    background:'#ffffff', border:'1px solid #cccccc', borderRadius:3,
    padding:'6px 10px', fontFamily:'SF Mono, ui-monospace, JetBrains Mono, Menlo, Monaco, monospace',
    fontSize:10, color:'#6b6b6b', letterSpacing:'0.06em',
  };
}

function addPolygons(map, features, aggByMuni, onSelect, selectedFromRef, polyLayerRef, labelLayerRef, filter) {
  features.forEach(feat => {
    const id = muniIdFromFeature(feat);
    if (!id) return;
    const agg = aggByMuni[id];
    const { fill, op } = colorForMuni(agg, filter);
    const layer = L.geoJSON(feat, {
      style: {
        fillColor: fill,
        fillOpacity: op,
        color: '#404040',
        weight: 0.8,
        opacity: 1,
      },
      onEachFeature: (f, lyr) => {
        if (agg) {
          lyr.bindTooltip(tooltipHTML({ name: agg.name }, agg), { sticky: true, direction: 'top' });
        }
        lyr.on('click', () => onSelect(selectedFromRef.current === id ? null : id));
        lyr.on('mouseover', () => lyr.setStyle({ weight: 1.6, color: '#0f0f0f' }));
        lyr.on('mouseout',  () => {
          const sel = selectedFromRef.current === id;
          lyr.setStyle({ weight: sel ? 2.4 : 0.8, color: sel ? '#0f0f0f' : '#404040' });
        });
      },
    }).addTo(map);
    polyLayerRef.current[id] = layer;

    // Permanent label at centroid (approximate)
    if (agg) {
      const bounds = layer.getBounds();
      const center = bounds.getCenter();
      const labelMarker = L.marker(center, {
        icon: L.divIcon({
          className: 'muni-label-tip',
          html: `<span class="muni-label-inner">${agg.name.toUpperCase()}</span>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        interactive: false,
        keyboard: false,
      }).addTo(map);
      labelLayerRef.current[id] = labelMarker;
    }
  });
}

function addCircleFallback(map, aggByMuni, onSelect, selectedFromRef, polyLayerRef, labelLayerRef, filter) {
  GJ.MUNICIPIOS.forEach(m => {
    const a = aggByMuni[m.id];
    const r = Math.max(8, Math.sqrt(a?.n || 1) * 1.1);
    const { fill, op } = colorForMuni(a, filter);
    const circle = L.circleMarker([m.lat, m.lon], {
      radius: r,
      fillColor: fill,
      fillOpacity: op,
      color: '#0f0f0f',
      weight: 1,
      opacity: 0.85,
    });
    circle.bindTooltip(tooltipHTML(m, a), { sticky: true, direction: 'top', offset: [0, -r] });
    circle.on('click', () => onSelect(selectedFromRef.current === m.id ? null : m.id));
    circle.addTo(map);
    polyLayerRef.current[m.id] = circle;
  });
}

Object.assign(window, { MapGuajira });
