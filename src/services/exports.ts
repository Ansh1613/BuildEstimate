import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type { Project } from '../types';
import { money, slugify } from '../lib/format';
import { calculateEstimate } from '../lib/calculations';

export const exportProjectExcel = (
  project: Project,
  overhead: number,
  profit: number,
  discount: number,
  tax: number,
) => {
  const estimate = calculateEstimate(project.boq, overhead, profit, discount, tax);
  const rows = project.boq.map((item, index) => ({
    'Item No.': index + 1,
    Category: item.category,
    Description: item.description,
    Unit: item.unit,
    Quantity: item.quantity,
    Rate: item.rate,
    Amount: item.quantity * item.rate,
  }));

  const summary = [
    { 'Cost Summary': 'Direct Cost', Amount: estimate.direct },
    { 'Cost Summary': `Overhead (${overhead}%)`, Amount: estimate.overheadAmount },
    { 'Cost Summary': `Profit (${profit}%)`, Amount: estimate.profitAmount },
    { 'Cost Summary': `Discount (${discount}%)`, Amount: -estimate.discountAmount },
    { 'Cost Summary': `Tax (${tax}%)`, Amount: estimate.taxAmount },
    { 'Cost Summary': 'Grand Total', Amount: estimate.grandTotal },
  ];

  const workbook = XLSX.utils.book_new();
  const info = XLSX.utils.aoa_to_sheet([
    ['BUILDESTIMATE - PROJECT ESTIMATE'],
    ['Project', project.name],
    ['Client', project.client],
    ['Location', project.location || ''],
    ['Built-up Area (sq ft)', project.area || ''],
    [],
  ]);
  XLSX.utils.book_append_sheet(workbook, info, 'Project');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), 'BOQ');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(summary), 'Estimate Summary');
  XLSX.writeFile(workbook, `${slugify(project.name) || 'project'}-estimate.xlsx`);
};

export const exportQuotationPdf = (
  project: Project,
  overhead: number,
  profit: number,
  discount: number,
  tax: number,
) => {
  const estimate = calculateEstimate(project.boq, overhead, profit, discount, tax);
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('BUILD ESTIMATE', 18, 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Construction estimation & BOQ management', 18, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('PRELIMINARY QUOTATION', pageWidth - 18, 22, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, pageWidth - 18, 29, { align: 'right' });
  doc.line(18, 36, pageWidth - 18, 36);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('CLIENT', 18, 48);
  doc.text('PROJECT', 90, 48);
  doc.text('LOCATION', 155, 48);
  doc.setFont('helvetica', 'normal');
  doc.text(project.client || '—', 18, 55);
  doc.text(project.name || '—', 90, 55);
  doc.text(project.location || '—', 155, 55);

  let y = 70;
  doc.setFillColor(245, 247, 249);
  doc.rect(18, y, pageWidth - 36, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('#', 21, y + 6);
  doc.text('DESCRIPTION', 32, y + 6);
  doc.text('UNIT', 112, y + 6);
  doc.text('QTY', 132, y + 6);
  doc.text('RATE', 153, y + 6);
  doc.text('AMOUNT', 177, y + 6);

  y += 15;
  doc.setFont('helvetica', 'normal');
  project.boq.forEach((item, index) => {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    doc.text(String(index + 1), 21, y);
    doc.text(doc.splitTextToSize(item.description || '—', 73)[0], 32, y);
    doc.text(item.unit, 112, y);
    doc.text(String(item.quantity), 132, y);
    doc.text(money(item.rate), 153, y);
    doc.text(money(item.quantity * item.rate), 177, y);
    y += 7;
  });

  y += 5;
  doc.line(110, y, pageWidth - 18, y);
  y += 8;
  const summaryRows: Array<[string, number]> = [
    ['Direct Cost', estimate.direct],
    [`Overhead (${overhead}%)`, estimate.overheadAmount],
    [`Profit (${profit}%)`, estimate.profitAmount],
    [`Discount (${discount}%)`, -estimate.discountAmount],
    [`Tax (${tax}%)`, estimate.taxAmount],
  ];
  doc.setFontSize(9);
  summaryRows.forEach(([label, value]) => {
    doc.text(label, 115, y);
    doc.text(money(value), pageWidth - 18, y, { align: 'right' });
    y += 7;
  });

  doc.setFillColor(17, 24, 39);
  doc.rect(110, y, pageWidth - 128, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('GRAND TOTAL', 115, y + 8);
  doc.text(money(estimate.grandTotal), pageWidth - 22, y + 8, { align: 'right' });
  doc.setTextColor(23, 32, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('This is a preliminary estimate and should be reviewed before commercial use.', 18, 285);
  doc.save(`${slugify(project.name) || 'project'}-quotation.pdf`);
};
