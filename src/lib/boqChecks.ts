/** Deterministic BOQ quality checks. They run instantly, offline, and never need an LLM. */
import type { BOQItem, Finding, Project, Rate } from '../types';
import { itemAmount } from './calculations';
import { matchRate } from './rateMatch';
import { money } from './format';

const EXPECTED_UNITS: Record<string, string[]> = {
  Earthwork: ['m³', 'm²', 'm'],
  Concrete: ['m³', 'bag'],
  Reinforcement: ['kg', 'tonne'],
  Masonry: ['m³', 'm²', 'nos'],
  Plaster: ['m²', 'sqft'],
  Flooring: ['m²', 'sqft'],
  Finishing: ['m²', 'sqft', 'litre', 'set'],
  'Doors & Windows': ['nos', 'm²', 'sqft', 'set'],
  Plumbing: ['nos', 'set', 'm', 'rft'],
  Electrical: ['nos', 'set', 'm', 'rft'],
  Labour: ['day', 'hour', 'nos', 'm²', 'sqft', 'set'],
};

const residentialCore = ['Concrete', 'Reinforcement', 'Masonry', 'Plaster', 'Flooring', 'Plumbing', 'Electrical', 'Labour'];
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const kgOf = (item: BOQItem) => (item.unit === 'tonne' ? item.quantity * 1000 : item.unit === 'kg' ? item.quantity : 0);
const sev = { high: 0, medium: 1, low: 2 } as const;

export function checkBOQ(project: Pick<Project, 'boq' | 'area' | 'type'>, rates: Rate[]): Finding[] {
  const out: Finding[] = [];
  const { boq } = project;
  if (!boq.length) return out;
  const direct = boq.reduce((sum, item) => sum + itemAmount(item), 0);
  const seen = new Map<string, BOQItem>();
  let n = 0;
  const add = (f: Omit<Finding, 'id' | 'source'>) => out.push({ ...f, id: `rule-${n++}`, source: 'rule' });

  for (const item of boq) {
    const label = item.description || item.category;
    if (!(item.quantity > 0)) add({ itemId: item.id, severity: 'medium', title: 'Zero quantity', detail: `"${label}" has quantity 0, so it adds nothing to the total. Enter a quantity or remove the row.` });

    const library = matchRate(rates, [[norm(item.description)], ...norm(item.description).split(' ').filter(w => w.length > 4).map(w => [w])], item.unit);
    // Only trust library matches that share the unit; otherwise the comparison is meaningless.
    const ref = library && library.unit === item.unit && library.rate > 0 ? library : null;

    if (!(item.rate > 0)) {
      add({ itemId: item.id, severity: 'high', title: 'Rate is zero', detail: `"${label}" has no rate, so its cost is ₹0.`, fix: ref ? { label: `Use saved rate ${money(ref.rate)}/${ref.unit} (${ref.name})`, patch: { rate: ref.rate } } : undefined });
    } else if (ref && Math.abs(item.rate - ref.rate) / ref.rate > 0.35) {
      add({ itemId: item.id, severity: 'medium', title: 'Rate differs from saved rate', detail: `"${label}" is ${money(item.rate)}/${item.unit}, but your saved rate "${ref.name}" is ${money(ref.rate)}/${ref.unit} (${Math.round((item.rate / ref.rate - 1) * 100)}%).`, fix: { label: `Use saved rate ${money(ref.rate)}`, patch: { rate: ref.rate } } });
    }

    const expected = EXPECTED_UNITS[item.category];
    if (expected && !expected.includes(item.unit)) add({ itemId: item.id, severity: 'low', title: 'Unusual unit for category', detail: `"${label}" is a ${item.category} item measured in ${item.unit}; usually ${expected.join(', ')}.` });

    const key = `${item.category}|${norm(item.description)}`;
    if (seen.has(key)) add({ itemId: item.id, severity: 'low', title: 'Possible duplicate', detail: `"${label}" appears more than once in ${item.category}. Merge the rows if this is unintentional.` });
    else seen.set(key, item);

    if (direct > 0 && boq.length > 3 && itemAmount(item) / direct > 0.4) add({ itemId: item.id, severity: 'low', title: 'Dominates the estimate', detail: `"${label}" is ${Math.round(itemAmount(item) / direct * 100)}% of direct cost. Double-check its quantity and rate.` });
  }

  if (project.type === 'Residential' || project.type === 'Commercial') {
    const present = new Set(boq.map(item => item.category));
    const missing = residentialCore.filter(c => !present.has(c));
    if (missing.length && boq.length >= 3) add({ severity: 'medium', title: 'Possible missing categories', detail: `No items in: ${missing.join(', ')}. Fine for a partial estimate, otherwise check for omissions.` });
  }

  const concrete = boq.filter(i => i.category === 'Concrete' && i.unit === 'm³').reduce((s, i) => s + i.quantity, 0);
  const steel = boq.filter(i => i.category === 'Reinforcement').reduce((s, i) => s + kgOf(i), 0);
  if (concrete > 0 && steel > 0) {
    const ratio = steel / concrete;
    if (ratio < 60 || ratio > 250) add({ severity: 'medium', title: 'Unusual steel-to-concrete ratio', detail: `${Math.round(ratio)} kg of steel per m³ of concrete; typical RCC is roughly 60–250 kg/m³. This is a plausibility check, not a design check.` });
  } else if (concrete > 0 && steel === 0) {
    add({ severity: 'high', title: 'Concrete without reinforcement', detail: `${concrete.toFixed(1)} m³ of concrete but no reinforcement steel in the BOQ.` });
  }

  if (project.area > 0 && concrete > 0) {
    const perM2 = concrete / (project.area * 0.0929);
    if (perM2 < 0.1 || perM2 > 0.5) add({ severity: 'low', title: 'Concrete quantity vs. built-up area', detail: `${perM2.toFixed(2)} m³ per m² of built-up area (typical framed buildings are about 0.15–0.35). Check quantities or the project area.` });
  }

  return out.sort((a, b) => sev[a.severity] - sev[b.severity]);
}

/** Highest severity per BOQ row, used to highlight the table. */
export function flagMap(findings: Finding[]): Record<string, Finding[]> {
  const map: Record<string, Finding[]> = {};
  for (const f of findings) if (f.itemId) (map[f.itemId] ||= []).push(f);
  return map;
}
