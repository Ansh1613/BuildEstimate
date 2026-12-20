import { useEffect, useState } from 'react';
import type { Company } from '../types';
import { Field } from '../components/common';

const emptyCompany: Company = { id: '', userId: '', name: '', logoUrl: '', address: '', phone: '', email: '', website: '', gstin: '', taxRate: 18, profit: 10, overhead: 5 };

export default function SettingsPage({ company, onSave }: { company: Company | null; onSave: (company: Company) => Promise<void> }) {
  const [form, setForm] = useState<Company>(company || emptyCompany);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (company) setForm(company); }, [company]);
  const update = (key: keyof Company, value: string | number) => setForm(current => ({ ...current, [key]: value }));
  const save = async () => { setSaving(true); await onSave(form); setSaving(false); };

  return <section className="content"><div className="card"><h2>Company settings</h2><p>These details are saved to your workspace and can populate future quotations.</p>
    <div className="form-grid"><Field label="Company name"><input value={form.name} onChange={e => update('name', e.target.value)} /></Field><Field label="GST / Tax ID"><input value={form.gstin} onChange={e => update('gstin', e.target.value)} /></Field><Field label="Phone"><input value={form.phone} onChange={e => update('phone', e.target.value)} /></Field><Field label="Email"><input value={form.email} onChange={e => update('email', e.target.value)} /></Field><Field label="Website"><input value={form.website} onChange={e => update('website', e.target.value)} /></Field><Field label="Address"><input value={form.address} onChange={e => update('address', e.target.value)} /></Field><Field label="Default tax %"><input type="number" min="0" value={form.taxRate} onChange={e => update('taxRate', Number(e.target.value))} /></Field><Field label="Default profit %"><input type="number" min="0" value={form.profit} onChange={e => update('profit', Number(e.target.value))} /></Field><Field label="Default overhead %"><input type="number" min="0" value={form.overhead} onChange={e => update('overhead', Number(e.target.value))} /></Field></div>
    <button className="primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save company settings'}</button>
  </div></section>;
}
