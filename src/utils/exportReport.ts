import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { Transaction, Wallet } from '../types/finance';
import { CategorySummary } from './analytics';
import { formatNumber, formatTHB, formatThaiDate } from './format';

export interface ReportExportPayload {
  title: string;
  periodLabel: string;
  userName: string;
  income: number;
  expense: number;
  netSavings: number;
  transactions: Transaction[];
  categoryBreakdown: CategorySummary[];
  wallets: Wallet[];
}

export function exportReportToExcel(payload: ReportExportPayload): void {
  const walletMap = new Map(payload.wallets.map((w) => [w.id, w.name]));

  const summaryRows = [
    ['รายงานสรุปการเงินส่วนบุคคล — MONEY TRACKER'],
    ['ผู้ใช้งาน', payload.userName],
    ['ช่วงเวลา', payload.periodLabel],
    ['วันที่ส่งออก', formatThaiDate(new Date().toISOString().slice(0, 10))],
    [],
    ['รายการสรุป', 'จำนวนเงิน (บาท)'],
    ['รายรับรวม', payload.income],
    ['รายจ่ายรวม', payload.expense],
    ['ยอดคงเหลือสุทธิ', payload.netSavings],
    ['จำนวนรายการทั้งหมด', payload.transactions.length],
  ];

  const txRows = payload.transactions.map((tx) => ({
    วันที่: tx.date,
    เวลา: tx.time,
    ประเภท:
      tx.type === 'income' ? 'รายรับ' : tx.type === 'expense' ? 'รายจ่าย' : 'โอนระหว่างกระเป๋า',
    หมวดหมู่: tx.category,
    จำนวนเงิน: tx.type === 'expense' ? -tx.amount : tx.amount,
    กระเป๋าเงิน: walletMap.get(tx.walletId) || '-',
    กระเป๋าปลายทาง: tx.toWalletId ? walletMap.get(tx.toWalletId) || '-' : '-',
    ช่องทางชำระเงิน: tx.paymentMethod,
    รายละเอียด: tx.note || '-',
  }));

  const catRows = payload.categoryBreakdown.map((c) => ({
    หมวดหมู่รายจ่าย: c.category,
    จำนวนครั้ง: c.count,
    ยอดรวม_บาท: c.amount,
    สัดส่วน_เปอร์เซ็นต์: Number(c.percent.toFixed(2)),
  }));

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'สรุปภาพรวม');

  const wsTx = XLSX.utils.json_to_sheet(
    txRows.length > 0
      ? txRows
      : [{ หมายเหตุ: 'ไม่มีรายการธุรกรรมในช่วงเวลานี้' }]
  );
  wsTx['!cols'] = [
    { wch: 12 },
    { wch: 8 },
    { wch: 18 },
    { wch: 24 },
    { wch: 14 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTx, 'รายการธุรกรรม');

  const wsCat = XLSX.utils.json_to_sheet(
    catRows.length > 0 ? catRows : [{ หมายเหตุ: 'ไม่มีรายจ่ายตามหมวดหมู่' }]
  );
  wsCat['!cols'] = [{ wch: 26 }, { wch: 12 }, { wch: 16 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsCat, 'สรุปตามหมวดหมู่');

  const fileName = `MoneyTracker_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

/**
 * Renders Thai financial report directly onto high-DPI HTML5 Canvas so native browser Thai
 * font shaping works flawlessly, then embeds pages cleanly into an A4 PDF via jsPDF.
 */
export async function exportReportToPDF(payload: ReportExportPayload): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }

  const walletMap = new Map(payload.wallets.map((w) => [w.id, w.name]));
  const pageWidth = 1240; // A4 @ ~150dpi
  const pageHeight = 1754;
  const margin = 72;
  const contentWidth = pageWidth - margin * 2;
  const fontFamily = '"IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif';
  const monoFamily = '"IBM Plex Mono", "IBM Plex Sans Thai", monospace';

  const pages: HTMLCanvasElement[] = [];

  const createPage = (pageNum: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidth, pageHeight);

    // Subtle footer
    ctx.fillStyle = '#94a3b8';
    ctx.font = `400 18px ${fontFamily}`;
    ctx.fillText('MONEY TRACKER – Daily Income & Expense', margin, pageHeight - 36);
    ctx.textAlign = 'right';
    ctx.fillText(`หน้า ${pageNum}`, pageWidth - margin, pageHeight - 36);
    ctx.textAlign = 'left';

    pages.push(canvas);
    return ctx;
  };

  let pageNum = 1;
  let ctx = createPage(pageNum);
  let y = margin;

  // Header
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 36px ${fontFamily}`;
  ctx.fillText(payload.title, margin, y + 32);
  y += 54;

  ctx.fillStyle = '#475569';
  ctx.font = `400 22px ${fontFamily}`;
  ctx.fillText(`บัญชี: ${payload.userName}   ·   ช่วงเวลา: ${payload.periodLabel}`, margin, y + 20);
  y += 38;

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(pageWidth - margin, y);
  ctx.stroke();
  y += 32;

  // 3 Summary Cards
  const cardGap = 20;
  const cardW = (contentWidth - cardGap * 2) / 3;
  const cardH = 116;
  const cards = [
    { label: 'รายรับรวม', value: `+${formatTHB(payload.income)}`, color: '#16a34a', bg: '#f0fdf4' },
    { label: 'รายจ่ายรวม', value: `-${formatTHB(payload.expense)}`, color: '#dc2626', bg: '#fef2f2' },
    {
      label: 'ยอดคงเหลือสุทธิ',
      value: `${payload.netSavings >= 0 ? '+' : ''}${formatTHB(payload.netSavings)}`,
      color: payload.netSavings >= 0 ? '#0f172a' : '#dc2626',
      bg: '#f8fafc',
    },
  ];

  cards.forEach((c, idx) => {
    const x = margin + idx * (cardW + cardGap);
    ctx.fillStyle = c.bg;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = `500 20px ${fontFamily}`;
    ctx.fillText(c.label, x + 22, y + 40);

    ctx.fillStyle = c.color;
    ctx.font = `700 30px ${monoFamily}`;
    ctx.fillText(c.value, x + 22, y + 86);
  });

  y += cardH + 40;

  // Category Breakdown Section
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 26px ${fontFamily}`;
  ctx.fillText('สรุปรายจ่ายแยกตามหมวดหมู่', margin, y + 24);
  y += 46;

  if (payload.categoryBreakdown.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 20px ${fontFamily}`;
    ctx.fillText('ไม่มีข้อมูลรายจ่ายในช่วงเวลานี้', margin, y + 20);
    y += 44;
  } else {
    for (const cat of payload.categoryBreakdown.slice(0, 9)) {
      ctx.fillStyle = '#1e293b';
      ctx.font = `500 20px ${fontFamily}`;
      ctx.fillText(cat.category, margin, y + 20);

      // Bar
      const barX = margin + 320;
      const barMaxW = 460;
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.roundRect(barX, y + 5, barMaxW, 18, 9);
      ctx.fill();

      const fillW = Math.max(8, (cat.percent / 100) * barMaxW);
      ctx.fillStyle = cat.color || '#dc2626';
      ctx.beginPath();
      ctx.roundRect(barX, y + 5, fillW, 18, 9);
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `600 20px ${monoFamily}`;
      ctx.fillText(
        `${formatTHB(cat.amount)} (${cat.percent.toFixed(1)}%)`,
        pageWidth - margin,
        y + 20
      );
      ctx.textAlign = 'left';
      y += 38;
    }
    y += 24;
  }

  // Transactions Table
  const drawTableHeader = () => {
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 26px ${fontFamily}`;
    ctx.fillText('รายการธุรกรรม', margin, y + 24);
    y += 44;

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(margin, y, contentWidth, 42);
    ctx.fillStyle = '#475569';
    ctx.font = `600 18px ${fontFamily}`;
    ctx.fillText('วันที่/เวลา', margin + 12, y + 27);
    ctx.fillText('หมวดหมู่', margin + 195, y + 27);
    ctx.fillText('รายละเอียด / กระเป๋าเงิน', margin + 455, y + 27);
    ctx.textAlign = 'right';
    ctx.fillText('จำนวนเงิน', pageWidth - margin - 12, y + 27);
    ctx.textAlign = 'left';
    y += 46;
  };

  if (y > pageHeight - 240) {
    pageNum += 1;
    ctx = createPage(pageNum);
    y = margin;
  }
  drawTableHeader();

  if (payload.transactions.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 20px ${fontFamily}`;
    ctx.fillText('ไม่มีรายการธุรกรรมในช่วงเวลานี้', margin + 12, y + 28);
  } else {
    for (const tx of payload.transactions) {
      if (y > pageHeight - 100) {
        pageNum += 1;
        ctx = createPage(pageNum);
        y = margin;
        drawTableHeader();
      }

      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(margin, y + 40);
      ctx.lineTo(pageWidth - margin, y + 40);
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.font = `400 17px ${monoFamily}`;
      ctx.fillText(`${tx.date} ${tx.time}`, margin + 12, y + 26);

      ctx.fillStyle = '#0f172a';
      ctx.font = `500 18px ${fontFamily}`;
      const catText = tx.category.length > 20 ? `${tx.category.slice(0, 19)}…` : tx.category;
      ctx.fillText(catText, margin + 195, y + 26);

      const walletName = walletMap.get(tx.walletId) || '';
      const descRaw = tx.note ? `${tx.note} (${walletName})` : walletName || '-';
      const desc = descRaw.length > 32 ? `${descRaw.slice(0, 31)}…` : descRaw;
      ctx.fillStyle = '#64748b';
      ctx.font = `400 17px ${fontFamily}`;
      ctx.fillText(desc, margin + 455, y + 26);

      ctx.textAlign = 'right';
      ctx.font = `600 19px ${monoFamily}`;
      if (tx.type === 'income') {
        ctx.fillStyle = '#16a34a';
        ctx.fillText(`+${formatNumber(tx.amount)} ฿`, pageWidth - margin - 12, y + 26);
      } else if (tx.type === 'expense') {
        ctx.fillStyle = '#dc2626';
        ctx.fillText(`-${formatNumber(tx.amount)} ฿`, pageWidth - margin - 12, y + 26);
      } else {
        ctx.fillStyle = '#0284c7';
        ctx.fillText(`⇄ ${formatNumber(tx.amount)} ฿`, pageWidth - margin - 12, y + 26);
      }
      ctx.textAlign = 'left';

      y += 42;
    }
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/png', 0.95);
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH);
  });

  pdf.save(`MoneyTracker_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}
