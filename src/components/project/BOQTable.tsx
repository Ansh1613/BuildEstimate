import { useState } from 'react';
import { ArrowDown, ArrowUp, Calculator, Copy, Flag, Plus, Search, Trash2 } from 'lucide-react';
import type { BOQItem, Finding, Project, Rate } from '../../types';
import { BOQ_CATEGORIES, BOQ_UNITS } from '../../lib/constants';
import { createId } from '../../lib/format';
import { money } from '../../lib/format';
import { Empty } from '../common';
import { exportProjectExcel } from '../../services/exports';
import CalculatorDrawer from './CalculatorDrawer';

interface Props { project: Project; rates: Rate[]; onUpdate: (project: Project) => void; overhead: number; profit: number; discount: number; tax: number; direct: number; flags: Record<string, Finding[]>; }

export default function BOQTable({ project, rates, onUpdate, overhead, profit, discount, tax, direct, flags }: Props) {
  const [query, setQuery] = useState('');
  const [showCalc, setShowCalc] = useState(false);
  const rank = { high: 0, medium: 1, low: 2 } as const;
  const worst = (id: string) => (flags[id] || []).map(f => f.severity).sort((a, b) => rank[a] - rank[b])[0] || '';
  const visibleItems = project.boq.filter(item => `${item.category} ${item.description} ${item.unit}`.toLowerCase().includes(query.toLowerCase()));

  const updateItem = (item: BOQItem) => onUpdate({ ...project, boq: project.boq.map(current => current.id === item.id ? item : current) });
  const addItem = () => onUpdate({ ...project, boq: [...project.boq, { id: createId(), category: 'Concrete', description: 'New BOQ item', unit: 'm³', quantity: 1, rate: 0 }] });
  const deleteItem = (id: string) => onUpdate({ ...project, boq: project.boq.filter(item => item.id !== id) });
  const duplicateItem = (item: BOQItem) => {
    const copy = { ...item, id: createId(), description: `${item.description} (copy)` };
    const index = project.boq.findIndex(current => current.id === item.id);
    const boq = [...project.boq];
    boq.splice(index + 1, 0, copy);
    onUpdate({ ...project, boq });
  };
  const moveItem = (id: string, direction: -1 | 1) => {
    const index = project.boq.findIndex(item => item.id === id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= project.boq.length) return;
    const boq = [...project.boq];
    [boq[index], boq[next]] = [boq[next], boq[index]];
    onUpdate({ ...project, boq });
  };
  const chooseRate = (item: BOQItem, rateId: string) => {
    const rate = rates.find(current => current.id === rateId);
    if (!rate) return;
    updateItem({ ...item, description: item.description === 'New BOQ item' ? rate.name : item.description, unit: rate.unit, rate: rate.rate, category: rate.category === 'Labour' ? 'Labour' : item.category });
  };

  return <div className="card"><div className="cardhead"><div><h2>Bill of Quantities</h2><p>Quantity × rate = amount. Select a saved rate or edit values directly.</p></div><div className="button-row"><button className="secondary" disabled={!project.boq.length} onClick={() => exportProjectExcel(project, overhead, profit, discount, tax)}>Export Excel</button><button className="secondary" onClick={() => setShowCalc(true)}><Calculator size={15} /> Calculators</button><button className="primary" onClick={addItem}><Plus size={17} /> Add item</button></div></div>
    <div className="boq-toolbar"><div className="search compact"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search BOQ items..." /></div><span className="muted">{project.boq.length} item{project.boq.length === 1 ? '' : 's'}</span></div>
    <div className="table-wrap"><table><thead><tr><th>#</th><th>Category</th><th>Description</th><th>Unit</th><th>Quantity</th><th>Rate</th><th>Amount</th><th>Actions</th></tr></thead><tbody>{visibleItems.map(item => <tr key={item.id} className={worst(item.id) ? `flag-${worst(item.id)}` : undefined}><td>{project.boq.findIndex(current => current.id === item.id) + 1}{flags[item.id] && <span className={`rowflag ${worst(item.id)}`} title={flags[item.id].map(f => `${f.title}: ${f.detail}`).join('\n')}><Flag size={12} /></span>}</td><td><select value={item.category} onChange={e => updateItem({ ...item, category: e.target.value })}>{BOQ_CATEGORIES.map(category => <option key={category}>{category}</option>)}</select></td><td><input value={item.description} onChange={e => updateItem({ ...item, description: e.target.value })} /><select className="rate-select" value="" onChange={e => chooseRate(item, e.target.value)}><option value="">Use saved rate…</option>{rates.map(rate => <option key={rate.id} value={rate.id}>{rate.name} · {money(rate.rate)}/{rate.unit}</option>)}</select></td><td><select className="short" value={item.unit} onChange={e => updateItem({ ...item, unit: e.target.value })}>{BOQ_UNITS.map(unit => <option key={unit}>{unit}</option>)}</select></td><td><input type="number" min="0" value={item.quantity} onChange={e => updateItem({ ...item, quantity: Math.max(0, Number(e.target.value)) })} /></td><td><input type="number" min="0" value={item.rate} onChange={e => updateItem({ ...item, rate: Math.max(0, Number(e.target.value)) })} /></td><td><b>{money(item.quantity * item.rate)}</b></td><td><div className="row-actions"><button title="Move up" className="icon-btn" onClick={() => moveItem(item.id, -1)}><ArrowUp size={15} /></button><button title="Move down" className="icon-btn" onClick={() => moveItem(item.id, 1)}><ArrowDown size={15} /></button><button title="Duplicate" className="icon-btn" onClick={() => duplicateItem(item)}><Copy size={15} /></button><button title="Delete" className="icon-btn danger" onClick={() => deleteItem(item.id)}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table>{!visibleItems.length && <Empty text={project.boq.length ? 'No BOQ items match your search.' : 'No BOQ items yet. Add your first item to start the estimate.'} />}</div>
    <div className="table-total"><span>Direct cost</span><strong>{money(direct)}</strong></div>
    {showCalc && <CalculatorDrawer rates={rates} onClose={() => setShowCalc(false)} onAdd={items => onUpdate({ ...project, boq: [...project.boq, ...items] })} />}
  </div>;
}
