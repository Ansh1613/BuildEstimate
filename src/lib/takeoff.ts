/**
 * Quantity take-off calculators.
 * Every calculator is a pure function: dimensions in -> BOQ lines out.
 * Steel/mortar factors are editable "rules of thumb", not design values.
 */
import type { BOQItem } from '../types';

export interface CalcInput { key: string; label: string; unit: string; value: number; min?: number; step?: number }
export interface CalcLine {
  category: string; description: string; unit: string; quantity: number;
  /** keyword alternatives used to look up a saved rate */
  rateKeys: string[][];
}
export interface Calculator {
  id: string; label: string; hint: string; inputs: CalcInput[];
  compute: (v: Record<string, number>) => CalcLine[];
}

const mm = (v: number) => v / 1000;
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

const concreteAndSteel = (name: string, volume: number, steelKgPerM3: number, count = 1): CalcLine[] => {
  const v = round(volume * count, 3);
  return [
    { category: 'Concrete', description: `RCC M25 — ${name}`, unit: 'm³', quantity: v, rateKeys: [['concrete'], ['rcc']] },
    { category: 'Reinforcement', description: `Steel reinforcement (${steelKgPerM3} kg/m³) — ${name}`, unit: 'kg', quantity: round(v * steelKgPerM3, 0), rateKeys: [['steel'], ['rebar'], ['reinforcement']] },
  ];
};

/** Dry-volume factor 1.54 (wet -> dry), cement density 1440 kg/m³, 50 kg bags. */
export const MIX_RATIOS = { 'M15 (1:2:4)': [1, 2, 4], 'M20 (1:1.5:3)': [1, 1.5, 3], 'M25 (1:1:2)': [1, 1, 2] } as const;
export function concreteMix(volume: number, ratio: readonly [number, number, number]) {
  const sum = ratio[0] + ratio[1] + ratio[2];
  const dry = pos(volume) * 1.54;
  return {
    cementBags: round((dry * ratio[0] / sum) * 1440 / 50, 1),
    sandM3: round(dry * ratio[1] / sum, 2),
    aggregateM3: round(dry * ratio[2] / sum, 2),
  };
}

export const CALCULATORS: Calculator[] = [
  {
    id: 'slab', label: 'Slab', hint: 'Concrete + steel for a rectangular slab',
    inputs: [
      { key: 'l', label: 'Length', unit: 'm', value: 5 }, { key: 'w', label: 'Width', unit: 'm', value: 4 },
      { key: 't', label: 'Thickness', unit: 'mm', value: 125 }, { key: 'n', label: 'Number of slabs', unit: 'nos', value: 1, min: 1, step: 1 },
      { key: 'steel', label: 'Steel', unit: 'kg/m³', value: 80 },
    ],
    compute: v => concreteAndSteel('slab', pos(v.l) * pos(v.w) * mm(pos(v.t)), pos(v.steel), pos(v.n) || 1),
  },
  {
    id: 'beam', label: 'Beam', hint: 'Concrete + steel for beams',
    inputs: [
      { key: 'l', label: 'Length', unit: 'm', value: 4 }, { key: 'b', label: 'Width', unit: 'mm', value: 230 },
      { key: 'd', label: 'Overall depth', unit: 'mm', value: 450 }, { key: 'n', label: 'Number of beams', unit: 'nos', value: 4, min: 1, step: 1 },
      { key: 'steel', label: 'Steel', unit: 'kg/m³', value: 150 },
    ],
    compute: v => concreteAndSteel('beams', pos(v.l) * mm(pos(v.b)) * mm(pos(v.d)), pos(v.steel), pos(v.n) || 1),
  },
  {
    id: 'column', label: 'Column', hint: 'Concrete + steel for columns',
    inputs: [
      { key: 'b', label: 'Width', unit: 'mm', value: 230 }, { key: 'd', label: 'Depth', unit: 'mm', value: 380 },
      { key: 'h', label: 'Height', unit: 'm', value: 3 }, { key: 'n', label: 'Number of columns', unit: 'nos', value: 8, min: 1, step: 1 },
      { key: 'steel', label: 'Steel', unit: 'kg/m³', value: 200 },
    ],
    compute: v => concreteAndSteel('columns', mm(pos(v.b)) * mm(pos(v.d)) * pos(v.h), pos(v.steel), pos(v.n) || 1),
  },
  {
    id: 'footing', label: 'Footing', hint: 'Isolated footings: excavation, concrete, steel',
    inputs: [
      { key: 'l', label: 'Length', unit: 'm', value: 1.5 }, { key: 'w', label: 'Width', unit: 'm', value: 1.5 },
      { key: 'd', label: 'Depth of concrete', unit: 'mm', value: 450 }, { key: 'ex', label: 'Excavation depth', unit: 'm', value: 1.5 },
      { key: 'n', label: 'Number of footings', unit: 'nos', value: 8, min: 1, step: 1 }, { key: 'steel', label: 'Steel', unit: 'kg/m³', value: 70 },
    ],
    compute: v => {
      const n = pos(v.n) || 1;
      // 0.3 m working space on each side for excavation
      const dig = (pos(v.l) + 0.6) * (pos(v.w) + 0.6) * pos(v.ex) * n;
      return [
        { category: 'Earthwork', description: 'Excavation for footings (incl. 0.3 m working space)', unit: 'm³', quantity: round(dig), rateKeys: [['excavation'], ['earthwork']] },
        ...concreteAndSteel('footings', pos(v.l) * pos(v.w) * mm(pos(v.d)), pos(v.steel), n),
      ];
    },
  },
  {
    id: 'wall', label: 'Masonry wall', hint: 'Brickwork volume with openings deducted, plus plaster',
    inputs: [
      { key: 'l', label: 'Total wall length', unit: 'm', value: 40 }, { key: 'h', label: 'Height', unit: 'm', value: 3 },
      { key: 't', label: 'Thickness', unit: 'mm', value: 230 }, { key: 'open', label: 'Openings (doors/windows)', unit: 'm²', value: 12 },
    ],
    compute: v => {
      const net = Math.max(0, pos(v.l) * pos(v.h) - pos(v.open));
      return [
        { category: 'Masonry', description: `Brick masonry ${pos(v.t)} mm thick`, unit: 'm³', quantity: round(net * mm(pos(v.t)), 2), rateKeys: [['brick'], ['masonry']] },
        { category: 'Plaster', description: 'Cement plaster, both faces', unit: 'm²', quantity: round(net * 2, 1), rateKeys: [['plaster']] },
      ];
    },
  },
  {
    id: 'floor', label: 'Flooring', hint: 'Floor finish area with wastage',
    inputs: [
      { key: 'l', label: 'Length', unit: 'm', value: 10 }, { key: 'w', label: 'Width', unit: 'm', value: 8 },
      { key: 'waste', label: 'Wastage', unit: '%', value: 5 },
    ],
    compute: v => [{ category: 'Flooring', description: 'Floor tiles incl. wastage', unit: 'm²', quantity: round(pos(v.l) * pos(v.w) * (1 + pos(v.waste) / 100), 1), rateKeys: [['floor'], ['tile']] }],
  },
  {
    id: 'paint', label: 'Painting', hint: 'Wall + ceiling paint area',
    inputs: [
      { key: 'wall', label: 'Wall area', unit: 'm²', value: 180 }, { key: 'ceil', label: 'Ceiling area', unit: 'm²', value: 80 },
      { key: 'coats', label: 'Coats', unit: 'nos', value: 2, min: 1, step: 1 },
    ],
    compute: v => [{ category: 'Finishing', description: `Emulsion paint, ${pos(v.coats) || 1} coats`, unit: 'm²', quantity: round(pos(v.wall) + pos(v.ceil), 1), rateKeys: [['paint']] }],
  },
];

export const toBOQItems = (lines: CalcLine[], rateFor: (line: CalcLine) => number, makeId: () => string): BOQItem[] =>
  lines.filter(line => line.quantity > 0).map(line => ({
    id: makeId(), category: line.category, description: line.description, unit: line.unit, quantity: line.quantity, rate: rateFor(line),
  }));
