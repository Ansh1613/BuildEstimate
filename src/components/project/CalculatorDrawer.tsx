import { useMemo, useState } from 'react';
import { Calculator as CalcIcon, Plus, X } from 'lucide-react';
import type { BOQItem, Rate } from '../../types';
import { CALCULATORS, MIX_RATIOS, concreteMix, toBOQItems, type CalcLine } from '../../lib/takeoff';
import { matchRate } from '../../lib/rateMatch';
import { createId, money } from '../../lib/format';

interface Props { rates: Rate[]; onAdd: (items: BOQItem[]) => void; onClose: () => void; }

export default function CalculatorDrawer({ rates, onAdd, onClose }: Props) {
  const [id, setId] = useState(CALCULATORS[0].id);
  const calc = CALCULATORS.find(c => c.id === id)!;
  const [values, setValues] = useState<Record<string, Record<string, number>>>(() =>
    Object.fromEntries(CALCULATORS.map(c => [c.id, Object.fromEntries(c.inputs.map(i => [i.key, i.value]))])));
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [mixVolume, setMixVolume] = useState(1);
  const [mix, setMix] = useState<keyof typeof MIX_RATIOS>('M20 (1:1.5:3)');

  const lines = useMemo(() => calc.compute(values[id]), [calc, values, id]);
  const rateFor = (line: CalcLine) => matchRate(rates, line.rateKeys, line.unit)?.rate ?? 0;
  const chosen = lines.filter(line => !skipped.has(`${id}:${line.description}`));
  const materials = concreteMix(mixVolume, MIX_RATIOS[mix]);

  const set = (key: string, value: number) => setValues(current => ({ ...current, [id]: { ...current[id], [key]: value } }));
  const toggle = (line: CalcLine) => setSkipped(current => {
    const next = new Set(current); const key = `${id}:${line.description}`;
    next.has(key) ? next.delete(key) : next.add(key); return next;
  });

  return <div className="drawer-backdrop" onClick={onClose}>
    <aside className="drawer" onClick={e => e.stopPropagation()} role="dialog" aria-label="Quantity calculators">
      <div className="cardhead"><div><h2><CalcIcon size={16} style={{ verticalAlign: '-3px' }} /> Quantity calculators</h2><p>Enter dimensions, get quantities, add them to the BOQ.</p></div><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
      <div className="chips">{CALCULATORS.map(c => <button key={c.id} className={c.id === id ? 'chip active' : 'chip'} onClick={() => setId(c.id)}>{c.label}</button>)}</div>
      <p className="muted" style={{ marginBottom: 12 }}>{calc.hint}</p>
      <div className="form-grid">{calc.inputs.map(input => <label className="field" key={input.key}><span>{input.label} ({input.unit})</span>
        <input type="number" min={input.min ?? 0} step={input.step ?? 'any'} value={values[id][input.key]} onChange={e => set(input.key, Number(e.target.value))} /></label>)}</div>
      <div className="calc-lines">{lines.map(line => {
        const key = `${id}:${line.description}`; const rate = rateFor(line);
        return <label className={line.quantity > 0 ? 'calc-line' : 'calc-line off'} key={key}>
          <input type="checkbox" checked={!skipped.has(key) && line.quantity > 0} disabled={line.quantity <= 0} onChange={() => toggle(line)} />
          <div className="grow"><b>{line.description}</b><span>{line.category} · {rate ? `${money(rate)}/${line.unit} from saved rates` : 'no matching saved rate (rate 0)'}</span></div>
          <strong>{line.quantity.toLocaleString('en-IN')} {line.unit}</strong></label>;
      })}</div>
      <button className="primary" disabled={!chosen.some(l => l.quantity > 0)} onClick={() => { onAdd(toBOQItems(chosen, rateFor, createId)); onClose(); }}><Plus size={15} /> Add {chosen.filter(l => l.quantity > 0).length} line(s) to BOQ</button>

      <div className="mixbox"><h3>Concrete mix materials</h3>
        <div className="form-grid"><label className="field"><span>Concrete volume (m³)</span><input type="number" min="0" value={mixVolume} onChange={e => setMixVolume(Number(e.target.value))} /></label>
          <label className="field"><span>Grade</span><select value={mix} onChange={e => setMix(e.target.value as keyof typeof MIX_RATIOS)}>{Object.keys(MIX_RATIOS).map(k => <option key={k}>{k}</option>)}</select></label></div>
        <div className="mixresult"><div><small>Cement</small><b>{materials.cementBags} bags</b></div><div><small>Sand</small><b>{materials.sandM3} m³</b></div><div><small>Aggregate</small><b>{materials.aggregateM3} m³</b></div></div>
        <p className="muted">Uses a 1.54 dry-volume factor and 50 kg bags. For reference only.</p></div>
    </aside>
  </div>;
}
