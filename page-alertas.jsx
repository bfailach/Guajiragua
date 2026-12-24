// Página de Alertas — fuentes que incumplen la regla de calidad, por municipio
//
// Las alertas se calculan a partir de la medición más reciente de cada fuente
// (mock-data.jsx). No se "reconocen" a mano: una fuente sale de la lista cuando
// una medición nueva queda dentro de lo normal. Antes había un botón Reconocer
// visible para cualquier visitante, que solo ocultaba la fila en ese navegador.

const AL_POR_GRUPO = 20;

function AlertaGrupo({ g, abierto, onToggle }) {
  const [limite, setLimite] = useState(AL_POR_GRUPO);
  const peor = g.alertas[0];
  return (
    <div className="al-grupo">
      <button className="al-grupo-head" aria-expanded={abierto} onClick={onToggle}>
        <span className="al-grupo-nombre">
          <span aria-hidden="true" className="al-caret">{abierto ? '▾' : '▸'}</span>
          {g.muni}
        </span>
        <span className="al-grupo-cuentas">
          {g.crit > 0 && <span className="pill bad">{g.crit} {g.crit === 1 ? 'crítica' : 'críticas'}</span>}
          {g.warn > 0 && <span className="pill warn">{g.warn} en precaución</span>}
        </span>
        <span className="mono al-grupo-peor">Peor: {peor.value}</span>
      </button>
      {abierto && (
        <div className="tbl-wrap">
          <table className="tbl al-tabla">
            <thead>
              <tr>
                <th style={{width:120}}>Estado</th>
                <th style={{width:150}}>Fuente</th>
                <th>Problema</th>
                <th className="num" style={{width:140}}>Valor</th>
                <th style={{width:120}}>Medición</th>
              </tr>
            </thead>
            <tbody>
              {g.alertas.slice(0, limite).map(a => (
                <tr key={a.id}>
                  <td><span className={'pill ' + (a.sev === 'crit' ? 'bad' : 'warn')}>{a.sev === 'crit' ? 'Crítica' : 'Precaución'}</span></td>
                  <td>
                    <div className="mono" style={{whiteSpace:'nowrap'}}>{a.point}</div>
                    <div style={{fontSize:11, color:'var(--text-3)'}}>{a.tipo}</div>
                  </td>
                  <td>
                    <div>{a.problema}</div>
                    <div className="mono" style={{fontSize:10, color:'var(--text-3)'}}>{conMu(a.code)}</div>
                  </td>
                  <td className="num"><span className="mono" style={{whiteSpace:'nowrap'}}>{conMu(a.value)}</span></td>
                  <td className="mono" style={{color:'var(--text-3)', whiteSpace:'nowrap'}}>{a.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {g.alertas.length > limite && (
            <div style={{padding:12, display:'flex', justifyContent:'center', gap:12, alignItems:'center'}}>
              <span className="mono" style={{fontSize:11, color:'var(--text-2)'}}>{limite} DE {g.alertas.length}</span>
              <button className="btn-ghost" onClick={() => setLimite(limite + AL_POR_GRUPO)}>Mostrar {AL_POR_GRUPO} más</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PageAlertas() {
  const [sev, setSev] = useState('Todas');
  const [muni, setMuni] = useState('Todos');
  const [abiertos, setAbiertos] = useState(() => new Set());

  const ultimaMedicion = GJ.fechaCorta(GJ.ALL_POINTS.reduce((m, p) => (p.fecha > m ? p.fecha : m), ''));

  const todas = useMemo(() => GJ.ALERTS.map(a => {
    const [problema, tipo] = a.body.split(' · ');
    return { ...a, problema, tipo: tipo ? tipo[0].toUpperCase() + tipo.slice(1) : '' };
  }), []);

  const counts = {
    crit: todas.filter(a => a.sev === 'crit').length,
    warn: todas.filter(a => a.sev === 'warn').length,
  };

  const filtered = todas.filter(a => {
    if (sev === 'Críticas' && a.sev !== 'crit') return false;
    if (sev === 'Precaución' && a.sev !== 'warn') return false;
    if (muni !== 'Todos' && a.muni !== muni) return false;
    return true;
  });

  // Agrupar por municipio; los de más alertas críticas primero
  const grupos = useMemo(() => {
    const m = new Map();
    filtered.forEach(a => {
      if (!m.has(a.muni)) m.set(a.muni, { muni: a.muni, alertas: [], crit: 0, warn: 0 });
      const g = m.get(a.muni);
      g.alertas.push(a);
      g[a.sev]++;
    });
    return [...m.values()].sort((x, y) => y.crit - x.crit || y.warn - x.warn);
  }, [sev, muni]);

  // Con un solo municipio a la vista, se abre solo
  const estaAbierto = g => grupos.length === 1 || abiertos.has(g.muni);
  const alternar = g => setAbiertos(prev => {
    const n = new Set(prev);
    n.has(g.muni) ? n.delete(g.muni) : n.add(g.muni);
    return n;
  });
  const todosAbiertos = grupos.length > 1 && grupos.every(g => abiertos.has(g.muni));

  return (
    <>
      <PageHead
        crumb="ALERTAS · FUENTES FUERA DE RANGO"
        title="Centro de alertas hídricas"
        right={<>
          <div><b>Fuentes con alerta:</b> {todas.length.toLocaleString('es-CO')}</div>
          <div><b>Última medición:</b> {ultimaMedicion}</div>
          <div><b>Datos:</b> {window.GJ_API_LIVE ? 'Supabase en vivo' : 'copia incluida en la app'}</div>
        </>}
      />

      <AvisoDatos />

      {/* Resumen por severidad */}
      <div className="grid" style={{gridTemplateColumns:'repeat(2, 1fr)', gap:16, marginBottom:16}}>
        <div className="card card-pad" style={{borderTop:'3px solid #C0392B'}}>
          <div className="kpi-label">Críticas · fuentes no aptas para beber</div>
          <div className="kpi-value tabular" style={{marginTop:10, color:'#A8281C', fontSize:44}}>{counts.crit.toLocaleString('es-CO')}</div>
          <div className="mono" style={{fontSize:11, color:'var(--text-2)', marginTop:12}}>
            Conductividad &gt; 5.000 <span className="mu">µS/cm</span>, salinidad &gt; 4,0 <span className="mu">mS/cm</span> o pH fuera de 6,0–9,0
          </div>
        </div>
        <div className="card card-pad" style={{borderTop:'3px solid #D9822B'}}>
          <div className="kpi-label">Precaución · fuentes para usar con cuidado</div>
          <div className="kpi-value tabular" style={{marginTop:10, color:'#A85A12', fontSize:44}}>{counts.warn.toLocaleString('es-CO')}</div>
          <div className="mono" style={{fontSize:11, color:'var(--text-2)', marginTop:12}}>
            Conductividad &gt; 1.000 <span className="mu">µS/cm</span> o pH fuera de 6,5–8,5
          </div>
        </div>
      </div>

      <p style={{fontSize:13, color:'var(--text-2)', margin:'0 0 16px', lineHeight:1.5}}>
        Cada alerta corresponde a la medición más reciente de una fuente. Una fuente sale de esta lista cuando una medición nueva queda dentro de lo normal.
      </p>

      {/* Filtros */}
      <div className="card card-pad" style={{display:'flex', alignItems:'center', marginBottom:16, gap:16, flexWrap:'wrap'}}>
        <div className="flex center" style={{gap:12, flexWrap:'wrap'}}>
          <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.12em', textTransform:'uppercase'}}>Severidad</span>
          <Seg options={['Todas','Críticas','Precaución']} value={sev} onChange={setSev} />
        </div>
        <div className="flex center" style={{gap:8, flexWrap:'wrap', flex:1}}>
          <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.12em', textTransform:'uppercase', marginRight:6}}>Municipio</span>
          <Chip active={muni==='Todos'} onClick={() => setMuni('Todos')}>Todos</Chip>
          {GJ.MUNICIPIOS.map(m => (
            <Chip key={m.id} active={muni===m.name} onClick={() => setMuni(muni===m.name?'Todos':m.name)}>{m.name}</Chip>
          ))}
        </div>
      </div>

      {/* Alertas agrupadas por municipio */}
      <div className="card">
        <div className="flex between center" style={{padding:'12px 16px', borderBottom:'1px solid var(--border)', gap:12, flexWrap:'wrap'}}>
          <span className="mono al-total" style={{fontSize:12, color:'var(--text-2)'}}>
            {filtered.length.toLocaleString('es-CO')} FUENTES EN {grupos.length} {grupos.length === 1 ? 'MUNICIPIO' : 'MUNICIPIOS'}
          </span>
          {grupos.length > 1 && (
            <button className="btn-ghost" style={{padding:'5px 12px', fontSize:12}}
                    onClick={() => setAbiertos(todosAbiertos ? new Set() : new Set(grupos.map(g => g.muni)))}>
              {todosAbiertos ? 'Cerrar todos' : 'Abrir todos'}
            </button>
          )}
        </div>
        {grupos.map(g => (
          <AlertaGrupo key={g.muni + sev} g={g} abierto={estaAbierto(g)} onToggle={() => alternar(g)} />
        ))}
        {filtered.length === 0 && (
          <div style={{padding:60, textAlign:'center', color:'var(--text-3)'}}>
            <div className="mono" style={{fontSize:11}}>Sin alertas que coincidan con el filtro.</div>
          </div>
        )}
      </div>
    </>
  );
}

window.PageAlertas = PageAlertas;
