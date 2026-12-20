import { useCallback, useEffect, useMemo, useState } from 'react';
import { GitCompare, History, Loader2, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { Project, Snapshot } from '../../types';
import { apiJson } from '../../services/api';
import { diffBOQ, sameData } from '../../lib/versions';
import { money } from '../../lib/format';

interface Props { project: Project; grandTotal: number; onUpdate: (project: Project) => void; }

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const sign = (v: number) => `${v >= 0 ? '+' : '−'}${money(Math.abs(v))}`;

export default function Versions({ project, grandTotal, onUpdate }: Props) {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [compareId, setCompareId] = useState('');

  const load = useCallback(async () => {
    try { setSnapshots(await apiJson<Snapshot[]>(`/projects/${project.id}/snapshots`)); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load versions.'); }
  }, [project.id]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setBusy(true); setError('');
    try {
      // Edits autosave after a short debounce; wait so the saved version includes the latest changes.
      await new Promise(resolve => setTimeout(resolve, 800));
      const created = await apiJson<Snapshot>(`/projects/${project.id}/snapshots`, { method: 'POST', body: JSON.stringify({ label, total: grandTotal }) });
      setSnapshots(current => [created, ...current]); setLabel(''); setCompareId(created.id);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save version.'); }
    finally { setBusy(false); }
  };
  const remove = async (id: string) => {
    try { await apiJson(`/projects/${project.id}/snapshots/${id}`, { method: 'DELETE' }); setSnapshots(c => c.filter(s => s.id !== id)); if (compareId === id) setCompareId(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete version.'); }
  };
  const restore = (s: Snapshot) => {
    if (!window.confirm(`Restore "${s.label}"? The current BOQ and percentages will be replaced (save a version first if you want to keep them).`)) return;
    onUpdate({ ...project, boq: s.data.boq, overhead: s.data.overhead, profit: s.data.profit, discount: s.data.discount, tax: s.data.tax });
  };

  const selected = snapshots.find(s => s.id === compareId);
  const current = { boq: project.boq, overhead: project.overhead, profit: project.profit, discount: project.discount, tax: project.tax };
  const diff = useMemo(() => (selected ? diffBOQ(selected.data.boq, project.boq) : []), [selected, project.boq]);
  const pctChanges = selected ? (['overhead', 'profit', 'discount', 'tax'] as const).filter(k => selected.data[k] !== project[k]) : [];

  return <div className="versions">
    <div className="card">
      <div className="cardhead"><div><h2><History size={16} style={{ verticalAlign: '-3px' }} /> Estimate versions</h2><p>Save the BOQ and percentages at a point in time, then compare or roll back.</p></div></div>
      <div className="save-row"><input className="text-input" value={label} onChange={e => setLabel(e.target.value)} maxLength={80} placeholder="Label, e.g. “Client revision 2 — steel rate updated”" onKeyDown={e => e.key === 'Enter' && !busy && save()} />
        <button className="primary" disabled={busy} onClick={save}>{busy ? <Loader2 className="spin" size={15} /> : <Save size={15} />} Save version</button></div>
      {error && <div className="ai-error" style={{ marginTop: 12 }}>{error}</div>}
      {!snapshots.length ? <div className="empty">No versions yet. Save one before making big changes.</div> :
        <div className="vlist">{snapshots.map(s => {
          const delta = grandTotal - s.total;
          return <div className={s.id === compareId ? 'vrow active' : 'vrow'} key={s.id}>
            <div className="grow"><b>{s.label}</b><span>{when(s.createdAt)} · {s.data.boq?.length ?? 0} items{sameData(s.data, current) ? ' · matches current' : ''}</span></div>
            <div className="right"><b>{money(s.total)}</b><span className={delta > 0.5 ? 'up' : delta < -0.5 ? 'down' : ''}>{Math.abs(delta) > 0.5 ? `now ${sign(delta)}` : 'same as now'}</span></div>
            <button className="secondary" onClick={() => setCompareId(s.id === compareId ? '' : s.id)}><GitCompare size={14} /> {s.id === compareId ? 'Hide' : 'Compare'}</button>
            <button className="icon-btn" title="Restore this version" onClick={() => restore(s)}><RotateCcw size={15} /></button>
            <button className="icon-btn danger" title="Delete version" onClick={() => remove(s.id)}><Trash2 size={15} /></button>
          </div>;
        })}</div>}
    </div>

    {selected && <div className="card">
      <div className="cardhead"><div><h2>“{selected.label}” → current</h2><p>{money(selected.total)} → {money(grandTotal)} ({sign(grandTotal - selected.total)})</p></div></div>
      {pctChanges.length > 0 && <p className="muted" style={{ marginBottom: 12 }}>Percentage changes: {pctChanges.map(k => `${k} ${selected.data[k]}% → ${project[k]}%`).join(' · ')}</p>}
      {!diff.length && !pctChanges.length ? <div className="empty">No differences — the current estimate matches this version.</div> :
        <div className="table-wrap"><table><thead><tr><th>Change</th><th>Item</th><th>Before</th><th>After</th><th>Δ Amount</th></tr></thead><tbody>
          {diff.map(r => { const a = r.after, b = r.before, it = (a || b)!;
            return <tr key={r.key}><td><span className={`badge ${r.kind}`}>{r.kind}</span></td><td><b>{it.description}</b><small className="sub">{it.category}</small></td>
              <td>{b ? `${b.quantity} ${b.unit} × ${money(b.rate)}` : '—'}</td><td>{a ? `${a.quantity} ${a.unit} × ${money(a.rate)}` : '—'}</td>
              <td><b className={r.delta > 0 ? 'up' : 'down'}>{sign(r.delta)}</b></td></tr>; })}
        </tbody></table></div>}
    </div>}
  </div>;
}
