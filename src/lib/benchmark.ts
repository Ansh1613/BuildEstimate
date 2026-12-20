import type { Project } from '../types';
import { calculateEstimate } from './calculations';

export const projectTotal = (p: Pick<Project, 'boq' | 'overhead' | 'profit' | 'discount' | 'tax'>) =>
  calculateEstimate(p.boq, p.overhead, p.profit, p.discount, p.tax).grandTotal;

export interface Benchmark {
  perSqft: number; peerAverage: number | null; peerCount: number; sameType: boolean;
  deviationPct: number | null; verdict: 'above' | 'below' | 'in line' | 'none';
}

export function benchmark(project: Project, all: Project[], thresholdPct = 15): Benchmark {
  const perSqft = project.area > 0 ? projectTotal(project) / project.area : 0;
  const usable = all.filter(p => p.id !== project.id && p.area > 0 && p.boq.length > 0);
  const sameTypePeers = usable.filter(p => p.type === project.type);
  const peers = sameTypePeers.length ? sameTypePeers : usable;
  if (!perSqft || !peers.length) return { perSqft, peerAverage: null, peerCount: 0, sameType: false, deviationPct: null, verdict: 'none' };
  const peerAverage = peers.reduce((s, p) => s + projectTotal(p) / p.area, 0) / peers.length;
  const deviationPct = (perSqft / peerAverage - 1) * 100;
  return { perSqft, peerAverage, peerCount: peers.length, sameType: sameTypePeers.length > 0, deviationPct, verdict: deviationPct > thresholdPct ? 'above' : deviationPct < -thresholdPct ? 'below' : 'in line' };
}
