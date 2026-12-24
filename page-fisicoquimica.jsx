// Página principal — Información fisicoquímica (replica el wireframe Figma en hi-fi)

// Épocas: por defecto se usa la medición más reciente de cada fuente, igual que
// la página de inicio y las alertas, para que los totales coincidan entre secciones.
const EPOCAS = [
  { value: 'Reciente', label: 'Última medición' },
  { value: 'Seca',     label: 'Época seca' },
  { value: 'Húmeda',   label: 'Época de lluvias' },
  { value: 'Ambas',    label: 'Todas las mediciones' },
];
const EPOCA_TXT = {
  Reciente: n => `${n} fuentes · última medición de cada una`,
  Seca:     n => `${n} mediciones de la época seca`,
  Húmeda:   n => `${n} mediciones de la época de lluvias`,
  Ambas:    n => `${n} mediciones de las dos épocas`,
};

function PageFisicoquimica() {
  const [tipo, setTipo] = useState('Todos');           // Todos | Pozo | Aljibe | Manantial
  const [temporada, setTemporada] = useState('Reciente');  // Reciente | Seca | Húmeda | Ambas
  const [estadoFilter, setEstadoFilter] = useState('Todos');
  const [mapFilter, setMapFilter] = useState('estado');// estado | sal | cond
  const [selMuni, setSelMuni] = useState(null);
  const [detailPage, setDetailPage] = useState(0);
  const [verFiltros, setVerFiltros] = useState(false);
  const isMobile = useIsMobile();
  useEffect(() => { setDetailPage(0); }, [selMuni]);

  const filtra = (lista, epoca) => lista.filter(p => {
    if (tipo !== 'Todos' && p.tipo !== tipo) return false;
    if ((epoca === 'Seca' || epoca === 'Húmeda') && p.temporada !== epoca) return false;
    if (estadoFilter !== 'Todos' && p.estado !== estadoFilter) return false;
    if (selMuni && p.muni !== selMuni) return false;
    return true;
  });
  const base = temporada === 'Reciente' ? GJ.ULTIMA_POR_FUENTE : GJ.ALL_POINTS;
  const pts = useMemo(() => filtra(base, temporada), [tipo, temporada, estadoFilter, selMuni]);

  const dist = GJ.distByEstado(pts);
  const phValues = pts.map(p => p.ph).filter(v => v != null && v > 0);
  const activos = pts.filter(p => p.activo).length;
  const ph = phValues.length ? +(phValues.reduce((a,b)=>a+b,0) / phValues.length).toFixed(2) : null;
  const criticos = pts.filter(p => p.estado === 'Crítico').length;
  const pctDe = (n, t) => t ? 100 * n / t : null;

  // ── Comparación con la otra época (mismos filtros), en valores, no en % de cambio
  const otra = temporada === 'Seca' ? 'Húmeda' : temporada === 'Húmeda' ? 'Seca' : null;
  const ref = useMemo(() => {
    if (!otra) return null;
    const r = filtra(GJ.ALL_POINTS, otra);
    if (!r.length) return null;
    const phV = r.map(p => p.ph).filter(v => v != null && v > 0);
    return {
      nombre:   otra === 'Seca' ? 'época seca' : 'lluvias',
      activos:  pctDe(r.filter(p => p.activo).length, r.length),
      ph:       phV.length ? phV.reduce((a, b) => a + b, 0) / phV.length : null,
      criticos: pctDe(r.filter(p => p.estado === 'Crítico').length, r.length),
    };
  }, [otra, tipo, estadoFilter, selMuni]);
  const enRef = (v, f) => ref && v != null ? `En ${ref.nombre}: ${f(v)}` : null;
  const pctTxt = v => GJ.fmtNum(v, 0) + ' %';
  const unidad = temporada === 'Reciente' ? 'Fuentes' : 'Mediciones';

  // ── Panel de detalle por municipio ──────────────────────────────────────────
  const DPSZ        = 15;
  const detailMuni  = selMuni ? GJ.MUNI_AGG.find(m => m.id === selMuni) : null;
  const detailTotal = detailMuni ? Math.max(1, Math.ceil(pts.length / DPSZ)) : 1;
  const detailPts   = selMuni   ? pts.slice(detailPage * DPSZ, (detailPage + 1) * DPSZ) : [];

  const filtroBadges = [
    { id:'ep',   label: 'Época',          value: temporada,  options: EPOCAS },
    { id:'tipo', label: 'Tipo de fuente', value: tipo, options:['Todos','Pozo','Aljibe','Manantial'] },
    { id:'est',  label: 'Estado',         value: estadoFilter, options:['Todos','Apta','Precaución','Crítico'] },
  ];
  const setters = { ep: setTemporada, tipo: setTipo, est: setEstadoFilter };
  const hayFiltros = tipo !== 'Todos' || temporada !== 'Reciente' || estadoFilter !== 'Todos' || selMuni;
  const reiniciar = () => { setTipo('Todos'); setTemporada('Reciente'); setEstadoFilter('Todos'); setSelMuni(null); };
  const resumen = [
    EPOCAS.find(e => e.value === temporada).label,
    tipo !== 'Todos' && tipo,
    estadoFilter !== 'Todos' && estadoFilter,
    selMuni && detailMuni && detailMuni.name,
  ].filter(Boolean).join(' · ');

  return (
    <>
      <PageHead
        crumb="DATOS TÉCNICOS · CALIDAD DEL AGUA SUBTERRÁNEA"
        title="Información fisicoquímica"
        right={<>
          <div><b>Fuentes:</b> {GJ.ULTIMA_POR_FUENTE.length.toLocaleString('es-CO')}</div>
          <div><b>Mediciones:</b> {GJ.ALL_POINTS.length.toLocaleString('es-CO')}</div>
          <div><b>Municipios:</b> {GJ.MUNICIPIOS.length}</div>
        </>}
      />

      <AvisoDatos />

      {/* Filtros: primero, porque cambian todo lo que sigue */}
      <div className="card card-pad filtros-bar" style={{marginBottom:16}}>
        {isMobile && (
          <button className="filtros-toggle" aria-expanded={verFiltros} onClick={() => setVerFiltros(v => !v)}>
            <span><b>Filtros</b> · {resumen}</span>
            <span aria-hidden="true">{verFiltros ? '▴' : '▾'}</span>
          </button>
        )}
        {(!isMobile || verFiltros) && (
          <div className="filtros-grupos">
            {filtroBadges.map(b => (
              <div key={b.id} className="filtro-grupo" role="group" aria-label={b.label}>
                <span className="mono filtro-label">{b.label.toUpperCase()}</span>
                <div style={{display:'flex', gap:6, flexWrap:'wrap'}}>
                  {b.options.map(o => {
                    const val = typeof o === 'string' ? o : o.value;
                    const lbl = typeof o === 'string' ? o : o.label;
                    const isOn = b.value === val;
                    return (
                      <button key={val} onClick={() => setters[b.id](val)}
                        className={'chip' + (isOn ? ' active' : '')} aria-pressed={isOn}
                        style={{padding:'5px 10px', fontSize:12}}>
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {hayFiltros && (
              <button className="btn-ghost" style={{padding:'6px 12px', fontSize:12, alignSelf:'flex-end'}} onClick={reiniciar}>
                Quitar filtros
              </button>
            )}
          </div>
        )}
        <div className="mono filtros-nota">
          MOSTRANDO: {EPOCA_TXT[temporada](pts.length.toLocaleString('es-CO')).toUpperCase()}
          {tipo !== 'Todos' ? ' · ' + tipo.toUpperCase() : ''}
          {estadoFilter !== 'Todos' ? ' · ESTADO ' + estadoFilter.toUpperCase() : ''}
          {selMuni && detailMuni ? ' · ' + detailMuni.name.toUpperCase() : ''}
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid kpi-row" style={{marginBottom:16}}>
        <KpiCard label={unidad}
                 value={pts.length.toLocaleString('es-CO')}
                 deltaLabel={`${activos.toLocaleString('es-CO')} en uso (${GJ.fmtNum(pctDe(activos, pts.length), 0)} %)`} />
        <KpiCard label="pH promedio"
                 value={GJ.fmtNum(ph, 2)}
                 deltaLabel={enRef(ref && ref.ph, v => GJ.fmtNum(v, 2)) || 'Normal entre 6,5 y 8,5'} />
        <KpiCard label="No aptas para beber"
                 value={criticos.toLocaleString('es-CO')}
                 unit={pts.length ? '· ' + GJ.fmtNum(pctDe(criticos, pts.length), 0) + ' %' : null}
                 deltaLabel={enRef(ref && ref.criticos, pctTxt) || 'Estado crítico'} />
        <KpiCard label="Usar con cuidado"
                 value={dist.precaucion.toLocaleString('es-CO')}
                 unit={pts.length ? '· ' + GJ.fmtNum(pctDe(dist.precaucion, pts.length), 0) + ' %' : null}
                 deltaLabel="Estado de precaución" />
      </div>

      {/* Distribution / Alerts / Map row (mirrors Figma) */}
      <div className="grid" style={{gridTemplateColumns:'1.35fr 0.85fr 1.5fr', gap:16}}>

        {/* Distribución de puntos de monitoreo */}
        <div className="card card-pad">
          <SecTitle title="Distribución"
                    sub={`N=${pts.length.toLocaleString('es-CO')}`} />

          <div style={{display:'grid', gridTemplateColumns:'1fr', gap:18, marginTop:16}}>
            {/* Histogram */}
            <div>
              <div className="flex between center" style={{marginBottom:8}}>
                <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.1em', textTransform:'uppercase'}}>Histograma de pH</span>
                <span className="mono tabular" style={{fontSize:11, color:'var(--text-2)'}}>PROMEDIO {GJ.fmtNum(ph, 2)}</span>
              </div>
              <Histogram data={phValues} />
            </div>

            {/* Stacked bar */}
            <div>
              <div className="flex between center" style={{marginBottom:8}}>
                <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.1em', textTransform:'uppercase'}}>Clasificación por estado</span>
                <div className="legend">
                  <span><span className="sw" style={{background:'#2E7D4F'}}/>Apta {dist.apta.toLocaleString('es-CO')}</span>
                  <span><span className="sw" style={{background:'#D9822B'}}/>Precaución {dist.precaucion.toLocaleString('es-CO')}</span>
                  <span><span className="sw" style={{background:'#C0392B'}}/>Crítico {dist.critico.toLocaleString('es-CO')}</span>
                </div>
              </div>
              <StackBar apta={dist.apta} precaucion={dist.precaucion} critico={dist.critico} height={14}/>
              <div className="mono tabular" style={{display:'flex', justifyContent:'space-between', marginTop:6, fontSize:10, color:'var(--text-3)'}}>
                <span>Agua apta</span><span>Precaución</span><span>Crítico</span>
              </div>
            </div>

            {/* per-zona micro chart */}
            <div>
              <div className="flex between center" style={{marginBottom:10}}>
                <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.1em', textTransform:'uppercase'}}>pH promedio por municipio</span>
              </div>
              <MuniBars
                rows={GJ.MUNI_AGG.map(r => ({...r}))}
                valueKey="ph"
                max={9.0}
                format={v => GJ.fmtNum(v, 2)}
                selectedId={selMuni}
                onSelect={setSelMuni}
              />
            </div>
          </div>
        </div>

        {/* Alertas activas */}
        <div className="card card-pad">
          <SecTitle title="Fuentes con alerta"
                    sub={GJ.ALERTS.length.toLocaleString('es-CO')} />
          <div style={{maxHeight:520, overflowY:'auto', marginTop:4}} className="scroll-y">
            {GJ.ALERTS.slice(0, 30).map(a => <AlertRow key={a.id} a={a} />)}
          </div>
          {GJ.ALERTS.length > 30 && (
            <div className="mono" style={{fontSize:10, color:'var(--text-2)', marginTop:10, letterSpacing:'0.06em'}}>
              LAS 30 MÁS GRAVES DE {GJ.ALERTS.length.toLocaleString('es-CO')} · <a href={GJ_RUTAS.alertas.hash} style={{color:'var(--text)'}}>VER LISTA COMPLETA</a>
            </div>
          )}
        </div>

        {/* Mapa */}
        <div className="card card-pad">
          <SecTitle title="Cobertura geoespacial"
                    sub={`${GJ.MUNICIPIOS.length} municipios`}
                    right={
                      <div className="flex" style={{gap:6}}>
                        <button aria-pressed={mapFilter==='estado'} className={'chip' + (mapFilter==='estado'?' active':'')} onClick={()=>setMapFilter('estado')} style={{padding:'4px 10px', fontSize:11}}>Estado</button>
                        <button aria-pressed={mapFilter==='sal'} className={'chip' + (mapFilter==='sal'?' active':'')}    onClick={()=>setMapFilter('sal')}    style={{padding:'4px 10px', fontSize:11}}>Salinidad</button>
                        <button aria-pressed={mapFilter==='cond'} className={'chip' + (mapFilter==='cond'?' active':'')}   onClick={()=>setMapFilter('cond')}   style={{padding:'4px 10px', fontSize:11}}>Cond.</button>
                      </div>
                    } />
          <div style={{marginTop:8}}>
            <MapGuajira selected={selMuni} onSelect={setSelMuni} filter={mapFilter} temporada={temporada} />
          </div>
          <div className="flex between" style={{marginTop:8, paddingTop:12, borderTop:'1px solid var(--border)'}}>
            <div className="legend">
              {mapFilter === 'estado' && <>
                <span><span className="sw" style={{background:'rgba(46,125,79,0.55)'}}/>{'Menos de 10 % no aptas'}</span>
                <span><span className="sw" style={{background:'rgba(217,130,43,0.65)'}}/>10–18 %</span>
                <span><span className="sw" style={{background:'rgba(192,57,43,0.70)'}}/>{'Más de 18 %'}</span>
              </>}
              {mapFilter === 'sal' && <>
                <span><span className="sw" style={{background:'rgba(217,130,43,0.18)'}}/>{'Menos de 0,5 mS/cm'}</span>
                <span><span className="sw" style={{background:'rgba(217,130,43,0.40)'}}/>0,5–2,0</span>
                <span><span className="sw" style={{background:'rgba(217,130,43,0.65)'}}/>{'Más de 2,0'}</span>
              </>}
              {mapFilter === 'cond' && <>
                <span><span className="sw" style={{background:'rgba(192,57,43,0.20)'}}/>{'Menos de 1.000 µS/cm'}</span>
                <span><span className="sw" style={{background:'rgba(192,57,43,0.45)'}}/>1.000–2.500</span>
                <span><span className="sw" style={{background:'rgba(192,57,43,0.70)'}}/>{'Más de 2.500'}</span>
              </>}
            </div>
            <span className="mono" style={{fontSize:10, color:'var(--text-3)'}}>
              {selMuni ? 'FILTRADO POR ' + (GJ.MUNI_AGG.find(a=>a.id===selMuni)?.name?.toUpperCase()) : ''}
            </span>
          </div>
        </div>
      </div>

      {/* ── Panel de detalle por municipio ─────────────────────────────────── */}
      {selMuni && detailMuni && (
        <div className="card" style={{marginTop:16}}>

          {/* Cabecera */}
          <div className="card-pad" style={{borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:16}}>
            <div>
              <div className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.14em', textTransform:'uppercase', marginBottom:4}}>
                MUNICIPIO · {detailMuni.zona.toUpperCase()} GUAJIRA
              </div>
              <h3 style={{margin:0, fontSize:16, fontWeight:500}}>
                {detailMuni.name}
                <span style={{fontWeight:400, fontSize:13, color:'var(--text-3)', marginLeft:10}}>
                  · {pts.length.toLocaleString('es-CO')} {unidad.toLowerCase()} con los filtros activos
                </span>
              </h3>
            </div>
            <div className="detalle-kpis" style={{display:'flex', gap:28, alignItems:'center', flexWrap:'wrap'}}>
              {[
                { label:'pH prom.',    value: GJ.fmtNum(detailMuni.ph, 2) },
                { label:'Cond µS/cm', value: GJ.fmtMiles(detailMuni.cond) },
                { label:'Sal mS/cm',  value: GJ.fmtNum(detailMuni.sal, 2) },
                { label:'Críticos',   value: detailMuni.criticos, warn: detailMuni.criticos > 0 },
              ].map(k => (
                <div key={k.label} style={{textAlign:'center'}}>
                  <div className="mono" style={{fontSize:9, color:'var(--text-3)', letterSpacing:'0.1em', textTransform:'uppercase'}}>{conMu(k.label)}</div>
                  <div className="mono tabular" style={{fontSize:20, color: k.warn ? '#C0392B' : 'var(--text)', marginTop:2}}>{k.value}</div>
                </div>
              ))}
              <button className="chip" style={{padding:'6px 14px', fontSize:12}} onClick={() => setSelMuni(null)}>
                ✕ Cerrar
              </button>
            </div>
          </div>

          {/* Tabla o vacío */}
          {pts.length === 0 ? (
            <div style={{padding:48, textAlign:'center'}}>
              <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.12em', textTransform:'uppercase'}}>
                Sin resultados en {detailMuni.name} con los filtros activos
              </span>
            </div>
          ) : (
            <>
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th style={{width:110}}>ID</th>
                      <th style={{width:95}}>Tipo</th>
                      <th>Uso</th>
                      <th style={{width:95}}>Época</th>
                      <th style={{width:60}}>pH</th>
                      <th>Cond. <span className="mu">µS/cm</span></th>
                      <th>Sal. <span className="mu">mS/cm</span></th>
                      <th>Temp. °C</th>
                      <th>STD <span className="mu">mg/L</span></th>
                      <th>Prof. m</th>
                      <th style={{width:120}}>Estado</th>
                      <th style={{width:60}}>Activo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailPts.map(p => (
                      <tr key={p.id}>
                        <td><span className="mono" style={{color:'var(--text-2)', whiteSpace:'nowrap'}}>{p.id}</span></td>
                        <td>{p.tipo}</td>
                        <td style={{color:'var(--text-2)', fontSize:11}}>{p.uso}</td>
                        <td><span className="mono" style={{fontSize:11, color:'var(--text-2)'}}>{p.temporada}</span></td>
                        <td className="num"><span className="mono">{GJ.fmtNum(p.ph)}</span></td>
                        <td className="num"><span className="mono">{GJ.fmtMiles(p.cond)}</span></td>
                        <td className="num"><span className="mono">{GJ.fmtNum(p.sal, 3)}</span></td>
                        <td className="num"><span className="mono">{GJ.fmtNum(p.temp)}</span></td>
                        <td className="num"><span className="mono">{GJ.fmtMiles(p.std)}</span></td>
                        <td className="num"><span className="mono">{GJ.fmtNum(p.prof, 1)}</span></td>
                        <td><StatusPill estado={p.estado} /></td>
                        <td style={{textAlign:'center'}}>
                          <span className={'pill ' + (p.activo ? 'good' : 'neut')}>{p.activo ? 'SÍ' : 'NO'}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {detailTotal > 1 && (
                <div className="flex between center" style={{padding:'12px 16px', borderTop:'1px solid var(--border)'}}>
                  <div className="mono" style={{fontSize:11, color:'var(--text-3)'}}>
                    Mostrando {(detailPage * DPSZ + 1).toLocaleString('es-CO')}–{Math.min((detailPage + 1) * DPSZ, pts.length).toLocaleString('es-CO')} de {pts.length.toLocaleString('es-CO')}
                  </div>
                  <div className="flex center" style={{gap:6}}>
                    <button className="chip" onClick={() => setDetailPage(p => Math.max(0, p - 1))} disabled={detailPage === 0} style={{padding:'5px 10px'}}>← Anterior</button>
                    <span className="mono tabular" style={{fontSize:11, color:'var(--text-2)', padding:'0 10px', whiteSpace:'nowrap'}}>{detailPage + 1} / {detailTotal}</span>
                    <button className="chip" onClick={() => setDetailPage(p => Math.min(detailTotal - 1, p + 1))} disabled={detailPage >= detailTotal - 1} style={{padding:'5px 10px'}}>Siguiente →</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

    </>
  );
}

window.PageFisicoquimica = PageFisicoquimica;
