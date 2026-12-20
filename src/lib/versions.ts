import type { BOQItem, SnapshotData } from '../types';
import { itemAmount } from './calculations';

export interface DiffRow { key: string; kind: 'added' | 'removed' | 'changed'; before?: BOQItem; after?: BOQItem; delta: number }

// Row ids change between versions, so rows are matched on category + description (n-th duplicate with n-th).
const keyed = (boq: BOQItem[]) => {
  const count: Record<string, number> = {};
  return new Map(boq.map(item => {
    const base = `${item.category}|${item.description.trim().toLowerCase()}`;
    count[base] = (count[base] || 0) + 1;
    return [`${base}#${count[base]}`, item] as const;
  }));
};

export function diffBOQ(before: BOQItem[], after: BOQItem[]): DiffRow[] {
  const a = keyed(before), b = keyed(after), rows: DiffRow[] = [];
  for (const [key, item] of b) {
    const old = a.get(key);
    if (!old) rows.push({ key, kind: 'added', after: item, delta: itemAmount(item) });
    else if (old.quantity !== item.quantity || old.rate !== item.rate || old.unit !== item.unit)
      rows.push({ key, kind: 'changed', before: old, after: item, delta: itemAmount(item) - itemAmount(old) });
  }
  for (const [key, item] of a) if (!b.has(key)) rows.push({ key, kind: 'removed', before: item, delta: -itemAmount(item) });
  return rows.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
}

export const sameData = (x: SnapshotData, y: SnapshotData) =>
  x.overhead === y.overhead && x.profit === y.profit && x.discount === y.discount && x.tax === y.tax && diffBOQ(x.boq, y.boq).length === 0;
