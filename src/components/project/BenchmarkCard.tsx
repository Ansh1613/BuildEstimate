import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import type { Project } from '../../types';
import { benchmark } from '../../lib/benchmark';
import { money } from '../../lib/format';

export default function BenchmarkCard({ project, projects }: { project: Project; projects: Project[] }) {
  const b = benchmark(project, projects);
  const Icon = b.verdict === 'above' ? TrendingUp : b.verdict === 'below' ? TrendingDown : Minus;
  return <div className="card benchmark">
    <div className="cardhead"><div><h2>Cost per sq ft benchmark</h2><p>Compared with your other {b.sameType ? project.type.toLowerCase() : ''} projects, using each project's own overhead, profit and tax.</p></div></div>
    {!project.area ? <div className="empty">Set the built-up area in Overview to see cost per sq ft.</div> :
      !b.perSqft ? <div className="empty">Add BOQ items to see cost per sq ft.</div> :
      <div className="bench-grid">
        <div><small>This project</small><strong>{money(b.perSqft)}<em>/sq ft</em></strong></div>
        <div><small>{b.peerCount ? `Your average (${b.peerCount} project${b.peerCount > 1 ? 's' : ''})` : 'Your average'}</small><strong>{b.peerAverage ? <>{money(b.peerAverage)}<em>/sq ft</em></> : '—'}</strong></div>
        <div className={`verdict ${b.verdict}`}>{b.verdict === 'none' ? <span>Add another project with an area and BOQ to compare.</span> :
          <><Icon size={18} /><span>{b.verdict === 'in line' ? 'In line with your other projects' : `${Math.abs(b.deviationPct!).toFixed(0)}% ${b.verdict} your average`}{b.verdict === 'above' && ' — check for over-quantified or over-priced items'}{b.verdict === 'below' && ' — check for missing items'}</span></>}</div>
      </div>}
  </div>;
}
