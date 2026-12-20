import type { BOQItem } from '../types';
import { calculateEstimate } from './calculations';

export interface Pct { overhead: number; profit: number; discount: number; tax: number }
export interface Scenario { rateChange: Record<string, number>; quantityChange: number }

/** Apply per-category rate changes (%) and a global quantity change (%, e.g. area growth). */
export function applyScenario(boq: BOQItem[], s: Scenario): BOQItem[] {
  return boq.map(item => ({
    ...item,
    rate: item.rate * (1 + (s.rateChange[item.category] || 0) / 100),
    quantity: item.quantity * (1 + s.quantityChange / 100),
  }));
}

export const totalOf = (boq: BOQItem[], p: Pct) => calculateEstimate(boq, p.overhead, p.profit, p.discount, p.tax).grandTotal;

export interface TornadoRow { category: string; low: number; high: number; swing: number }

/** Grand-total change when each category's rate moves by -delta% / +delta%, one at a time. */
export function tornado(boq: BOQItem[], p: Pct, delta = 10): TornadoRow[] {
  const base = totalOf(boq, p);
  const cats = [...new Set(boq.map(item => item.category))];
  return cats.map(category => {
    const at = (pct: number) => totalOf(applyScenario(boq, { rateChange: { [category]: pct }, quantityChange: 0 }), p) - base;
    const low = at(-delta), high = at(delta);
    return { category, low, high, swing: Math.abs(high - low) };
  }).filter(r => r.swing > 0).sort((a, b) => b.swing - a.swing);
}
