import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatExpDisplay } from './utils';

export interface ExpiredPdfItem {
  depo: string;
  kategori: string;
  jenis: string;
  namaObat: string;
  namaPabrik: string;
  noBatch: string;
  stockFisik: string;
  exp: string;
  expStatus: 'expired' | 'near';
}

export function downloadExpiredPdf(params: {
  depoLabel: string;
  statusLabel: string;
  items: ExpiredPdfItem[];
}): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 12;

  // Title block
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('DAFTAR OBAT EXPIRED & MENDEKATI EXPIRED', marginX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  doc.text(
    `DEPO / UNIT: ${params.depoLabel}   |   FILTER: ${params.statusLabel}   |   DICETAK: ${printedAt}`,
    marginX,
    20
  );

  // Subtle divider line
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.line(marginX, 23, pageWidth - marginX, 23);

  // Legend line
  doc.setFontSize(7.5);
  doc.setFillColor(252, 165, 165);
  doc.rect(marginX, 25.5, 4, 3, 'F');
  doc.setTextColor(127, 29, 29);
  doc.text('Merah: Expired (<= 2026)', marginX + 5.5, 28);

  doc.setFillColor(253, 224, 71);
  doc.rect(marginX + 46, 25.5, 4, 3, 'F');
  doc.setTextColor(113, 63, 18);
  doc.text('Kuning: Mendekati Expired (Jan-Jun 2027)', marginX + 51.5, 28);

  const body = params.items.map((item, idx) => [
    String(idx + 1),
    item.depo,
    item.kategori,
    item.jenis,
    item.namaObat || '-',
    item.namaPabrik || '-',
    item.noBatch || '-',
    item.stockFisik !== '' ? item.stockFisik : '-',
    formatExpDisplay(item.exp),
    item.expStatus === 'expired' ? 'EXPIRED' : 'MENDEKATI',
  ]);

  autoTable(doc, {
    startY: 31,
    margin: { left: marginX, right: marginX, bottom: 12 },
    head: [
      [
        'NO',
        'DEPO / UNIT',
        'KATEGORI',
        'JENIS',
        'NAMA OBAT',
        'NAMA PABRIK',
        'NO BATCH',
        'STOCK FISIK',
        'EXPIRED DATE',
        'STATUS',
      ],
    ],
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: { top: 2.2, right: 2.2, bottom: 2.2, left: 2.2 },
      lineColor: [30, 41, 59],
      lineWidth: 0.2,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
      lineColor: [15, 23, 42],
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 38 },
      2: { cellWidth: 26 },
      3: { halign: 'center', cellWidth: 18 },
      4: { cellWidth: 56 },
      5: { cellWidth: 34 },
      6: { halign: 'center', cellWidth: 24 },
      7: { halign: 'right', cellWidth: 18 },
      8: { halign: 'center', cellWidth: 26 },
      9: { halign: 'center', cellWidth: 23 },
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const rowItem = params.items[data.row.index];
      if (!rowItem) return;

      const isExpired = rowItem.expStatus === 'expired';
      if (isExpired) {
        data.cell.styles.fillColor = [254, 226, 226];
        if (data.column.index === 8 || data.column.index === 9) {
          data.cell.styles.fillColor = [252, 165, 165];
          data.cell.styles.textColor = [127, 29, 29];
          data.cell.styles.fontStyle = 'bold';
        }
      } else {
        data.cell.styles.fillColor = [254, 249, 195];
        if (data.column.index === 8 || data.column.index === 9) {
          data.cell.styles.fillColor = [253, 224, 71];
          data.cell.styles.textColor = [113, 63, 18];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `Halaman ${data.pageNumber} dari ${pageCount}`,
        pageWidth - marginX,
        doc.internal.pageSize.getHeight() - 6,
        { align: 'right' }
      );
    },
  });

  const safeName = `OBAT_EXPIRED_${params.depoLabel}`.replace(/[^a-zA-Z0-9_\-]+/g, '_');
  doc.save(`${safeName}.pdf`);
}
