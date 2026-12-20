import { useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type { Client } from '../types';
import { Empty, Field } from '../components/common';

interface Props { clients: Client[]; onAdd: (data: unknown) => Promise<Client | null>; onDelete: (id: string) => Promise<void>; }

export default function Clients({ clients, onAdd, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '' });
  const filtered = clients.filter(client => `${client.name} ${client.email} ${client.phone}`.toLowerCase().includes(query.toLowerCase()));

  const save = async () => {
    const created = await onAdd(form);
    if (created) {
      setForm({ name: '', phone: '', email: '', address: '', notes: '' });
      setOpen(false);
    }
  };

  return <section className="content">
    <div className="toolbar"><div><h2>Clients</h2><p>Maintain reusable client records for construction projects.</p></div><button className="primary" onClick={() => setOpen(true)}><Plus size={17} /> Add client</button></div>
    <div className="card"><div className="boq-toolbar"><div className="search compact"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search clients..." /></div><span className="muted">{clients.length} clients</span></div>
      <table><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Address</th><th /></tr></thead><tbody>{filtered.map(client => <tr key={client.id}><td><b>{client.name}</b></td><td>{client.phone || '—'}</td><td>{client.email || '—'}</td><td>{client.address || '—'}</td><td><button className="icon-btn danger" onClick={() => onDelete(client.id)}><Trash2 size={16} /></button></td></tr>)}</tbody></table>
      {!filtered.length && <Empty text="No clients found." />}
    </div>
    {open && <div className="modal-backdrop"><div className="modal">
      <div className="modal-head"><div><h2>Add client</h2><p>Save client details for reuse across projects.</p></div><button className="icon-btn" onClick={() => setOpen(false)}><X size={18} /></button></div>
      <div className="form-grid"><Field label="Name *"><input autoFocus value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field><Field label="Phone"><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field><Field label="Email"><input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Field><Field label="Address"><input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></Field></div>
      <div className="modal-actions"><button className="secondary" onClick={() => setOpen(false)}>Cancel</button><button className="primary" disabled={!form.name.trim()} onClick={save}>Save client</button></div>
    </div></div>}
  </section>;
}
