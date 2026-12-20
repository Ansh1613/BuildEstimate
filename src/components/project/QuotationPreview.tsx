import { FileText } from 'lucide-react';
import type { Project } from '../../types';
import { money } from '../../lib/format';
import { exportProjectExcel, exportQuotationPdf } from '../../services/exports';

interface Props { project: Project; direct: number; grandTotal: number; overhead: number; profit: number; discount: number; tax: number; }

export default function QuotationPreview({ project, direct, grandTotal, overhead, profit, discount, tax }: Props) {
  return <div className="card quote">
    <div className="quote-head"><div><div className="brand-mini">B</div><h2>BUILD ESTIMATE</h2><p>Construction estimation & BOQ management</p></div><div><span className="status draft">DRAFT</span><p>QT-2026-0001</p></div></div>
    <div className="quote-meta"><div><small>CLIENT</small><b>{project.client}</b></div><div><small>PROJECT</small><b>{project.name}</b></div><div><small>LOCATION</small><b>{project.location || '—'}</b></div></div>
    <div className="quote-table"><table><thead><tr><th>#</th><th>Description</th><th>Unit</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>{project.boq.map((item, index) => <tr key={item.id}><td>{index + 1}</td><td>{item.description}</td><td>{item.unit}</td><td>{item.quantity}</td><td>{money(item.rate)}</td><td>{money(item.quantity * item.rate)}</td></tr>)}</tbody></table></div>
    <div className="quote-total"><span>Estimated quotation value</span><strong>{money(grandTotal)}</strong></div>
    <p className="muted">Direct BOQ cost: {money(direct)}. This is a preliminary estimate and should be reviewed before commercial use.</p>
    <div className="button-row"><button className="secondary" onClick={() => exportProjectExcel(project, overhead, profit, discount, tax)}>Export Excel</button><button className="primary" onClick={() => exportQuotationPdf(project, overhead, profit, discount, tax)}><FileText size={17} /> Download PDF</button><button className="secondary" onClick={() => window.print()}>Print</button></div>
  </div>;
}
