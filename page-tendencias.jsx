// Página de Análisis de tendencias — comparativa seca vs húmeda

function PageTendencias() {
  const [variable, setVariable] = useState('ph');     // ph | sal | cond | temp
  const [zona, setZona] = useState('Todas');          // Alta | Media | Baja | Todas
  const [verEstimado, setVerEstimado] = useState(false); // curva mensual estimada

  const muniRows = GJ.MUNI_AGG.filter(m => zona === 'Todas' || m.zona === zona);

  // ── Series filtradas por zona (recalculadas desde ALL_POINTS) ─────────────
  const zonaPts = useMemo(() =>
    zona === 'Todas' ? GJ.ALL_POINTS : GJ.ALL_POINTS.filter(p => p.zona === zona),
    [zona]
  );

  const varKey = variable; // 'ph' | 'sal' | 'cond' | 'temp'

  const seriesA = useMemo(() => {
    const full = GJ.buildSeries(zonaPts, varKey);
    return full.map((v, i) => GJ.SECA_IDX.includes(i) ? v : null);
  }, [zonaPts, varKey]);

  const seriesB = useMemo(() => {
    const full = GJ.buildSeries(zonaPts, varKey);
    return full.map((v, i) => GJ.HUM_IDX.includes(i) ? v : null);
  }, [zonaPts, varKey]);

  const variableMeta = {
    ph:   { label:'pH',           unit:'unidades pH' },
    sal:  { label:'Salinidad',    unit:'mS/cm'       },
    cond: { label:'Conductividad',unit:'µS/cm'       },
    temp: { label:'Temperatura',  unit:'°C'          },
  }[variable];

  // ── Valores medidos: febrero (época seca) y octubre (época húmeda) ─────────
  // Son los únicos meses con medición; el resto de la curva es una estimación.
  const MES_SECA = 1, MES_HUM = 9;
  const medSeca = seriesA[MES_SECA];
  const medHum  = seriesB[MES_HUM];
  const difPct  = medSeca != null && medHum ? GJ.fmtNum((medSeca - medHum) / medHum * 100, 1) + ' %' : '—';

  function fmtAnnot(v) {
    if (v == null) return '—';
    if (variable === 'cond') return v.toLocaleString('es-CO', {maximumFractionDigits:0});
    if (variable === 'temp') return GJ.fmtNum(v, 1);
    if (variable === 'sal')  return GJ.fmtNum(v, 3);
    return GJ.fmtNum(v, 2);
  }

  const zonaLabel = zona === 'Todas' ? 'La Guajira' : zona + ' Guajira';
  const fechaCampana = t => {
    const xs = GJ.ALL_POINTS.filter(p => p.temporada === t).map(p => p.fecha).sort();
    return xs.length ? GJ.fechaCorta(xs[xs.length - 1]) : '—';
  };

  // ── Comparación directa entre las dos campañas ────────────────────────────
  // Se muestran los valores de cada época lado a lado, sin índices compuestos ni
  // porcentajes de cambio sobre porcentajes, que se leían mal.
  const secaPts = zonaPts.filter(p => p.temporada === 'Seca');
  const humPts  = zonaPts.filter(p => p.temporada === 'Húmeda');
  const pct = (pts, est) => pts.length ? 100 * pts.filter(p => p.estado === est).length / pts.length : null;
  const prom = (pts, k) => {
    const v = pts.filter(p => p[k] != null && p[k] > 0);
    return v.length ? v.reduce((a, b) => a + b[k], 0) / v.length : null;
  };
  const comparacion = [
    { label: 'Fuentes sin problemas', fmt: v => GJ.fmtNum(v, 0) + ' %', a: pct(secaPts, 'Apta'),    b: pct(humPts, 'Apta'),    mejorSiSube: true },
    { label: 'No aptas para beber',   fmt: v => GJ.fmtNum(v, 0) + ' %', a: pct(secaPts, 'Crítico'), b: pct(humPts, 'Crítico'), mejorSiSube: false },
    { label: 'pH promedio',           fmt: v => GJ.fmtNum(v, 2),        a: prom(secaPts, 'ph'),      b: prom(humPts, 'ph') },
    { label: 'Conductividad µS/cm',   fmt: v => GJ.fmtMiles(v),         a: prom(secaPts, 'cond'),    b: prom(humPts, 'cond'),   mejorSiSube: false },
    { label: 'Salinidad mS/cm',       fmt: v => GJ.fmtNum(v, 2),        a: prom(secaPts, 'sal'),     b: prom(humPts, 'sal'),    mejorSiSube: false },
  ];

  // Escala del eje: el pH se muestra siempre entre 6 y 9 con el rango normal
  // sombreado, para que una diferencia de 0,1 no parezca enorme. Las demás
  // variables empiezan en cero.
  const ejes = {
    ph:   { yMin: 6, yMax: 9, ticks: 6, banda: { from: 6.5, to: 8.5, label: 'rango normal 6,5–8,5' } },
    sal:  { yMin: 0 },
    cond: { yMin: 0 },
    temp: { yMin: 0 },
  }[variable];

  // ── Umbrales de la matriz: la misma regla de calidad del resto de la app ──
  const U = GJ.UMBRALES;
  const nivelCelda = (v, c) => {
    if (c.key === 'phSeca' || c.key === 'phHum') {
      if (v < U.critico.phMin || v > U.critico.phMax) return 'crit';
      if (v < U.precaucion.phMin || v > U.precaucion.phMax) return 'warn';
    }
    if (c.key === 'cond') {
      if (v > U.critico.condMax) return 'crit';
      if (v > U.precaucion.condMax) return 'warn';
    }
    if (c.key === 'sal' && v > U.critico.salMax) return 'crit';
    return null;
  };

  return (
    <>
      <PageHead
        crumb="ANÁLISIS · ÉPOCA SECA Y ÉPOCA DE LLUVIAS"
        title="Análisis de tendencias estacionales"
        right={<>
          <div><b>Época seca:</b> {fechaCampana('Seca')} · {secaPts.length.toLocaleString('es-CO')} mediciones</div>
          <div><b>Época de lluvias:</b> {fechaCampana('Húmeda')} · {humPts.length.toLocaleString('es-CO')} mediciones</div>
          <div><b>Zona:</b> {zonaLabel}</div>
        </>}
      />

      {/* Filter bar */}
      <div className="card card-pad" style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, gap:16, flexWrap:'wrap'}}>
        <div className="flex center" style={{gap:18}}>
          <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.12em', textTransform:'uppercase'}}>Variable</span>
          <Seg options={[{value:'ph',label:'pH'},{value:'sal',label:'Salinidad'},{value:'cond',label:'Conductividad'},{value:'temp',label:'Temperatura'}]} value={variable} onChange={setVariable} />
        </div>
        <div className="flex center" style={{gap:18}}>
          <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.12em', textTransform:'uppercase'}}>Zona</span>
          <Seg options={['Alta','Media','Baja','Todas']} value={zona} onChange={setZona} />
        </div>
      </div>

      {/* Main chart */}
      <div className="grid" style={{gridTemplateColumns:'1.6fr 1fr', gap:16, marginBottom:16}}>
        <div className="card card-pad">
          <SecTitle title={`${variableMeta.label} · época seca y de lluvias`}
                    right={
                      <label className="mono" style={{fontSize:10, color:'var(--text-2)', display:'flex', gap:6, alignItems:'center', cursor:'pointer', letterSpacing:'0.06em'}}>
                        <input type="checkbox" checked={verEstimado} onChange={e => setVerEstimado(e.target.checked)} />
                        MOSTRAR ESTIMACIÓN MENSUAL
                      </label>
                    } />
          <DualLineChart
            months={GJ.MONTHS}
            seriesA={verEstimado ? seriesA : seriesA.map((v, i) => i === MES_SECA ? v : null)}
            seriesB={verEstimado ? seriesB : seriesB.map((v, i) => i === MES_HUM ? v : null)}
            labelA="Época seca" labelB="Época de lluvias"
            unit={variableMeta.unit}
            realIdx={[MES_SECA, MES_HUM]}
            yMin={ejes.yMin} yMax={ejes.yMax} banda={ejes.banda} ticks={ejes.ticks}
            tickFormat={v => {
              if (variable === 'cond') return v.toLocaleString('es-CO', {maximumFractionDigits:0});
              if (variable === 'temp') return GJ.fmtNum(v, 1);
              if (variable === 'sal')  return GJ.fmtNum(v, 2);
              return GJ.fmtNum(v, 1);
            }} />

          {/* Nota metodológica */}
          <p style={{fontSize:13, color:'var(--text-2)', margin:'12px 0 0', lineHeight:1.5, padding:'10px 12px', background:'var(--surface-2)', border:'1px solid var(--border)', borderRadius:3}}>
            Solo hay mediciones en <b style={{fontWeight:600, color:'var(--text)'}}>febrero</b> (época seca) y <b style={{fontWeight:600, color:'var(--text)'}}>octubre</b> (época de lluvias).
            {verEstimado
              ? ' Los demás meses son una estimación con factores estacionales, no mediciones.'
              : ' Activa "Mostrar estimación mensual" para ver una curva aproximada de los demás meses.'}
          </p>

          {/* Valores medidos y diferencia entre épocas */}
          <div className="grid" style={{gridTemplateColumns:'repeat(3, 1fr)', gap:12, marginTop:20}}>
            <div style={{borderLeft:'2px solid #c97a2b', paddingLeft:12}}>
              <div className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.1em'}}>MEDICIÓN ÉPOCA SECA</div>
              <div className="mono tabular" style={{fontSize:20, color:'var(--text)', marginTop:4}}>
                {fmtAnnot(medSeca)}
                <span style={{fontSize:11, color:'var(--text-3)', marginLeft:4}}>{conMu(variableMeta.unit)}</span>
              </div>
              <div style={{fontSize:11, color:'var(--text-2)', marginTop:4}}>{fechaCampana('Seca')} · {zonaLabel}</div>
            </div>
            <div style={{borderLeft:'2px solid #2c5fa6', paddingLeft:12}}>
              <div className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.1em'}}>MEDICIÓN ÉPOCA DE LLUVIAS</div>
              <div className="mono tabular" style={{fontSize:20, color:'var(--text)', marginTop:4}}>
                {fmtAnnot(medHum)}
                <span style={{fontSize:11, color:'var(--text-3)', marginLeft:4}}>{conMu(variableMeta.unit)}</span>
              </div>
              <div style={{fontSize:11, color:'var(--text-2)', marginTop:4}}>{fechaCampana('Húmeda')} · {zonaLabel}</div>
            </div>
            <div style={{borderLeft:'2px solid #b5403d', paddingLeft:12}}>
              <div className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.1em'}}>DIFERENCIA ENTRE ÉPOCAS</div>
              <div className="mono tabular" style={{fontSize:20, color:'var(--text)', marginTop:4}}>
                {difPct}
              </div>
              <div style={{fontSize:11, color:'var(--text-2)', marginTop:4}}>Seca respecto a lluvias</div>
            </div>
          </div>
        </div>

        {/* Comparación entre épocas */}
        <div className="card card-pad">
          <SecTitle title="Comparación entre épocas" sub={zonaLabel.toUpperCase()} />
          <table className="tbl" style={{marginTop:8}}>
            <thead>
              <tr>
                <th>Indicador</th>
                <th className="num" style={{color:'#8a5418'}}>Seca</th>
                <th className="num" style={{color:'#2c5fa6'}}>Lluvias</th>
              </tr>
            </thead>
            <tbody>
              {comparacion.map(r => {
                const peor = r.mejorSiSube == null || r.a == null || r.b == null || r.a === r.b ? null
                  : ((r.a > r.b) === r.mejorSiSube ? 'b' : 'a');
                const celda = (v, cual) => (
                  <td className="num"><span className="mono tabular" style={{fontWeight: peor === cual ? 600 : 400, color: peor === cual ? '#9a2f2c' : 'var(--text)'}}>
                    {v == null ? '—' : r.fmt(v)}
                  </span></td>
                );
                return (
                  <tr key={r.label}>
                    <td>{conMu(r.label)}</td>
                    {celda(r.a, 'a')}
                    {celda(r.b, 'b')}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p style={{fontSize:12, color:'var(--text-2)', margin:'12px 0 0', lineHeight:1.5}}>
            En rojo, la época con el resultado menos favorable. Las dos campañas no midieron las mismas fuentes
            ({secaPts.length.toLocaleString('es-CO')} mediciones en época seca y {humPts.length.toLocaleString('es-CO')} en lluvias),
            así que la comparación es orientativa.
          </p>
        </div>
      </div>

      {/* Heatmap por municipio × variable */}
      <div className="card card-pad" style={{marginBottom:16}}>
        <SecTitle title="Matriz fisicoquímica por municipio"
                  sub="PROMEDIOS"
                  right={<HeatmapLeyenda />} />
        <Heatmap
          rows={muniRows}
          cols={[
            { key:'phSeca', label:'pH (Seca)'   },
            { key:'phHum',  label:'pH (Lluvias)' },
            { key:'cond',   label:'Cond. µS/cm' },
            { key:'sal',    label:'Sal. mS/cm'  },
            { key:'temp',   label:'Temp. °C'    },
            { key:'std',    label:'STD mg/L'    },
          ]}
          getValue={(r, c) => r[c.key]}
          nivel={nivelCelda}
          format={(v, c) => {
            if (c.key === 'cond' || c.key === 'std') return GJ.fmtMiles(v);
            if (c.key === 'temp') return GJ.fmtNum(v, 1);
            if (c.key === 'sal') return GJ.fmtNum(v, 2);
            return GJ.fmtNum(v, 2);
          }}
        />
      </div>
    </>
  );
}

window.PageTendencias = PageTendencias;
