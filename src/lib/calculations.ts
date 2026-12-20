import type { BOQItem } from '../types';

export interface EstimateSummary {
  direct: number;
  materialCost: number;
  labourCost: number;
  overheadAmount: number;
  profitAmount: number;
  discountAmount: number;
  taxable: number;
  taxAmount: number;
  grandTotal: number;
}

export const itemAmount = (item: BOQItem) => item.quantity * item.rate;

export const calculateEstimate = (
  boq: BOQItem[],
  overheadPercent: number,
  profitPercent: number,
  discountPercent: number,
  taxPercent: number,
): EstimateSummary => {
  const direct = boq.reduce((sum, item) => sum + itemAmount(item), 0);
  const materialCost = boq
    .filter(item => item.category !== 'Labour')
    .reduce((sum, item) => sum + itemAmount(item), 0);
  const labourCost = boq
    .filter(item => item.category === 'Labour')
    .reduce((sum, item) => sum + itemAmount(item), 0);

  const overheadAmount = direct * Math.max(0, overheadPercent) / 100;
  const profitBase = direct + overheadAmount;
  const profitAmount = profitBase * Math.max(0, profitPercent) / 100;
  const discountBase = profitBase + profitAmount;
  const discountAmount = discountBase * Math.max(0, discountPercent) / 100;
  const taxable = Math.max(0, discountBase - discountAmount);
  const taxAmount = taxable * Math.max(0, taxPercent) / 100;

  return {
    direct,
    materialCost,
    labourCost,
    overheadAmount,
    profitAmount,
    discountAmount,
    taxable,
    taxAmount,
    grandTotal: taxable + taxAmount,
  };
};
