import { Search } from 'lucide-react';

interface Props { title: string; query: string; onQueryChange: (value: string) => void; initials: string; }

export default function Header({ title, query, onQueryChange, initials }: Props) {
  return <header>
    <div><div className="eyebrow">Construction management</div><h1>{title}</h1></div>
    <div className="header-actions"><div className="search"><Search size={16} /><input value={query} onChange={e => onQueryChange(e.target.value)} placeholder="Search projects..." /></div><button className="avatar">{initials}</button></div>
  </header>;
}
