import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatExpDisplay, getExpiryStatus } from './utils';

export interface BlankoPdfItem {
  namaObat: string;
  namaPabrik: string;
  noBatch: string;
  stockFisik: string;
  stockKom: string;
  selisih: number;
  exp: string;
  ket: string;
}

export function downloadBlankoPdf(params: {
  periode: string;
  depo: string;
  kategori: string;
  petugas?: string;
  items: BlankoPdfItem[];
  extraBlankRows?: number;
}): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 10;

  // Authentic Blanko SO Header (Page 1) matching blanko_SO template
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('STOCK', marginX, 16);
  doc.text('OPNAME', marginX, 23);

  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(9);
  doc.text(`PERIODE : ${params.periode || '-'}`, marginX, 29);

  if (params.petugas && params.petugas.trim() !== '') {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Petugas: ${params.petugas.trim()}`, pageWidth - marginX, 29, {
      align: 'right',
    });
  }

  // Split DEPO & KATEGORI underlined lines matching original template
  const depoY = 38;
  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(9);
  doc.text('DEPO :', marginX, depoY);
  doc.setFont('helvetica', 'bold');
  doc.text((params.depo || '').toUpperCase(), marginX + 14, depoY);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.45);
  doc.line(marginX, depoY + 1.5, marginX + 86, depoY + 1.5);

  const katX = pageWidth - marginX - 78;
  doc.setFont('helvetica', 'bolditalic');
  doc.text('KATEGORI :', katX, depoY);
  doc.setFont('helvetica', 'bold');
  doc.text((params.kategori || '').toUpperCase(), katX + 21, depoY);
  doc.line(katX, depoY + 1.5, pageWidth - marginX, depoY + 1.5);

  const blankCount = Math.max(0, params.extraBlankRows ?? 0);

  const filledBody = params.items.map((item, idx) => {
    const hasStock = item.stockFisik !== '' || item.stockKom !== '';
    const selisihText = !hasStock
      ? ''
      : item.selisih > 0
        ? `+${item.selisih}`
        : String(item.selisih);
    return [
      String(idx + 1),
      item.namaObat,
      item.namaPabrik,
      item.noBatch,
      item.stockFisik,
      item.stockKom,
      selisihText,
      item.exp ? formatExpDisplay(item.exp) : '',
      item.ket,
    ];
  });

  const blankBody = Array.from({ length: blankCount }, () => [
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
  ]);

  const body = [...filledBody, ...blankBody];

  autoTable(doc, {
    startY: 43,
    margin: { left: marginX, right: marginX, top: 12, bottom: 10 },
    head: [
      [
        { content: 'NO', rowSpan: 2, styles: { valign: 'middle' } },
        { content: 'NAMA OBAT', rowSpan: 2, styles: { valign: 'middle' } },
        { content: 'NAMA PABRIK', rowSpan: 2, styles: { valign: 'middle' } },
        { content: 'NO BATCH', rowSpan: 2, styles: { valign: 'middle' } },
        { content: 'STOCK', colSpan: 3, styles: { halign: 'center' } },
        { content: 'EXPIRED\nDATE', rowSpan: 2, styles: { valign: 'middle' } },
        { content: 'KET', rowSpan: 2, styles: { valign: 'middle' } },
      ],
      [
        { content: 'FISIK', styles: { halign: 'center' } },
        { content: 'KOM', styles: { halign: 'center' } },
        { content: 'SELISIH', styles: { halign: 'center' } },
      ],
    ],
    body,
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: { top: 2, right: 1.8, bottom: 2, left: 1.8 },
      minCellHeight: 6.8,
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      textColor: [0, 0, 0],
      valign: 'middle',
      fillColor: [255, 255, 255],
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bolditalic',
      fontSize: 7.2,
      halign: 'center',
      lineColor: [0, 0, 0],
      lineWidth: 0.35,
      cellPadding: { top: 1.6, right: 1, bottom: 1.6, left: 1 },
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 52 },
      2: { cellWidth: 28 },
      3: { halign: 'center', cellWidth: 22 },
      4: { halign: 'right', cellWidth: 14 },
      5: { halign: 'right', cellWidth: 14 },
      6: { halign: 'right', cellWidth: 15 },
      7: { halign: 'center', cellWidth: 22 },
      8: { halign: 'center', cellWidth: 14 },
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const rowItem = params.items[data.row.index];
      if (!rowItem) return;

      const expStatus = getExpiryStatus(rowItem.exp);
      if (expStatus === 'expired') {
        data.cell.styles.fillColor = [254, 226, 226];
        if (data.column.index === 7) {
          data.cell.styles.fillColor = [252, 165, 165];
          data.cell.styles.textColor = [127, 29, 29];
          data.cell.styles.fontStyle = 'bold';
        }
      } else if (expStatus === 'near') {
        data.cell.styles.fillColor = [254, 249, 195];
        if (data.column.index === 7) {
          data.cell.styles.fillColor = [253, 224, 71];
          data.cell.styles.textColor = [113, 63, 18];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    tableLineColor: [0, 0, 0],
    tableLineWidth: 0.45,
  });

  const safeName = `BLANKO_SO_${params.depo}_${params.kategori}`.replace(/[^a-zA-Z0-9_\-]+/g, '_');
  doc.save(`${safeName}.pdf`);
}
