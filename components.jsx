// Shared UI components for Guajiragua

const { useState, useMemo, useEffect, useRef } = React;

// ── Top Navigation ───────────────────────────────────────────────
// Las unidades conservan su forma (µS/cm, mS/cm, mg/L) aunque el texto que las
// contiene se muestre en mayúsculas: "MS/CM" se leería como otra unidad.
const UNIDADES_RE = /(µS\/cm|mS\/cm|mg\/L)/;
function conMu(text) {
  if (typeof text !== 'string' || !UNIDADES_RE.test(text)) return text;
  return text.split(UNIDADES_RE).map((parte, i) => i % 2 ? <span key={i} className="mu">{parte}</span> : parte);
}
window.conMu = conMu;

// ── Rutas: cada sección tiene su propia dirección ────────────────────────────
window.GJ_RUTAS = {
  inicio:  { hash: '#/',               titulo: 'Guajiragua · Calidad del agua en La Guajira' },
  fisico:  { hash: '#/fisicoquimica',  titulo: 'Información fisicoquímica · Guajiragua' },
  tend:    { hash: '#/tendencias',     titulo: 'Análisis de tendencias · Guajiragua' },
  alertas: { hash: '#/alertas',        titulo: 'Alertas · Guajiragua' },
  admin:   { hash: '#/administracion', titulo: 'Administración · Guajiragua' },
};

// Escritorio: el nombre a la izquierda y las secciones a la derecha, con
// "Inicio" como una sección más. Celular: el nombre arriba y las cinco secciones
// con nombres cortos debajo, todas visibles (antes la fila se deslizaba y
// Alertas y Administración quedaban ocultas sin ninguna pista).
function TopNav({ page, sobreHero }) {
  const items = [
    { id: 'inicio',  label: 'Inicio',                    corto: 'Inicio' },
    { id: 'fisico',  label: 'Información fisicoquímica', corto: 'Datos' },
    { id: 'tend',    label: 'Análisis de tendencias',    corto: 'Tendencias' },
    { id: 'alertas', label: 'Alertas',                   corto: 'Alertas' },
    { id: 'admin',   label: 'Administración',            corto: 'Admin' },
  ];
  const ruta = id => (window.GJ_RUTAS[id] || window.GJ_RUTAS.inicio).hash;

  return (
    <nav className={'topnav' + (sobreHero ? ' sobre-hero' : '')} aria-label="Secciones">
      <a href={ruta('inicio')} className="brand" aria-label="Guajiragua, inicio">
        <div className="brand-mark">
          <img className="brand-logo" src="logo.svg" alt="Guajiragua" width="100" height="22" />
        </div>
      </a>
      <div className="nav-links">
        {items.map(n => (
          <a key={n.id} href={ruta(n.id)}
             className={'nav-item' + (page === n.id ? ' active' : '')}
             aria-current={page === n.id ? 'page' : undefined}>
            <span className="lbl-largo" data-texto={n.label}>{n.label}</span>
            <span className="lbl-corto" aria-hidden="true" data-texto={n.corto}>{n.corto}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}

// ── Page Head ────────────────────────────────────────────────────
function AvisoDatos({ children }) {
  return (
    <aside className="aviso-datos" aria-label="Aviso sobre los datos">
      <b>{GJ.AVISO_DATOS.titulo}.</b> {GJ.AVISO_DATOS.texto}{children}
    </aside>
  );
}

function PageHead({ crumb, title, right }) {
  return (
    <div className="page-head">
      <div>
        <div className="crumb">{crumb}</div>
        <h1>{title}</h1>
      </div>
      <div className="meta">{right}</div>
    </div>
  );
}

// ── Section title bar ────────────────────────────────────────────
function SecTitle({ title, sub, right }) {
  return (
    <div className="sec-title">
      <div className="flex center" style={{gap:12}}>
        <h3>{title}</h3>
        {sub && <span className="sub">{sub}</span>}
      </div>
      <div>{right}</div>
    </div>
  );
}

// ── KPI Card ─────────────────────────────────────────────────────
// subirEsMalo: en indicadores como puntos críticos o deterioro, una subida se
// muestra en rojo y una bajada en verde (la flecha sigue indicando la dirección).
function KpiCard({ label, value, unit, delta, deltaLabel, sparkData, color, subirEsMalo }) {
  const bueno = delta == null || delta === 0 ? null : (delta > 0) !== !!subirEsMalo;
  const stroke = color || '#111111';
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value tabular">
        {value}
        {unit && <span className="kpi-unit">{conMu(unit)}</span>}
      </div>
      {sparkData && <Spark data={sparkData} stroke={stroke} />}
      <div className="kpi-foot">
        {delta != null && (
          <span className={'delta ' + (bueno === null ? 'flat' : bueno ? 'up' : 'down')}>
            {delta > 0 ? '▲' : delta < 0 ? '▼' : '—'} {GJ.fmtNum(Math.abs(delta)) + '%'}
          </span>
        )}
        {deltaLabel && <span>{deltaLabel}</span>}
      </div>
    </div>
  );
}

// ── Sparkline ────────────────────────────────────────────────────
function Spark({ data, stroke = '#111111', height = 28, fill = false }) {
  if (!data || !data.length) return null;
  const w = 240, h = height, pad = 2;
  const vals = data.filter(v => v != null);
  const min = Math.min(...vals), max = Math.max(...vals);
  const range = max - min || 1;
  const step = (w - pad*2) / (data.length - 1);
  const pts = data.map((v, i) => {
    if (v == null) return null;
    const x = pad + i * step;
    const y = pad + (1 - (v - min) / range) * (h - pad*2);
    return [x, y];
  }).filter(Boolean);
  const d = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const area = d + ` L ${pts[pts.length-1][0]},${h} L ${pts[0][0]},${h} Z`;
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      {fill && <path d={area} fill={stroke} opacity="0.12" />}
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.2" />
    </svg>
  );
}

// ── Chip ─────────────────────────────────────────────────────────
function Chip({ active, onClick, children, dot }) {
  return (
    <button className={'chip' + (active ? ' active' : '')} onClick={onClick} aria-pressed={!!active}>
      {dot && <span className="dot" style={{background: dot}} />}
      {children}
    </button>
  );
}

// ── Segmented tabs ───────────────────────────────────────────────
function Seg({ options, value, onChange }) {
  return (
    <div className="seg">
      {options.map(o => (
        <button key={o.value || o}
          className={value === (o.value || o) ? 'on' : ''}
          aria-pressed={value === (o.value || o)}
          onClick={() => onChange(o.value || o)}>
          {o.label || o}
        </button>
      ))}
    </div>
  );
}

// ── Status pill ──────────────────────────────────────────────────
function StatusPill({ estado }) {
  const map = { 'Apta':'good', 'Precaución':'warn', 'Crítico':'bad' };
  const c = map[estado] || 'neut';
  return <span className={'pill ' + c}>{estado}</span>;
}

// ── Distribution stacked bar (Apta / Precaución / Crítico) ───────
function StackBar({ apta, precaucion, critico, height = 12 }) {
  const total = apta + precaucion + critico;
  if (total === 0) return (
    <div style={{display:'flex', width:'100%', height, borderRadius:2, background:'rgba(0,0,0,0.05)', alignItems:'center', justifyContent:'center'}}>
      <span className="mono" style={{fontSize:9, color:'var(--text-3)', letterSpacing:'0.1em'}}>SIN DATOS</span>
    </div>
  );
  const a = (apta / total) * 100;
  const b = (precaucion / total) * 100;
  const c = (critico / total) * 100;
  return (
    <div style={{display:'flex', width:'100%', height, borderRadius:2, overflow:'hidden', background:'rgba(0,0,0,0.05)'}}>
      <div style={{width: a + '%', background: '#2E7D4F'}} />
      <div style={{width: b + '%', background: '#D9822B'}} />
      <div style={{width: c + '%', background: '#C0392B'}} />
    </div>
  );
}

// ── Horizontal grouped bars (per municipio) ──────────────────────
function MuniBars({ rows, valueKey = 'ph', max, format = v => v, color = '#111111', selectedId, onSelect }) {
  const m = max || Math.max(...rows.map(r => r[valueKey]));
  return (
    <div style={{display:'flex', flexDirection:'column', gap:6}}>
      {rows.map(r => {
        const w = (r[valueKey] / m) * 100;
        const sel = selectedId && r.id === selectedId;
        return (
          <div key={r.id}
            onClick={() => onSelect && onSelect(sel ? null : r.id)}
            style={{
              display:'grid', gridTemplateColumns:'88px 1fr 56px', alignItems:'center', gap:12,
              padding: sel ? '4px 6px' : '2px 0',
              background: sel ? 'rgba(0,0,0,0.05)' : 'transparent',
              borderRadius: sel ? 3 : 0,
              borderLeft: sel ? '2px solid ' + color : '2px solid transparent',
              transition: 'all .15s ease',
              cursor: onSelect ? 'pointer' : 'default',
            }}>
            <span className="mono" style={{fontSize:11, color: sel ? 'var(--text)' : 'var(--text-2)', fontWeight: sel ? 500 : 400}}>{r.name}</span>
            <div style={{height:6, background:'rgba(0,0,0,0.06)', borderRadius:1, overflow:'hidden'}}>
              <div style={{width: w + '%', height:'100%', background: color, opacity: sel ? 1 : 0.72, transition:'opacity .15s ease'}} />
            </div>
            <span className="mono tabular" style={{fontSize:11, color: sel ? 'var(--text)' : 'var(--text-2)', textAlign:'right', fontWeight: sel ? 500 : 400}}>{format(r[valueKey])}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Histogram (pH distribution) ──────────────────────────────────
function Histogram({ data, bins = 14, min = 5.5, max = 9.5, color = '#111111', height = 180, refLines = [] }) {
  if (!data || data.length === 0) return (
    <div style={{height, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'rgba(0,0,0,0.02)', borderRadius:2, gap:10}}>
      <span className="mono" style={{fontSize:10, color:'var(--text-3)', letterSpacing:'0.12em', textTransform:'uppercase'}}>Sin datos para el filtro actual</span>
      <span style={{fontSize:12, color:'var(--text-3)'}}>Cambia el tipo de captación, época o estado</span>
    </div>
  );
  const buckets = new Array(bins).fill(0);
  const step = (max - min) / bins;
  data.forEach(v => {
    const i = Math.max(0, Math.min(bins - 1, Math.floor((v - min) / step)));
    buckets[i]++;
  });
  const peak = Math.max(...buckets) || 1;
  return (
    <div>
      <div style={{display:'flex', alignItems:'flex-end', gap:3, height, padding:'0 2px'}}>
        {buckets.map((c, i) => {
          const h = (c / peak) * (height - 12);
          const mid = min + (i + 0.5) * step;
          const inSafe = mid >= 6.5 && mid <= 8.5;
          const critico = mid < 6.0 || mid > 9.0;
          return (
            <div key={i} style={{flex:1, display:'flex', flexDirection:'column', justifyContent:'flex-end', height:'100%'}}>
              <div title={`pH ≈ ${GJ.fmtNum(mid, 2)} · ${c} pts`}
                   style={{
                     height: Math.max(2, h),
                     background: inSafe ? color : critico ? '#C0392B' : '#D9822B',
                   }} />
            </div>
          );
        })}
      </div>
      <div className="mono" style={{display:'flex', justifyContent:'space-between', marginTop:6, fontSize:10, color:'var(--text-3)'}}>
        <span>pH {GJ.fmtNum(min, 1)}</span>
        <span>rango normal 6,5–8,5</span>
        <span>pH {GJ.fmtNum(max, 1)}</span>
      </div>
    </div>
  );
}

// ── Heatmap (municipio × variable) ───────────────────────────────
function useIsMobile(breakpoint = 780) {
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setW(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return w <= breakpoint;
}

// Cada celda se colorea con la misma regla de calidad del resto de la app:
// sin color = dentro de lo normal, ocre = precaución, rojo = crítico.
// nivel(v, col) devuelve 'warn', 'crit' o null. Un valor ausente se muestra "—".
const HM_ESTILO = {
  ok:   { background: 'var(--surface-2)', color: 'var(--text)',  border: '1px solid var(--border)' },
  warn: { background: '#FBEEDF',          color: '#A85A12',      border: '1px solid #FBEEDF' },
  crit: { background: '#F7E0DD',          color: '#A8281C',      border: '1px solid #F7E0DD', fontWeight: 600 },
  nd:   { background: 'transparent',      color: 'var(--text-3)', border: '1px dashed var(--border-2)' },
};
function HeatmapLeyenda() {
  const sw = st => <span className="sw" style={{ background: st.background, border: st.border }} />;
  return (
    <div className="legend">
      <span>{sw(HM_ESTILO.ok)}Normal</span>
      <span>{sw(HM_ESTILO.warn)}Precaución</span>
      <span>{sw(HM_ESTILO.crit)}Crítico</span>
      <span>{sw(HM_ESTILO.nd)}Sin medición</span>
    </div>
  );
}
window.HeatmapLeyenda = HeatmapLeyenda;

function Heatmap({ rows, cols, getValue, format = v => v, nivel = () => null }) {
  const isMobile = useIsMobile();
  const estilo = (v, c) => v == null ? HM_ESTILO.nd : HM_ESTILO[nivel(v, c) || 'ok'];
  const texto  = (v, c) => v == null ? '—' : format(v, c);
  const titulo = (r, c, v) => `${r.name} · ${c.label}: ${v == null ? 'sin medición' : format(v, c)}`;
  const shortLabel = (label) => label
    .replace(' (Seca)', ' S').replace(' (Lluvias)', ' L')
    .replace('Cond. µS/cm', 'Cond').replace('Sal. mS/cm', 'Sal')
    .replace('Temp. °C', 'Temp').replace('STD mg/L', 'STD');

  // ── Celular: una tarjeta por municipio ─────────────
  if (isMobile) {
    return (
      <div style={{display:'flex', flexDirection:'column', gap:10}}>
        {rows.map(r => (
          <div key={r.id} style={{border:'1px solid var(--border)', borderRadius:4, overflow:'hidden'}}>
            <div style={{
              padding:'7px 12px', background:'var(--bg-2)',
              borderBottom:'1px solid var(--border)',
              display:'flex', justifyContent:'space-between', alignItems:'center',
            }}>
              <span style={{fontSize:13, fontWeight:500, color:'var(--text)'}}>{r.name}</span>
              <span className="mono" style={{fontSize:9, color:'var(--text-3)', letterSpacing:'0.1em'}}>
                {r.zona?.toUpperCase()} GUAJIRA
              </span>
            </div>
            <div style={{display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:4, padding:4}}>
              {cols.map(c => {
                const v = getValue(r, c);
                return (
                  <div key={c.key} title={titulo(r, c, v)} style={{
                    ...estilo(v, c), padding:'10px 4px', textAlign:'center', borderRadius:2,
                  }}>
                    <div className="mono tabular" style={{fontSize:13, fontWeight:500, lineHeight:1}}>
                      {texto(v, c)}
                    </div>
                    <div style={{fontSize:9, marginTop:4, opacity:0.75, fontFamily:'inherit'}}>
                      {shortLabel(c.label)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ── Escritorio: tabla ──────────────────────────────────────
  return (
    <table className="tbl" style={{tableLayout:'fixed'}}>
      <thead>
        <tr>
          <th style={{width:140}}>Municipio</th>
          {cols.map(c => <th key={c.key} style={{textAlign:'center'}}>{conMu(c.label)}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.id}>
            <td>
              <div style={{fontSize:12, color:'var(--text)'}}>{r.name}</div>
              <div className="mono" style={{fontSize:10, color:'var(--text-3)'}}>{r.zona} Guajira</div>
            </td>
            {cols.map(c => {
              const v = getValue(r, c);
              return (
                <td key={c.key} style={{textAlign:'center', padding:4}}>
                  <div title={titulo(r, c, v)} style={{
                    ...estilo(v, c),
                    padding: '10px 0',
                    fontFamily: 'JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace',
                    fontSize: 12,
                    borderRadius: 2,
                  }}>{texto(v, c)}</div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ── Alert row ────────────────────────────────────────────────────
function AlertRow({ a }) {
  return (
    <div className="alert-row">
      <div className={'sev-dot ' + a.sev} />
      <div className="body">
        <div>{a.body}</div>
        <small>{a.point || a.id} · {a.muni} · {a.code}</small>
      </div>
      <div className="stamp">{a.time}</div>
    </div>
  );
}

// ── Modal ────────────────────────────────────────────────────
function Modal({ title, crumb, children, onClose, size = 'md', footer }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={`modal modal-${size}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            {crumb && <div className="crumb" style={{marginBottom:3}}>{crumb}</div>}
            <h2>{title}</h2>
          </div>
          <button className="btn-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

// ── Toast stack ──────────────────────────────────────────────
function ToastStack() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    window.showToast = (msg, type = 'default') => {
      const id = Date.now() + Math.random();
      setToasts(prev => [...prev, { id, msg, type }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3600);
    };
    return () => { window.showToast = null; };
  }, []);

  if (!toasts.length) return null;
  return (
    <div className="toast-stack">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>
      ))}
    </div>
  );
}

Object.assign(window, {
  AvisoDatos,
  TopNav, PageHead, SecTitle, KpiCard, Spark, Chip, Seg, StatusPill,
  StackBar, MuniBars, Histogram, Heatmap, AlertRow,
  Modal, ToastStack,
});
