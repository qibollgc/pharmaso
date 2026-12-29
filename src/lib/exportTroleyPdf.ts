import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatExpDisplay, getExpiryStatus } from './utils';

export interface TroleyPdfRow {
  laci: string;
  namaBarang: string;
  satuan: string;
  standar: number;
  jumlah: string;
  exp: string;
}

export function downloadTroleyPdf(params: {
  roomName: string;
  tabelLabel: string;
  petugas: string;
  noKunci: string;
  tanggalCek: string;
  rows: TroleyPdfRow[];
}): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 12;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('DAFTAR CEK TROLI EMERGENSI', marginX, 14);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(params.roomName.toUpperCase(), marginX, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Acuan: ${params.tabelLabel}   |   Tanggal Cek: ${params.tanggalCek || '-'}   |   No. Kunci: ${params.noKunci || '-'}   |   Petugas: ${params.petugas || '-'}`,
    marginX,
    25.5
  );

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.line(marginX, 28, pageWidth - marginX, 28);

  const grouped = new Map<string, TroleyPdfRow[]>();
  params.rows.forEach((r) => {
    if (!grouped.has(r.laci)) grouped.set(r.laci, []);
    grouped.get(r.laci)!.push(r);
  });

  const tableBody: Array<Array<string | { content: string; colSpan?: number; styles?: Record<string, unknown> }>> = [];
  const rowMeta: Array<{ isGroup?: boolean; expStatus?: 'expired' | 'near' | 'ok' | null }> = [];

  grouped.forEach((items, laci) => {
    tableBody.push([
      {
        content: laci.toUpperCase(),
        colSpan: 6,
        styles: {
          fillColor: [241, 245, 249],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'left',
        },
      },
    ]);
    rowMeta.push({ isGroup: true });

    items.forEach((item, idx) => {
      tableBody.push([
        String(idx + 1),
        item.namaBarang,
        item.satuan,
        String(item.standar),
        item.jumlah,
        formatExpDisplay(item.exp) === '-' ? '' : formatExpDisplay(item.exp),
      ]);
      rowMeta.push({ expStatus: getExpiryStatus(item.exp) });
    });
  });

  autoTable(doc, {
    startY: 31,
    margin: { left: marginX, right: marginX, bottom: 12 },
    head: [['NO', 'NAMA OBAT / BMHP', 'SATUAN', 'STANDAR', 'JUMLAH', 'EXPIRED DATE']],
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: { top: 2, right: 2.2, bottom: 2, left: 2.2 },
      lineColor: [30, 41, 59],
      lineWidth: 0.2,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 92 },
      2: { halign: 'center', cellWidth: 22 },
      3: { halign: 'center', cellWidth: 18 },
      4: { halign: 'center', cellWidth: 16 },
      5: { halign: 'center', cellWidth: 28 },
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const meta = rowMeta[data.row.index];
      if (!meta || meta.isGroup) return;
      if (meta.expStatus === 'expired') {
        data.cell.styles.fillColor = [254, 226, 226];
        if (data.column.index === 5) {
          data.cell.styles.fillColor = [252, 165, 165];
          data.cell.styles.textColor = [127, 29, 29];
          data.cell.styles.fontStyle = 'bold';
        }
      } else if (meta.expStatus === 'near') {
        data.cell.styles.fillColor = [254, 249, 195];
        if (data.column.index === 5) {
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
      doc.text(
        `Halaman ${data.pageNumber} dari ${pageCount}`,
        pageWidth - marginX,
        doc.internal.pageSize.getHeight() - 6,
        { align: 'right' }
      );
    },
  });

  const safeName = `TROLI_${params.roomName}`.replace(/[^a-zA-Z0-9_\-]+/g, '_');
  doc.save(`${safeName}.pdf`);
}
