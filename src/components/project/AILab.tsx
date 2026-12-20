import { useState } from 'react';
import { AlertTriangle, Brain, Check, Eye, Loader2, MessageSquareText, Sparkles, Wand2, X } from 'lucide-react';
import type { BOQItem, Finding, Project } from '../../types';
import type { EstimateSummary } from '../../lib/calculations';
import { apiJson } from '../../services/api';
import { createId, money } from '../../lib/format';
import Markdown from '../Markdown';

interface Props {
  project: Project; estimate: EstimateSummary;
  findings: Finding[];                       // rule + AI findings, dismissed ones already removed
  onAiFindings: (findings: Finding[]) => void;
  onDismiss: (finding: Finding) => void;
  onUpdate: (project: Project) => void;
  onShowInBOQ: () => void;
}

interface Draft extends Omit<BOQItem, 'id'> { rateSource: 'library' | 'default'; rateName?: string; basis: string; }
interface BriefResult {
  source: 'gemini' | 'rules'; note: string; assumptions: string[];
  params: { floors: number; areaSqft: number; wall: string; quality: string; bathrooms: number; location: string };
  items: Draft[];
}
type TextAction = 'explain' | 'scenario';

const asError = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export default function AILab({ project, estimate, findings, onAiFindings, onDismiss, onUpdate, onShowInBOQ }: Props) {
  // --- Brief -> BOQ
  const [brief, setBrief] = useState('');
  const [busyBrief, setBusyBrief] = useState(false);
  const [briefError, setBriefError] = useState('');
  const [draft, setDraft] = useState<BriefResult | null>(null);
  const [picked, setPicked] = useState<boolean[]>([]);

  const generate = async () => {
    setBusyBrief(true); setBriefError(''); setDraft(null);
    try {
      const data = await apiJson<BriefResult>('/ai/generate-boq', { method: 'POST', body: JSON.stringify({ text: brief }) });
      setDraft(data); setPicked(data.items.map(() => true));
    } catch (e) { setBriefError(asError(e, 'Could not generate a BOQ.')); }
    finally { setBusyBrief(false); }
  };
  const editDraft = (index: number, patch: Partial<Draft>) => setDraft(d => d && { ...d, items: d.items.map((it, i) => i === index ? { ...it, ...patch } : it) });
  const accept = (replace: boolean) => {
    if (!draft) return;
    if (replace && project.boq.length && !window.confirm(`Replace the ${project.boq.length} existing BOQ item(s) with the selected draft?`)) return;
    const added: BOQItem[] = draft.items.filter((_, i) => picked[i]).map(({ rateSource, rateName, basis, ...item }) => ({ ...item, id: createId() }));
    onUpdate({
      ...project, boq: replace ? added : [...project.boq, ...added],
      area: project.area > 0 ? project.area : draft.params.areaSqft,            // only fill blanks
      location: project.location || draft.params.location,
    });
    setDraft(null); setBrief('');
  };
  const draftTotal = draft ? draft.items.reduce((s, it, i) => s + (picked[i] ? it.quantity * it.rate : 0), 0) : 0;

  // --- AI review
  const [busyReview, setBusyReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const askReview = async () => {
    setBusyReview(true); setReviewError('');
    try {
      const data = await apiJson<{ findings: Finding[] }>('/ai/review', { method: 'POST', body: JSON.stringify({ project }) });
      onAiFindings(data.findings);
    } catch (e) { setReviewError(asError(e, 'AI review failed.')); }
    finally { setBusyReview(false); }
  };
  const applyFix = (f: Finding) => {
    if (!f.itemId || !f.fix) return;
    onUpdate({ ...project, boq: project.boq.map(it => it.id === f.itemId ? { ...it, ...f.fix!.patch } : it) });
  };

  // --- Free-text actions (explain / scenario)
  const [question, setQuestion] = useState('');
  const [busyText, setBusyText] = useState<TextAction | null>(null);
  const [textError, setTextError] = useState('');
  const [answer, setAnswer] = useState<{ kind: TextAction; text: string } | null>(null);
  const askText = async (kind: TextAction) => {
    setBusyText(kind); setTextError(''); setAnswer(null);
    try {
      const data = await apiJson<{ text: string }>('/ai', { method: 'POST', body: JSON.stringify({ action: kind, text: question, project, estimate }) });
      setAnswer({ kind, text: data.text });
    } catch (e) { setTextError(asError(e, 'AI request failed.')); }
    finally { setBusyText(null); }
  };

  return <div className="ai-lab">
    <div className="ai-hero card">
      <div><div className="eyebrow">AI-assisted engineering workspace</div><h2>BuildEstimate AI Lab</h2><p>The AI reads descriptions and explains results. Quantities come from transparent rules and totals from your deterministic estimation engine.</p></div>
      <div className="ai-badge"><Sparkles size={15} /> Gemini</div>
    </div>

    <div className="card">
      <div className="cardhead"><div><h2><Brain size={16} style={{ verticalAlign: '-3px' }} /> Brief → draft BOQ</h2><p>Describe the project. The AI extracts parameters; rules generate quantities; your saved rates fill the prices.</p></div></div>
      <textarea className="ai-textarea" value={brief} onChange={e => setBrief(e.target.value)} placeholder="Example: G+1 residential house, 1800 sq ft, RCC frame, brick masonry, 3 bathrooms, premium finish, Chandigarh" />
      <div className="button-row"><button className="primary" disabled={busyBrief || !brief.trim()} onClick={generate}>{busyBrief ? <Loader2 className="spin" size={15} /> : <Wand2 size={15} />} Generate draft BOQ</button></div>
      {briefError && <div className="ai-error" style={{ marginTop: 12 }}>{briefError}</div>}

      {draft && <div className="draft">
        <div className="chips">
          <span className="chip static">{draft.params.floors} floor(s)</span><span className="chip static">{draft.params.areaSqft.toLocaleString('en-IN')} sq ft</span>
          <span className="chip static">{draft.params.wall} walls</span><span className="chip static">{draft.params.quality} finish</span>
          <span className="chip static">{draft.params.bathrooms} bathroom(s)</span>{draft.params.location && <span className="chip static">{draft.params.location}</span>}
        </div>
        {draft.note && <p className="muted" style={{ marginBottom: 8 }}>{draft.note}</p>}
        {draft.assumptions.length > 0 && <div className="assume"><b>Assumed — please check</b><ul>{draft.assumptions.map(a => <li key={a}>{a}</li>)}</ul></div>}
        <div className="table-wrap"><table><thead><tr><th></th><th>Item</th><th>Unit</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>
          {draft.items.map((it, i) => <tr key={i} className={picked[i] ? undefined : 'dim'}>
            <td><input type="checkbox" checked={picked[i]} onChange={() => setPicked(p => p.map((v, j) => j === i ? !v : v))} /></td>
            <td><b>{it.description}</b><small className="sub">{it.category} · {it.basis}</small></td><td>{it.unit}</td>
            <td><input type="number" min="0" value={it.quantity} onChange={e => editDraft(i, { quantity: Math.max(0, Number(e.target.value)) })} /></td>
            <td><input type="number" min="0" value={it.rate} onChange={e => editDraft(i, { rate: Math.max(0, Number(e.target.value)) })} /><small className={it.rateSource === 'library' ? 'sub ok' : 'sub warn'}>{it.rateSource === 'library' ? `Your rate: ${it.rateName}` : 'Indicative default — verify'}</small></td>
            <td><b>{money(it.quantity * it.rate)}</b></td></tr>)}
        </tbody></table></div>
        <div className="table-total"><span>Selected direct cost</span><strong>{money(draftTotal)}</strong></div>
        <div className="button-row" style={{ marginTop: 12 }}>
          <button className="primary" onClick={() => accept(false)}><Check size={15} /> Add selected to BOQ</button>
          <button className="secondary" onClick={() => accept(true)}>Replace BOQ with selected</button>
          <button className="secondary" onClick={() => setDraft(null)}>Discard</button>
        </div>
      </div>}
    </div>

    <div className="card">
      <div className="cardhead"><div><h2><AlertTriangle size={16} style={{ verticalAlign: '-3px' }} /> BOQ checks</h2><p>Rule-based checks run instantly. Ask the AI for a second opinion on top of them.</p></div>
        <button className="primary" disabled={busyReview || !project.boq.length} onClick={askReview}>{busyReview ? <Loader2 className="spin" size={15} /> : <Sparkles size={15} />} Ask AI to review</button></div>
      {reviewError && <div className="ai-error" style={{ marginBottom: 12 }}>{reviewError} (Rule-based checks below still apply.)</div>}
      {!project.boq.length ? <div className="empty">Add BOQ items to run checks.</div> : !findings.length ? <div className="empty">✓ No issues found by the checks.</div> :
        <div className="findings">{findings.map(f => <div className={`finding ${f.severity}`} key={f.id + f.title + (f.itemId || '')}>
          <span className={`sev ${f.severity}`}>{f.severity}</span>
          <div className="grow"><b>{f.title}</b>{f.source === 'ai' && <span className="aitag">AI</span>}<p>{f.detail}</p>
            {f.itemId && <small className="sub">Row: {project.boq.find(i => i.id === f.itemId)?.description || '—'}</small>}</div>
          <div className="finding-actions">
            {f.fix && <button className="secondary" onClick={() => applyFix(f)}>{f.fix.label}</button>}
            {f.itemId && <button className="icon-btn" title="Show in BOQ" onClick={onShowInBOQ}><Eye size={15} /></button>}
            <button className="icon-btn" title="Dismiss" onClick={() => onDismiss(f)}><X size={15} /></button>
          </div></div>)}</div>}
    </div>

    <div className="card">
      <div className="cardhead"><div><h2><MessageSquareText size={16} style={{ verticalAlign: '-3px' }} /> Explain & ask</h2><p>Plain-language explanation of the estimate, or a free-form what-if question about this project.</p></div></div>
      <textarea className="ai-textarea" value={question} onChange={e => setQuestion(e.target.value)} placeholder="What happens if I increase the built-up area by 15%?" />
      <div className="button-row">
        <button className="primary" disabled={!!busyText || !question.trim()} onClick={() => askText('scenario')}>{busyText === 'scenario' ? <Loader2 className="spin" size={15} /> : <Sparkles size={15} />} Ask AI</button>
        <button className="secondary" disabled={!!busyText || !project.boq.length} onClick={() => askText('explain')}>{busyText === 'explain' ? <Loader2 className="spin" size={15} /> : null} Explain this estimate</button>
      </div>
      {textError && <div className="ai-error" style={{ marginTop: 12 }}>{textError}</div>}
      {busyText && <p className="muted" style={{ marginTop: 12 }}><Loader2 className="spin" size={14} /> Thinking…</p>}
      {answer && !busyText && <div className="ai-result"><div className="eyebrow">{answer.kind === 'explain' ? 'Estimate explanation' : 'AI answer'}</div><Markdown text={answer.text} /><small>AI output is advisory. Verify engineering decisions and calculations independently.</small></div>}
    </div>
  </div>;
}
