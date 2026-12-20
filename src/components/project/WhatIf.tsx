import { useMemo, useState } from 'react';
import { Loader2, RotateCcw, Sparkles } from 'lucide-react';
import type { Project } from '../../types';
import { applyScenario, tornado, totalOf, type Pct } from '../../lib/scenario';
import { monteCarlo, probabilityWithin } from '../../lib/risk';
import { itemAmount } from '../../lib/calculations';
import { apiJson } from '../../services/api';
import { money } from '../../lib/format';
import Markdown from '../Markdown';

interface Props { project: Project; pct: Pct; grandTotal: number; }

const crore = (v: number) => (Math.abs(v) >= 1e7 ? `₹${(v / 1e7).toFixed(2)} Cr` : Math.abs(v) >= 1e5 ? `₹${(v / 1e5).toFixed(2)} L` : money(v));
const signed = (v: number) => `${v >= 0 ? '+' : '−'}${crore(Math.abs(v))}`;

export default function WhatIf({ project, pct, grandTotal }: Props) {
  const categories = useMemo(() => [...new Set(project.boq.map(i => i.category))], [project.boq]);
  const [rateChange, setRateChange] = useState<Record<string, number>>({});
  const [quantityChange, setQuantityChange] = useState(0);
  const [aiText, setAiText] = useState(''); const [aiBusy, setAiBusy] = useState(false); const [aiError, setAiError] = useState('');

  const scenarioTotal = useMemo(() => totalOf(applyScenario(project.boq, { rateChange, quantityChange }), pct), [project.boq, rateChange, quantityChange, pct]);
  const delta = scenarioTotal - grandTotal;
  const changed = quantityChange !== 0 || Object.values(rateChange).some(v => v !== 0);
  const rows = useMemo(() => tornado(project.boq, pct, 10), [project.boq, pct]);

  if (!project.boq.length) return <div className="card"><div className="empty">Add BOQ items to explore scenarios and risk.</div></div>;

  const explain = async () => {
    setAiBusy(true); setAiError(''); setAiText('');
    const changes = categories.filter(c => rateChange[c]).map(c => `${c} rates ${rateChange[c] > 0 ? '+' : ''}${rateChange[c]}%`);
    if (quantityChange) changes.push(`all quantities ${quantityChange > 0 ? '+' : ''}${quantityChange}% (e.g. built-up area change)`);
    const text = `Scenario applied: ${changes.join('; ')}. Grand total changes from ${Math.round(grandTotal)} to ${Math.round(scenarioTotal)} (${delta >= 0 ? '+' : ''}${Math.round(delta)}). Explain briefly what drives this change and what to double-check.`;
    try {
      const data = await apiJson<{ text: string }>('/ai', { method: 'POST', body: JSON.stringify({ action: 'scenario', text, project, estimate: { grandTotal, scenarioTotal } }) });
      setAiText(data.text);
    } catch (e) { setAiError(e instanceof Error ? e.message : 'AI request failed.'); }
    finally { setAiBusy(false); }
  };

  return <div className="whatif">
    <div className="card">
      <div className="cardhead"><div><h2>Scenario explorer</h2><p>Drag a slider and the estimate recalculates instantly with your own engine — no AI involved.</p></div>
        <button className="secondary" disabled={!changed} onClick={() => { setRateChange({}); setQuantityChange(0); setAiText(''); }}><RotateCcw size={14} /> Reset</button></div>
      <div className="scenario-grid">
        <div className="sliders">
          <Slider label="Quantities / built-up area" value={quantityChange} onChange={setQuantityChange} min={-30} max={30} />
          {categories.map(c => <Slider key={c} label={`${c} rates`} sub={money(project.boq.filter(i => i.category === c).reduce((s, i) => s + itemAmount(i), 0))} value={rateChange[c] || 0} onChange={v => setRateChange(r => ({ ...r, [c]: v }))} min={-30} max={30} />)}
        </div>
        <div className="scenario-result">
          <small>Current estimate</small><b>{money(grandTotal)}</b>
          <small>Scenario estimate</small><strong>{money(scenarioTotal)}</strong>
          <div className={delta > 0.5 ? 'delta up' : delta < -0.5 ? 'delta down' : 'delta'}>{changed ? `${signed(delta)} (${grandTotal ? (delta / grandTotal * 100).toFixed(1) : '0.0'}%)` : 'No change'}</div>
          <button className="secondary" disabled={!changed || aiBusy} onClick={explain}>{aiBusy ? <Loader2 className="spin" size={14} /> : <Sparkles size={14} />} Explain with AI</button>
        </div>
      </div>
      {aiError && <div className="ai-error" style={{ marginTop: 12 }}>{aiError}</div>}
      {aiText && <div className="ai-result"><Markdown text={aiText} /></div>}
    </div>

    <div className="card">
      <div className="cardhead"><div><h2>What moves the price most?</h2><p>Change in grand total if one category's rate moves ±10%, others unchanged.</p></div>
        <div className="legend"><span><i className="sw down" />rate −10%</span><span><i className="sw up" />rate +10%</span></div></div>
      <Tornado rows={rows} />
    </div>

    <RiskCard project={project} pct={pct} grandTotal={grandTotal} />
  </div>;
}

function Slider({ label, sub, value, onChange, min, max }: { label: string; sub?: string; value: number; onChange: (v: number) => void; min: number; max: number }) {
  return <label className="slider"><div><span>{label}{sub && <em> · {sub}</em>}</span><b className={value > 0 ? 'up' : value < 0 ? 'down' : ''}>{value > 0 ? '+' : ''}{value}%</b></div>
    <input type="range" min={min} max={max} step={1} value={value} onChange={e => onChange(Number(e.target.value))} aria-label={label} /></label>;
}

function Tornado({ rows }: { rows: ReturnType<typeof tornado> }) {
  if (!rows.length) return <div className="empty">Add rates to see sensitivity.</div>;
  const max = Math.max(...rows.map(r => Math.max(Math.abs(r.low), Math.abs(r.high))));
  const W = 640, labelW = 130, mid = labelW + (W - labelW) / 2, half = (W - labelW) / 2 - 62, rowH = 30, H = rows.length * rowH + 8;
  return <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Tornado chart of cost sensitivity by category">
    <line x1={mid} x2={mid} y1={0} y2={H} className="axis" />
    {rows.map((r, i) => {
      const y = i * rowH + 6, lw = Math.abs(r.low) / max * half, hw = Math.abs(r.high) / max * half;
      return <g key={r.category}>
        <title>{`${r.category}: ${signed(r.low)} at −10%, ${signed(r.high)} at +10%`}</title>
        <text x={labelW - 10} y={y + 13} textAnchor="end" className="lbl">{r.category}</text>
        <rect x={mid - lw} y={y} width={Math.max(lw, 1)} height={18} rx={3} className="bar down" />
        <rect x={mid} y={y} width={Math.max(hw, 1)} height={18} rx={3} className="bar up" />
        <text x={mid - lw - 6} y={y + 13} textAnchor="end" className="val">{signed(r.low)}</text>
        <text x={mid + hw + 6} y={y + 13} className="val">{signed(r.high)}</text>
      </g>;
    })}
  </svg>;
}

function RiskCard({ project, pct, grandTotal }: { project: Project; pct: Pct; grandTotal: number }) {
  const [scale, setScale] = useState(1);
  const [budget, setBudget] = useState(0);
  const result = useMemo(() => monteCarlo(project.boq, pct, { scale }), [project.boq, pct, scale]);
  if (!result) return null;
  const target = budget > 0 ? budget : Math.round(grandTotal);
  const prob = probabilityWithin(result.sorted, target);
  const W = 640, H = 190, padL = 10, padR = 10, top = 22, bottom = 26, plotW = W - padL - padR, plotH = H - top - bottom;
  const maxCount = Math.max(...result.histogram.map(h => h.count));
  const x = (v: number) => padL + (result.max === result.min ? plotW / 2 : (v - result.min) / (result.max - result.min) * plotW);
  const bw = plotW / result.histogram.length;
  const marks = [{ v: result.base, label: 'Estimate' }, { v: result.p50, label: 'P50' }, { v: result.p90, label: 'P90' }];

  return <div className="card">
    <div className="cardhead"><div><h2>Cost risk (Monte Carlo)</h2><p>2,000 simulated outcomes: each category's rate varies randomly (skewed towards overruns). Uncertainty ranges are indicative, not market data.</p></div></div>
    <div className="risk-stats">
      <div><small>Estimate</small><b>{crore(result.base)}</b></div>
      <div><small>P50 — even odds</small><b>{crore(result.p50)}</b></div>
      <div><small>P90 — safe budget</small><b>{crore(result.p90)}</b></div>
      <div><small>Suggested contingency</small><b>{crore(Math.max(0, result.p90 - result.base))}<em> · {result.base ? (Math.max(0, result.p90 - result.base) / result.base * 100).toFixed(1) : '0'}%</em></b></div>
    </div>
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Histogram of simulated total cost">
      {result.histogram.map((h, i) => {
        const bh = h.count / maxCount * plotH;
        return <rect key={i} x={padL + i * bw + 1} y={top + plotH - bh} width={Math.max(bw - 2, 1)} height={bh} rx={2} className={h.to <= result.p90 ? 'bar up' : 'bar muted'}>
          <title>{`${crore(h.from)} – ${crore(h.to)}: ${(h.count / result.sorted.length * 100).toFixed(1)}% of runs`}</title></rect>;
      })}
      <line x1={padL} x2={W - padR} y1={top + plotH} y2={top + plotH} className="axis" />
      {marks.map((m, i) => <g key={m.label}><line x1={x(m.v)} x2={x(m.v)} y1={top - 4} y2={top + plotH} className="marker" />
        <text x={x(m.v)} y={12 + (i % 2) * 0} textAnchor={m.label === 'P90' ? 'start' : m.label === 'Estimate' ? 'end' : 'middle'} dx={m.label === 'P90' ? 4 : m.label === 'Estimate' ? -4 : 0} className="lbl">{m.label}</text></g>)}
      <text x={padL} y={H - 6} className="val">{crore(result.min)}</text><text x={W - padR} y={H - 6} textAnchor="end" className="val">{crore(result.max)}</text>
    </svg>
    <div className="risk-controls">
      <label className="slider"><div><span>Uncertainty level</span><b>{scale.toFixed(1)}×</b></div><input type="range" min={0.5} max={2} step={0.1} value={scale} onChange={e => setScale(Number(e.target.value))} aria-label="Uncertainty multiplier" /></label>
      <label className="field"><span>Is this budget enough? (₹)</span><input type="number" min="0" placeholder={String(Math.round(grandTotal))} value={budget || ''} onChange={e => setBudget(Number(e.target.value))} /></label>
      <div className="prob"><small>Chance cost stays within {crore(target)}</small><b className={prob >= 0.9 ? 'ok' : prob >= 0.5 ? '' : 'warn'}>{Math.round(prob * 100)}%</b></div>
    </div>
  </div>;
}
