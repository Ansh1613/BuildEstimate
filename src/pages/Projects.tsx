import { useState } from 'react';
import { ChevronRight, Plus, X } from 'lucide-react';
import type { Client, Project, ProjectStatus, ProjectType } from '../types';
import { PROJECT_STATUSES, PROJECT_TYPES } from '../lib/constants';
import { money } from '../lib/format';
import { Empty, Field, Status } from '../components/common';

interface Props { projects: Project[]; clients: Client[]; onCreate: (data: unknown) => Promise<Project | null>; onOpen: (id: string) => void; }

export default function Projects({ projects, clients, onCreate, onOpen }: Props) {
  const [open, setOpen] = useState(false);
  const create = async (data: unknown) => { await onCreate(data); setOpen(false); };
  return <section className="content">
    <div className="toolbar"><div><h2>Projects</h2><p>Manage construction projects and their estimates.</p></div><button className="primary" onClick={() => setOpen(true)}><Plus size={17} /> New project</button></div>
    <div className="card"><table><thead><tr><th>Project</th><th>Client</th><th>Location</th><th>Area</th><th>Estimate</th><th>Status</th><th /></tr></thead><tbody>{projects.map(project => <tr key={project.id}><td><button className="link" onClick={() => onOpen(project.id)}>{project.name}</button></td><td>{project.client}</td><td>{project.location || '—'}</td><td>{project.area ? `${project.area.toLocaleString('en-IN')} sq ft` : '—'}</td><td>{money(project.boq.reduce((sum, item) => sum + item.quantity * item.rate, 0))}</td><td><Status status={project.status} /></td><td><ChevronRight size={17} /></td></tr>)}</tbody></table>{!projects.length && <Empty text="No projects found." />}</div>
    {open && <ProjectCreateModal clients={clients} onClose={() => setOpen(false)} onCreate={create} />}
  </section>;
}

function ProjectCreateModal({ clients, onClose, onCreate }: { clients: Client[]; onClose: () => void; onCreate: (data: unknown) => Promise<void> }) {
  const [form, setForm] = useState({ name: '', client: '', clientId: '', location: '', area: '', type: 'Residential' as ProjectType, status: 'Draft' as ProjectStatus });
  const update = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));
  const submit = () => {
    if (!form.name.trim() || !form.client.trim()) return;
    onCreate({ name: form.name.trim(), client: form.client.trim(), clientId: form.clientId || '', location: form.location.trim(), area: Number(form.area) || 0, type: form.type, status: form.status });
  };

  return <div className="modal-backdrop"><div className="modal">
    <div className="modal-head"><div><h2>New construction project</h2><p>Enter the basic project details before preparing the BOQ.</p></div><button className="icon-btn" onClick={onClose}><X size={18} /></button></div>
    <div className="form-grid">
      <Field label="Project name *"><input autoFocus value={form.name} onChange={e => update('name', e.target.value)} placeholder="e.g. Green Valley Residence" /></Field>
      <Field label="Client"><select value={form.clientId} onChange={e => { const id = e.target.value; const client = clients.find(item => item.id === id); setForm(current => ({ ...current, clientId: id, client: client?.name || current.client })); }}><option value="">Select a saved client…</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></Field>
      <Field label="Client name *"><input value={form.client} onChange={e => update('client', e.target.value)} placeholder="e.g. ABC Constructions" /></Field>
      <Field label="Location"><input value={form.location} onChange={e => update('location', e.target.value)} placeholder="e.g. Chandigarh" /></Field>
      <Field label="Built-up area (sq ft)"><input type="number" min="0" value={form.area} onChange={e => update('area', e.target.value)} placeholder="2500" /></Field>
      <Field label="Project type"><select value={form.type} onChange={e => update('type', e.target.value)}>{PROJECT_TYPES.map(type => <option key={type}>{type}</option>)}</select></Field>
      <Field label="Initial status"><select value={form.status} onChange={e => update('status', e.target.value)}>{PROJECT_STATUSES.map(status => <option key={status}>{status}</option>)}</select></Field>
    </div>
    <div className="modal-actions"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" disabled={!form.name.trim() || !form.client.trim()} onClick={submit}><Plus size={17} /> Create project</button></div>
  </div></div>;
}
