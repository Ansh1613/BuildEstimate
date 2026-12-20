import { BarChart3, Building2, ChevronRight } from 'lucide-react';
import type { Project } from '../types';
import { money } from '../lib/format';
import { Empty, Stat, Status } from '../components/common';

interface Props { projects: Project[]; active: number; totalValue: number; onOpen: (id: string) => void; }

export default function Dashboard({ projects, active, totalValue, onOpen }: Props) {
  const items = projects.flatMap(project => project.boq.map(item => ({ ...item, project: project.name, amount: item.quantity * item.rate })));
  const groups = items.reduce<Record<string, number>>((result, item) => {
    result[item.category] = (result[item.category] || 0) + item.amount;
    return result;
  }, {});
  const maxGroup = Math.max(...Object.values(groups), 1);

  return <section className="content">
    <div className="stats">
      <Stat label="Total Projects" value={String(projects.length)} sub="Across all statuses" />
      <Stat label="Active Projects" value={String(active)} sub="Currently in progress" />
      <Stat label="Estimated Value" value={money(totalValue)} sub="From saved BOQs" />
      <Stat label="BOQ Items" value={String(items.length)} sub="Across all projects" />
    </div>
    <div className="grid2">
      <div className="card"><div className="cardhead"><div><h2>Recent projects</h2><p>Open a project to continue estimation.</p></div></div>
        <div className="project-list">{projects.map(project => <button className="project-row" key={project.id} onClick={() => onOpen(project.id)}><div className="project-icon"><Building2 size={18} /></div><div className="grow"><b>{project.name}</b><span>{project.client} · {project.location || 'Location not set'}</span></div><div className="right"><b>{money(project.boq.reduce((sum, item) => sum + item.quantity * item.rate, 0))}</b><Status status={project.status} /></div><ChevronRight size={17} /></button>)}</div>
      </div>
      <div className="card"><div className="cardhead"><div><h2>Cost breakdown</h2><p>Current BOQ value by category.</p></div><BarChart3 size={19} /></div>
        <div className="bars">{Object.entries(groups).length ? Object.entries(groups).map(([category, value]) => <div className="barrow" key={category}><div><span>{category}</span><b>{money(value)}</b></div><div className="track"><i style={{ width: `${Math.max(4, value / maxGroup * 100)}%` }} /></div></div>) : <Empty text="Add BOQ items to see the breakdown." />}</div>
      </div>
    </div>
  </section>;
}
