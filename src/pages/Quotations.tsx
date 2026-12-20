import type { Project } from '../types';
import { Empty } from '../components/common';
import { money } from '../lib/format';

export default function Quotations({ projects }: { projects: Project[] }) {
  const rows = projects.filter(project => project.boq.length);
  return <section className="content"><div className="toolbar"><div><h2>Quotations</h2><p>Quotation-ready projects from the current MVP.</p></div></div>
    <div className="card"><table><thead><tr><th>Quotation</th><th>Project</th><th>Client</th><th>Value</th><th>Status</th></tr></thead><tbody>{rows.map((project, index) => <tr key={project.id}><td>QT-2026-{String(index + 1).padStart(4, '0')}</td><td>{project.name}</td><td>{project.client}</td><td>{money(project.boq.reduce((sum, item) => sum + item.quantity * item.rate, 0))}</td><td><span className="status draft">Draft</span></td></tr>)}</tbody></table>{!rows.length && <Empty text="No projects have BOQ items yet." />}</div>
  </section>;
}
