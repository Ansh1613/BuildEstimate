import { useMemo, useState } from 'react';
import type { Finding, Project, ProjectStatus, ProjectType, Rate } from '../../types';
import { PROJECT_STATUSES, PROJECT_TYPES } from '../../lib/constants';
import { money } from '../../lib/format';
import { calculateEstimate } from '../../lib/calculations';
import { Field } from '../common';
import BOQTable from './BOQTable';
import EstimatePanel from './EstimatePanel';
import QuotationPreview from './QuotationPreview';
import AILab from './AILab';
import WhatIf from './WhatIf';
import Versions from './Versions';
import BenchmarkCard from './BenchmarkCard';
import { checkBOQ, flagMap } from '../../lib/boqChecks';
import { benchmark } from '../../lib/benchmark';

interface Props { project: Project; projects: Project[]; rates: Rate[]; onUpdate: (project: Project) => void; onBack: () => void; }

type Tab = 'Overview' | 'BOQ' | 'Estimate' | 'What-if' | 'Versions' | 'Quotation' | 'AI Lab';
const TABS: Tab[] = ['Overview', 'BOQ', 'Estimate', 'What-if', 'Versions', 'Quotation', 'AI Lab'];

export default function ProjectView({ project, projects, rates, onUpdate, onBack }: Props) {
  const [tab, setTab] = useState<Tab>('BOQ');
  // Commercial percentages are saved with the project, so they survive reloads and feed versions/benchmarks.
  const { overhead, profit, discount, tax } = project;
  const setPct = (key: 'overhead' | 'profit' | 'discount' | 'tax') => (value: number) => onUpdate({ ...project, [key]: value });
  const estimate = calculateEstimate(project.boq, overhead, profit, discount, tax);

  // Findings: instant rule-based checks + optional AI findings, minus anything the user dismissed.
  const [aiFindings, setAiFindings] = useState<Finding[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const ruleFindings = useMemo(() => checkBOQ(project, rates), [project, rates]);
  const findingKey = (f: Finding) => `${f.source}|${f.title}|${f.itemId || ''}`;
  const findings = useMemo(() => [...ruleFindings, ...aiFindings].filter(f => !dismissed.has(findingKey(f))), [ruleFindings, aiFindings, dismissed]);
  const flags = useMemo(() => flagMap(findings), [findings]);
  const bench = benchmark(project, projects);

  return <section className="content">
    <button className="back" onClick={onBack}>← Back to projects</button>
    <div className="project-summary"><div><div className="eyebrow">{project.type} · {project.status}</div><h2>{project.name}</h2><p>{project.client} · {project.location || 'Location not set'} · {project.area ? `${project.area.toLocaleString('en-IN')} sq ft` : 'Area not set'}</p></div><div className="summary-total"><span>Current estimate</span><strong>{money(estimate.grandTotal)}</strong>{bench.perSqft > 0 && <small>{money(bench.perSqft)}/sq ft{bench.verdict === 'above' || bench.verdict === 'below' ? ` · ${Math.abs(bench.deviationPct!).toFixed(0)}% ${bench.verdict} avg` : ''}</small>}</div></div>
    <div className="tabs">{TABS.map(item => <button className={tab === item ? 'tab active' : 'tab'} onClick={() => setTab(item)} key={item}>{item}{item === 'BOQ' && findings.length > 0 && <span className="tabcount">{findings.length}</span>}</button>)}</div>
    {tab === 'Overview' && <ProjectOverview project={project} onUpdate={onUpdate} />}
    {tab === 'BOQ' && <BOQTable project={project} rates={rates} onUpdate={onUpdate} overhead={overhead} profit={profit} discount={discount} tax={tax} direct={estimate.direct} flags={flags} />}
    {tab === 'Estimate' && <div className="stack"><EstimatePanel direct={estimate.direct} materialCost={estimate.materialCost} labourCost={estimate.labourCost} overhead={overhead} setOverhead={setPct('overhead')} profit={profit} setProfit={setPct('profit')} discount={discount} setDiscount={setPct('discount')} tax={tax} setTax={setPct('tax')} overheadAmount={estimate.overheadAmount} profitAmount={estimate.profitAmount} discountAmount={estimate.discountAmount} taxAmount={estimate.taxAmount} grandTotal={estimate.grandTotal} /><BenchmarkCard project={project} projects={projects} /></div>}
    {tab === 'What-if' && <WhatIf project={project} pct={{ overhead, profit, discount, tax }} grandTotal={estimate.grandTotal} />}
    {tab === 'Versions' && <Versions project={project} grandTotal={estimate.grandTotal} onUpdate={onUpdate} />}
    {tab === 'AI Lab' && <AILab project={project} estimate={estimate} findings={findings} onAiFindings={setAiFindings} onDismiss={f => setDismissed(d => new Set(d).add(findingKey(f)))} onUpdate={onUpdate} onShowInBOQ={() => setTab('BOQ')} />}
    {tab === 'Quotation' && <QuotationPreview project={project} direct={estimate.direct} grandTotal={estimate.grandTotal} overhead={overhead} profit={profit} discount={discount} tax={tax} />}
  </section>;
}

function ProjectOverview({ project, onUpdate }: { project: Project; onUpdate: (project: Project) => void }) {
  const update = (key: keyof Project, value: string | number) => onUpdate({ ...project, [key]: value });
  return <div className="form-grid card">
    <Field label="Project name"><input value={project.name} onChange={e => update('name', e.target.value)} /></Field>
    <Field label="Client"><input value={project.client} onChange={e => update('client', e.target.value)} /></Field>
    <Field label="Location"><input value={project.location} onChange={e => update('location', e.target.value)} /></Field>
    <Field label="Built-up area (sq ft)"><input type="number" min="0" value={project.area} onChange={e => update('area', Number(e.target.value) || 0)} /></Field>
    <Field label="Project type"><select value={project.type} onChange={e => update('type', e.target.value as ProjectType)}>{PROJECT_TYPES.map(type => <option key={type}>{type}</option>)}</select></Field>
    <Field label="Status"><select value={project.status} onChange={e => update('status', e.target.value as ProjectStatus)}>{PROJECT_STATUSES.map(status => <option key={status}>{status}</option>)}</select></Field>
  </div>;
}
