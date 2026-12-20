import { BarChart3, Building2, Calculator, ClipboardList, FileText, LayoutDashboard, Settings } from 'lucide-react';
import type { AuthData } from '../../hooks/useWorkspace';
import type { Company } from '../../types';

const items = [
  ['Dashboard', LayoutDashboard], ['Projects', Building2], ['Clients', ClipboardList],
  ['Rates', Calculator], ['Quotations', FileText], ['Settings', Settings],
] as const;

interface Props { page: string; setPage: (page: string) => void; auth: AuthData; company: Company | null; onLogout: () => void; }

export default function Sidebar({ page, setPage, auth, company, onLogout }: Props) {
  return <aside className="sidebar">
    <div className="brand"><div className="brandmark">B</div><div><b>BuildEstimate</b><span>{company?.name || 'Construction SaaS'}</span></div></div>
    <nav>{items.map(([label, Icon]) => <button className={page === label ? 'nav active' : 'nav'} onClick={() => setPage(label)} key={label}><Icon size={18} />{label}</button>)}</nav>
    <div className="side-note"><ClipboardList size={18} /><div><b>{auth.user.name || 'Engineer'}</b><span>Workspace account</span></div><button className="link" onClick={onLogout}>Sign out</button></div>
  </aside>;
}
