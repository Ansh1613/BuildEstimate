/**
 * Monte Carlo cost-risk simulation.
 * Each category's rate is multiplied by an independent triangular random factor:
 *   min = 1 - 0.5u, mode = 1, max = 1 + u
 * (skewed upward because estimates tend to overrun more often than they underrun).
 * u is the category's uncertainty; defaults are indicative and scaled by one slider.
 */
import type { BOQItem } from '../types';
import { totalOf, type Pct } from './scenario';

export const DEFAULT_UNCERTAINTY: Record<string, number> = {
  Earthwork: 0.12, Concrete: 0.10, Reinforcement: 0.15, Masonry: 0.10, Plaster: 0.08, Flooring: 0.12,
  Finishing: 0.12, 'Doors & Windows': 0.10, Plumbing: 0.12, Electrical: 0.12, Labour: 0.15, Other: 0.10,
};

// Small deterministic PRNG so a given estimate always shows the same chart.
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function triangular(u: number, min: number, mode: number, max: number) {
  const c = (mode - min) / (max - min);
  return u < c ? min + Math.sqrt(u * (max - min) * (mode - min)) : max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}

export interface RiskResult {
  base: number; mean: number; p10: number; p50: number; p90: number; min: number; max: number;
  histogram: { from: number; to: number; count: number }[]; sorted: number[];
}

export function monteCarlo(boq: BOQItem[], p: Pct, opts: { runs?: number; scale?: number; seed?: number; bins?: number } = {}): RiskResult | null {
  const { runs = 2000, scale = 1, seed = 42, bins = 24 } = opts;
  if (!boq.length) return null;
  const rand = mulberry32(seed);
  const cats = [...new Set(boq.map(i => i.category))];
  const base = totalOf(boq, p);
  const totals: number[] = [];
  for (let r = 0; r < runs; r++) {
    const factor: Record<string, number> = {};
    for (const c of cats) { const u = (DEFAULT_UNCERTAINTY[c] ?? 0.1) * scale; factor[c] = triangular(rand(), 1 - 0.5 * u, 1, 1 + u); }
    totals.push(totalOf(boq.map(i => ({ ...i, rate: i.rate * factor[i.category] })), p));
  }
  const sorted = totals.sort((a, b) => a - b);
  const q = (f: number) => sorted[Math.min(sorted.length - 1, Math.floor(f * sorted.length))];
  const min = sorted[0], max = sorted[sorted.length - 1];
  const width = (max - min) / bins || 1;
  const histogram = Array.from({ length: bins }, (_, i) => ({ from: min + i * width, to: min + (i + 1) * width, count: 0 }));
  for (const t of sorted) histogram[Math.min(bins - 1, Math.floor((t - min) / width))].count++;
  return { base, mean: sorted.reduce((a, b) => a + b, 0) / sorted.length, p10: q(0.1), p50: q(0.5), p90: q(0.9), min, max, histogram, sorted };
}

/** Probability (0..1) that the simulated cost stays at or below `budget`. */
export function probabilityWithin(sorted: number[], budget: number) {
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] <= budget) lo = mid + 1; else hi = mid; }
  return lo / sorted.length;
}
