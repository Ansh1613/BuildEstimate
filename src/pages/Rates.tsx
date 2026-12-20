import { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { Rate } from '../types';
import { Empty } from '../components/common';
import { money } from '../lib/format';

interface Props { rates: Rate[]; onAdd: () => Promise<void>; onChange: (rate: Rate) => void; onDelete: (id: string) => Promise<void>; }

export default function Rates({ rates, onAdd, onChange, onDelete }: Props) {
  const [query, setQuery] = useState('');
  const filtered = rates.filter(rate => `${rate.name} ${rate.category} ${rate.unit}`.toLowerCase().includes(query.toLowerCase()));
  return <section className="content">
    <div className="toolbar"><div><h2>Rate database</h2><p>Demo rates for materials and labour. Replace with verified local rates.</p></div><button className="primary" onClick={onAdd}><Plus size={17} /> Add rate</button></div>
    <div className="card"><div className="boq-toolbar"><div className="search compact"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search materials or labour..." /></div><span className="muted">{rates.length} rates</span></div>
      <table><thead><tr><th>Name</th><th>Category</th><th>Unit</th><th>Rate</th><th /></tr></thead><tbody>{filtered.map(rate => <tr key={rate.id}><td><input value={rate.name} onChange={e => onChange({ ...rate, name: e.target.value })} /></td><td><select value={rate.category} onChange={e => onChange({ ...rate, category: e.target.value as Rate['category'] })}><option>Material</option><option>Labour</option></select></td><td><input className="short" value={rate.unit} onChange={e => onChange({ ...rate, unit: e.target.value })} /></td><td><input type="number" min="0" value={rate.rate} onChange={e => onChange({ ...rate, rate: Math.max(0, Number(e.target.value)) })} /></td><td><button className="icon-btn danger" title={`Delete ${rate.name}`} onClick={() => onDelete(rate.id)}><Trash2 size={16} /></button></td></tr>)}</tbody></table>
      {!filtered.length && <Empty text="No rates match your search." />}
    </div>
  </section>;
}
