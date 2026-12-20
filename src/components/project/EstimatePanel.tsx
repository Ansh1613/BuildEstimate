import { Field, Row } from '../common';

interface Props {
  direct: number; materialCost: number; labourCost: number;
  overhead: number; setOverhead: (value: number) => void;
  profit: number; setProfit: (value: number) => void;
  discount: number; setDiscount: (value: number) => void;
  tax: number; setTax: (value: number) => void;
  overheadAmount: number; profitAmount: number; discountAmount: number; taxAmount: number; grandTotal: number;
}

export default function EstimatePanel(props: Props) {
  return <div className="estimate-grid">
    <div className="card"><h2>Estimate assumptions</h2><p>Adjust commercial parameters and see the total update instantly.</p><div className="form-grid single">
      <Field label="Overhead %"><input type="number" min="0" value={props.overhead} onChange={e => props.setOverhead(Math.max(0, Number(e.target.value)))} /></Field>
      <Field label="Profit %"><input type="number" min="0" value={props.profit} onChange={e => props.setProfit(Math.max(0, Number(e.target.value)))} /></Field>
      <Field label="Discount %"><input type="number" min="0" value={props.discount} onChange={e => props.setDiscount(Math.max(0, Number(e.target.value)))} /></Field>
      <Field label="GST / Tax %"><input type="number" min="0" value={props.tax} onChange={e => props.setTax(Math.max(0, Number(e.target.value)))} /></Field>
    </div></div>
    <div className="card estimate-card"><h2>Cost summary</h2><Row label="Material cost" value={props.materialCost} /><Row label="Labour cost" value={props.labourCost} /><Row label="Direct cost" value={props.direct} /><Row label={`Overhead (${props.overhead}%)`} value={props.overheadAmount} /><Row label={`Profit (${props.profit}%)`} value={props.profitAmount} /><Row label={`Discount (${props.discount}%)`} value={-props.discountAmount} /><div className="divider" /><Row label={`Tax (${props.tax}%)`} value={props.taxAmount} /><div className="grand"><span>Grand total</span><strong>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(props.grandTotal)}</strong></div></div>
  </div>;
}
