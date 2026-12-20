/**
 * Brief -> draft BOQ.
 *
 * The LLM (or the regex fallback) ONLY extracts project parameters. Every quantity is then produced
 * here by transparent, editable rules of thumb, and rates come from the user's saved rate library
 * (or a clearly marked indicative default). The AI never invents quantities or rates.
 */
import { matchRate } from '../../src/lib/rateMatch';

export type WallSystem = 'brick' | 'block' | 'aac';
export type Quality = 'basic' | 'standard' | 'premium';

export interface ProjectParams {
  floors: number;          // total storeys (G+1 = 2)
  areaSqft: number;        // total built-up area
  wall: WallSystem;
  quality: Quality;
  bathrooms: number;
  location: string;
}

export interface Extracted extends Partial<Record<keyof ProjectParams, unknown>> {}

export interface DraftItem {
  category: string; description: string; unit: string; quantity: number; rate: number;
  rateSource: 'library' | 'default'; rateName?: string; basis: string;
}

const SQFT_TO_M2 = 0.092903;

/** Indicative INR rates, used ONLY when the user has no matching saved rate. Flagged in the UI. */
const DEFAULT_RATES = {
  excavation: 350, rcc: 7500, steel: 72, brick: 6500, block: 5200, aac: 5600, plaster: 380,
  floorBasic: 700, floorStandard: 1100, floorPremium: 2200, paintBasic: 90, paintStandard: 140, paintPremium: 260,
  door: 12000, window: 9000, bathroom: 35000, electrical: 1200, labour: 900,
};

/** Rules of thumb per m² of built-up area (editable; shown to the user as the "basis" of each row). */
export const RULES = {
  excavationDepthM: 1.2, concretePerM2: 0.25, steelKgPerM2: 40, masonryPerM2: 0.14, plasterPerM2: 2.7,
  floorPerM2: 0.9, paintPerM2: 2.4, m2PerDoor: 12, m2PerWindow: 10, m2PerElectricalPoint: 8, labourDaysPerM2: 5,
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };

/** Regex fallback so the feature still works without an API key (and for tests). */
export function parseBriefWithRules(text: string): Extracted {
  const t = text.replace(/,/g, '');
  const out: Extracted = {};
  const area = t.match(/(\d+(?:\.\d+)?)\s*(sq\.?\s?ft|sqft|sft|square\s*feet|sq\.?\s?m|sqm|m2|m²|square\s*met)/i);
  if (area) out.areaSqft = /ft|feet/i.test(area[2]) ? Number(area[1]) : Number(area[1]) / SQFT_TO_M2;
  const g = t.match(/\bG\s*\+\s*(\d+)/i);
  const storeys = t.match(/(\d+)\s*[- ]?\s*(storey|story|storeyed|floor)/i);
  if (g) out.floors = Number(g[1]) + 1;
  else if (storeys) out.floors = Number(storeys[1]);
  else if (/duplex/i.test(t)) out.floors = 2;
  else if (/single\s*(storey|story|floor)|ground floor only/i.test(t)) out.floors = 1;
  if (/aac/i.test(t)) out.wall = 'aac';
  else if (/(concrete|hollow|solid)?\s*block/i.test(t) && !/brick/i.test(t)) out.wall = 'block';
  else if (/brick/i.test(t)) out.wall = 'brick';
  if (/premium|luxury|high[- ]end/i.test(t)) out.quality = 'premium';
  else if (/basic|economy|budget|low[- ]cost/i.test(t)) out.quality = 'basic';
  const bath = t.match(/(\d+)\s*(bath|toilet|wc)/i);
  if (bath) out.bathrooms = Number(bath[1]);
  const loc = text.match(/\b(?:in|at|near)\s+([A-Z][A-Za-z]+(?:\s[A-Z][A-Za-z]+)?)/);
  if (loc) out.location = loc[1];
  return out;
}

/** Validate extracted values, fill the rest with defaults, and report what had to be assumed. */
export function resolveParams(extracted: Extracted) {
  const assumptions: string[] = [];
  const area = num(extracted.areaSqft);
  const floors = num(extracted.floors);
  const wall = ['brick', 'block', 'aac'].includes(String(extracted.wall)) ? (extracted.wall as WallSystem) : null;
  const quality = ['basic', 'standard', 'premium'].includes(String(extracted.quality)) ? (extracted.quality as Quality) : null;
  const baths = num(extracted.bathrooms);

  const areaSqft = area > 0 ? clamp(area, 100, 500000) : 1500;
  if (!(area > 0)) assumptions.push('Built-up area not stated — assumed 1,500 sq ft. Set it in the project and regenerate.');
  const f = floors >= 1 ? Math.round(clamp(floors, 1, 30)) : 2;
  if (!(floors >= 1)) assumptions.push('Number of floors not stated — assumed 2 (G+1).');
  if (!wall) assumptions.push('Wall system not stated — assumed brick masonry.');
  if (!quality) assumptions.push('Finish quality not stated — assumed standard.');
  const bathrooms = baths >= 0 && Number.isFinite(baths) ? Math.round(clamp(baths, 0, 100)) : Math.max(1, Math.round(areaSqft / 450));
  if (!(baths >= 0)) assumptions.push(`Bathrooms not stated — assumed ${bathrooms} (about one per 450 sq ft).`);

  const params: ProjectParams = {
    floors: f, areaSqft: Math.round(areaSqft), wall: wall || 'brick', quality: quality || 'standard',
    bathrooms, location: typeof extracted.location === 'string' ? extracted.location.slice(0, 80) : '',
  };
  return { params, assumptions };
}

export function generateBOQ(params: ProjectParams, rates: { name: string; unit: string; rate: number; category: string }[]): DraftItem[] {
  const a = params.areaSqft * SQFT_TO_M2;                 // total built-up m²
  const footprint = a / params.floors;
  const q = params.quality;
  const items: DraftItem[] = [];

  const push = (category: string, description: string, unit: string, quantity: number, keys: string[][], fallback: number, basis: string) => {
    const hit = matchRate(rates, keys, unit);
    const useLibrary = hit && hit.unit === unit && hit.rate > 0;
    items.push({
      category, description, unit, quantity: Math.max(0, Math.round(quantity * 100) / 100),
      rate: useLibrary ? hit.rate : fallback, rateSource: useLibrary ? 'library' : 'default', rateName: useLibrary ? hit.name : undefined, basis,
    });
  };

  push('Earthwork', 'Excavation for foundation', 'm³', footprint * RULES.excavationDepthM, [['excavation'], ['earthwork']], DEFAULT_RATES.excavation, `Footprint ${footprint.toFixed(0)} m² × ${RULES.excavationDepthM} m depth`);
  push('Concrete', 'RCC M25 (footings, columns, beams, slabs)', 'm³', a * RULES.concretePerM2, [['rcc'], ['concrete']], DEFAULT_RATES.rcc, `${RULES.concretePerM2} m³ per m² built-up`);
  push('Reinforcement', 'TMT steel reinforcement Fe500', 'kg', a * RULES.steelKgPerM2, [['steel'], ['tmt'], ['rebar']], DEFAULT_RATES.steel, `${RULES.steelKgPerM2} kg per m² built-up`);
  const wallName = { brick: 'Brick masonry', block: 'Concrete block masonry', aac: 'AAC block masonry' }[params.wall];
  push('Masonry', wallName, 'm³', a * RULES.masonryPerM2, [[params.wall === 'brick' ? 'brick' : params.wall], ['masonry']], DEFAULT_RATES[params.wall], `${RULES.masonryPerM2} m³ per m² built-up`);
  push('Plaster', 'Cement plaster (internal + external)', 'm²', a * RULES.plasterPerM2, [['plaster']], DEFAULT_RATES.plaster, `${RULES.plasterPerM2} m² per m² built-up`);
  push('Flooring', `Floor finish (${q})`, 'm²', a * RULES.floorPerM2, [['floor'], ['tile']], q === 'premium' ? DEFAULT_RATES.floorPremium : q === 'basic' ? DEFAULT_RATES.floorBasic : DEFAULT_RATES.floorStandard, `${RULES.floorPerM2} m² per m² built-up`);
  push('Finishing', `Interior/exterior paint (${q})`, 'm²', a * RULES.paintPerM2, [['paint']], q === 'premium' ? DEFAULT_RATES.paintPremium : q === 'basic' ? DEFAULT_RATES.paintBasic : DEFAULT_RATES.paintStandard, `${RULES.paintPerM2} m² per m² built-up`);
  push('Doors & Windows', 'Doors (frame + shutter)', 'nos', Math.max(1, Math.round(a / RULES.m2PerDoor)), [['door']], DEFAULT_RATES.door, `1 per ${RULES.m2PerDoor} m² built-up`);
  push('Doors & Windows', 'Windows (frame + glazing)', 'nos', Math.max(1, Math.round(a / RULES.m2PerWindow)), [['window']], DEFAULT_RATES.window, `1 per ${RULES.m2PerWindow} m² built-up`);
  if (params.bathrooms > 0) push('Plumbing', 'Bathroom plumbing & sanitary set', 'set', params.bathrooms, [['plumbing'], ['bathroom'], ['sanitary']], DEFAULT_RATES.bathroom, `${params.bathrooms} bathroom(s)`);
  push('Electrical', 'Electrical points (wiring, switches)', 'nos', Math.round(a / RULES.m2PerElectricalPoint), [['electrical'], ['wiring']], DEFAULT_RATES.electrical, `1 point per ${RULES.m2PerElectricalPoint} m² built-up`);
  push('Labour', 'Skilled + unskilled labour', 'day', a * RULES.labourDaysPerM2, [['labour'], ['mason']], DEFAULT_RATES.labour, `${RULES.labourDaysPerM2} labour-days per m² built-up`);
  return items;
}
