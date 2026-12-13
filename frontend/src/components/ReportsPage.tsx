import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronDown, Download, FileText, MoreHorizontal, Printer, RefreshCw, Sheet } from 'lucide-react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  createScheduledReport,
  deleteScheduledReport,
  fetchDashboard,
  fetchSalesGoal,
  fetchScheduledReports,
  runScheduledReport,
  saveSalesGoal,
  updateScheduledReport,
  type SalesGoal,
} from '../lib/crmApi';

const colors = ['#2f7c70', '#4f8fc0', '#d99545', '#a75d78', '#7d6ba6', '#6b7280'];

type ReportWidgetMenuProps = {
  title: string;
  onRefresh: () => void;
  onNotice: (message: string) => void;
  downloadText: string;
};

function ReportWidgetMenu({ title, onRefresh, onNotice, downloadText }: ReportWidgetMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [open]);

  function downloadWidget() {
    const blob = new Blob([downloadText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    setOpen(false);
  }

  return <div ref={menuRef} className="dashboard-widget-menu-wrap">
    <button type="button" className="dashboard-widget-menu-trigger" title={`${title} actions`} aria-label={`${title} actions`} onClick={() => setOpen((current) => !current)}><MoreHorizontal size={19} /></button>
    {open && <div className="dashboard-widget-menu" role="menu">
      <button type="button" onClick={() => { onRefresh(); onNotice(`${title} refreshed.`); setOpen(false); }}><RefreshCw size={14} /> Refresh live data</button>
      <button type="button" onClick={() => { window.print(); setOpen(false); }}><Printer size={14} /> Print</button>
      <button type="button" onClick={downloadWidget}><Download size={14} /> Download CSV</button>
    </div>}
  </div>;
}

function ReportLeadTargetGauge({ current, target }: { current: number; target: number }) {
  const progress = Math.min(100, target > 0 ? (current / target) * 100 : 0);
  const remaining = Math.max(0, target - current);
  const angle = -90 + progress * 1.8;
  return <div className="lead-target-gauge" aria-label={`Lead generation target: ${current} of ${target}`}>
    <div className="lead-target-arc" style={{ '--lead-progress': `${progress * 1.8}deg` } as React.CSSProperties}>
      <span className="lead-target-needle" style={{ transform: `translateX(-50%) rotate(${angle}deg)` }} aria-hidden="true" />
      <strong>{current.toLocaleString('en-IN')}</strong>
    </div>
    <div className="lead-target-scale"><span>0</span><span>Target: {target.toLocaleString('en-IN')}</span></div>
    <div className="lead-target-remaining">Remaining: {remaining.toLocaleString('en-IN')}</div>
  </div>;
}

function money(value: number) {
  if (!Number.isFinite(Number(value))) return '₹0';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function sanitizeFilename(name: string) {
  return name.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'enzo-report';
}

function formatDateTime(date = new Date()) {
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
}

function cleanValue(value: unknown, fallback = '—') {
  if (value === null || value === undefined || value === 'null' || value === 'undefined' || value === '') {
    return fallback;
  }
  if (typeof value === 'number' && Number.isNaN(value)) {
    return fallback;
  }
  return String(value);
}

function buildSummaryRows(data: any) {
  return [
    ['Total Leads', cleanValue(data.totalLeads, '0')],
    ['Converted Leads', cleanValue(data.convertedLeads, '0')],
    ['Total Deals', cleanValue(data.totalDeals, '0')],
    ['Open Deals', cleanValue(data.openOpportunities, '0')],
    ['Pipeline Value', money(Number(data.activePipelineValue ?? 0))],
    ['Won Deal Value', money(Number(data.wonDealValue ?? 0))],
    ['Total Invoiced', money(Number(data.invoiceTotal ?? 0))],
    ['Paid Amount', money(Number(data.totalPaid ?? 0))],
    ['Outstanding', money(Number(data.outstandingAmount ?? 0))],
    ['Overdue', money(Number(data.overdueAmount ?? 0))],
    ['Quotes', cleanValue(data.totalQuotes, '0')],
    ['Payments', cleanValue(data.totalPayments, '0')],
  ];
}

function buildModuleRows(data: any) {
  return Object.entries(data.moduleCounts ?? {}).map(([module, count]) => [module, cleanValue(count, '0')]);
}

function buildTrendRows(data: any) {
  return Object.entries(data.trend ?? {}).map(([month, records]) => [month, cleanValue(records, '0')]);
}

function buildStatusRows(data: any) {
  return Object.entries(data.statusBreakdown ?? {}).flatMap(([module, values]) => Object.entries(values ?? {}).map(([status, value]) => [module, status, cleanValue(value, '0')]));
}

function csvEscape(value: unknown) {
  const text = cleanValue(value, '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows: Array<Array<unknown>>) {
  return rows.map((row) => row.map((cell) => csvEscape(cell)).join(',')).join('\n');
}

function getReportFilename(extension: string) {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${sanitizeFilename('enzo-sales-report')}-${stamp}.${extension}`;
}

function drawReportHeader(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('ENZO CRM', margin, 48);
  doc.setFontSize(24);
  doc.text('SALES REPORT', margin, 72);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Generated: ${formatDateTime()}`, margin, 96);
  doc.text('Filter: Current live dashboard view', pageWidth - margin - 170, 96);

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, 104, pageWidth - margin, 104);
}

function drawReportFooter(doc: jsPDF, pageNumber: number, totalPages: number) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  doc.setDrawColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Enzo CRM | Page ${pageNumber} of ${totalPages}`, margin, pageHeight - 22);
}

function drawPdfValue(doc: jsPDF, value: string, x: number, y: number) {
  if (!value.startsWith('₹')) {
    doc.text(value, x, y);
    return;
  }

  // jsPDF's built-in fonts map U+20B9 incorrectly; paint the Rupee glyph as vector lines.
  const symbolX = x + 1;
  doc.setLineWidth(0.8);
  doc.line(symbolX, y - 9, symbolX + 9, y - 9);
  doc.line(symbolX, y - 6, symbolX + 9, y - 6);
  doc.line(symbolX + 5, y - 9, symbolX + 3, y - 2);
  doc.line(symbolX + 3, y - 2, symbolX + 9, y + 2);
  doc.text(value.slice(1), x + 14, y);
  doc.setLineWidth(0.2);
}

function drawSummaryCard(doc: jsPDF, x: number, y: number, width: number, height: number, title: string, value: string) {
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, width, height, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(title, x + 14, y + 20);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  drawPdfValue(doc, value, x + 14, y + 42);
}

function renderPdfMetricTable(doc: jsPDF, rows: Array<[string, string]>, x: number, y: number, width: number) {
  const rowHeight = 20;
  const colWidths = [width * 0.62, width * 0.38];

  doc.setFillColor(243, 244, 246);
  doc.setDrawColor(203, 213, 225);
  doc.rect(x, y, width, rowHeight, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text('Metric', x + 12, y + 14);
  doc.text('Value', x + colWidths[0] + 12, y + 14);

  let currentY = y + rowHeight;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(31, 41, 55);

  rows.forEach(([label, value]) => {
    const labelText = doc.splitTextToSize(label, colWidths[0] - 18);
    const valueText = doc.splitTextToSize(value, colWidths[1] - 18);
    const blockHeight = Math.max(16, Math.max(labelText.length, valueText.length) * 10 + 8);

    doc.rect(x, currentY, colWidths[0], blockHeight);
    doc.rect(x + colWidths[0], currentY, colWidths[1], blockHeight);
    doc.text(labelText, x + 10, currentY + 12);
    drawPdfValue(doc, valueText[0], x + colWidths[0] + 10, currentY + 12);
    currentY += blockHeight;
  });
}

function renderPdfModuleTable(doc: jsPDF, rows: Array<[string, string]>, x: number, y: number, width: number, pageHeight: number) {
  const rowHeightBase = 22;
  const colWidths = [width * 0.7, width * 0.3];

  const drawHeader = (currentY: number) => {
    doc.setFillColor(243, 244, 246);
    doc.setDrawColor(203, 213, 225);
    doc.rect(x, currentY, colWidths[0], rowHeightBase, 'F');
    doc.rect(x + colWidths[0], currentY, colWidths[1], rowHeightBase, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(17, 24, 39);
    doc.text('Module', x + 10, currentY + 14);
    doc.text('Count', x + colWidths[0] + 10, currentY + 14);
  };

  let currentY = y;
  let firstRowOnPage = true;

  for (let index = 0; index < rows.length; index += 1) {
    const [module, count] = rows[index];
    const moduleText = doc.splitTextToSize(module, colWidths[0] - 18);
    const valueText = doc.splitTextToSize(count, colWidths[1] - 18);
    const cellHeight = Math.max(rowHeightBase, Math.max(moduleText.length, valueText.length) * 10 + 10);

    if (currentY + cellHeight > pageHeight - 54) {
      doc.addPage();
      currentY = 48;
      drawHeader(currentY);
      currentY += rowHeightBase;
      firstRowOnPage = false;
    }

    if (firstRowOnPage) {
      drawHeader(currentY);
      currentY += rowHeightBase;
      firstRowOnPage = false;
    }

    doc.setDrawColor(203, 213, 225);
    doc.rect(x, currentY, colWidths[0], cellHeight);
    doc.rect(x + colWidths[0], currentY, colWidths[1], cellHeight);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(moduleText, x + 10, currentY + 12);
    doc.text(valueText, x + colWidths[0] + 10, currentY + 12);
    currentY += cellHeight;
  }
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function createPrintableHtml(data: any) {
  const summaryRows = buildSummaryRows(data);
  const moduleRows = buildModuleRows(data);
  const trendRows = buildTrendRows(data);
  const statusRows = buildStatusRows(data);

  const summaryTable = summaryRows.map(([label, value]) => `
    <tr>
      <td>${label}</td>
      <td>${value}</td>
    </tr>
  `).join('');

  const moduleTable = moduleRows.length ? moduleRows.map(([module, count]) => `
    <tr>
      <td>${module}</td>
      <td>${count}</td>
    </tr>
  `).join('') : '<tr><td colspan="2">No records found for the selected filters.</td></tr>';

  const trendTable = trendRows.length ? trendRows.map(([month, count]) => `
    <tr>
      <td>${month}</td>
      <td>${count}</td>
    </tr>
  `).join('') : '<tr><td colspan="2">No trend data available.</td></tr>';

  const statusTable = statusRows.length ? statusRows.map(([module, status, count]) => `
    <tr>
      <td>${module}</td>
      <td>${status}</td>
      <td>${count}</td>
    </tr>
  `).join('') : '<tr><td colspan="3">No status breakdown available.</td></tr>';

  return `<!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Enzo CRM Report</title>
        <style>
          * { box-sizing: border-box; }
          body { margin: 0; font-family: Arial, sans-serif; color: #1f2937; background: #fff; }
          .print-shell { max-width: 980px; margin: 0 auto; padding: 36px 28px 40px; }
          h1 { margin: 0; font-size: 26px; letter-spacing: 0.04em; }
          .meta { margin-top: 14px; color: #4b5563; font-size: 12px; }
          .section { margin-top: 30px; }
          .section h2 { margin: 0 0 12px; font-size: 18px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th, td { padding: 10px 12px; border: 1px solid #d1d5db; text-align: left; vertical-align: top; font-size: 12px; }
          th { background: #f3f4f6; font-weight: 700; }
          .summary-table td:last-child { text-align: right; }
          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .print-shell { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="print-shell">
          <h1>ENZO CRM</h1>
          <h2>Sales Report</h2>
          <div class="meta">Generated: ${formatDateTime()}<br />Filter state: Current live dashboard view</div>

          <div class="section">
            <h2>Summary</h2>
            <table class="summary-table">
              <thead><tr><th>Metric</th><th>Value</th></tr></thead>
              <tbody>${summaryTable}</tbody>
            </table>
          </div>

          <div class="section">
            <h2>Records by module</h2>
            <table>
              <thead><tr><th>Module</th><th>Count</th></tr></thead>
              <tbody>${moduleTable}</tbody>
            </table>
          </div>

          <div class="section">
            <h2>Record trend</h2>
            <table>
              <thead><tr><th>Month</th><th>Count</th></tr></thead>
              <tbody>${trendTable}</tbody>
            </table>
          </div>

          <div class="section">
            <h2>Status breakdown</h2>
            <table>
              <thead><tr><th>Module</th><th>Status</th><th>Count</th></tr></thead>
              <tbody>${statusTable}</tbody>
            </table>
          </div>
        </div>
      </body>
    </html>`;
}

function exportPdfReport(data: any) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  const moduleRows: Array<[string, string]> = Object.entries(data.moduleCounts ?? {}).map(([module, count]) => [module, cleanValue(count, '0')]);
  const summaryCards = [
    ['Total Leads', cleanValue(data.totalLeads, '0')],
    ['Total Deals', cleanValue(data.totalDeals, '0')],
    ['Pipeline Value', money(Number(data.activePipelineValue ?? 0))],
    ['Won Deal Value', money(Number(data.wonDealValue ?? 0))],
  ];
  const extraMetrics: Array<[string, string]> = [
    ['Total Invoiced', money(Number(data.invoiceTotal ?? 0))],
    ['Paid Amount', money(Number(data.totalPaid ?? 0))],
    ['Outstanding', money(Number(data.outstandingAmount ?? 0))],
    ['Overdue', money(Number(data.overdueAmount ?? 0))],
    ['Quotes', cleanValue(data.totalQuotes, '0')],
    ['Payments', cleanValue(data.totalPayments, '0')],
  ];

  const cardWidth = (contentWidth - 16) / 2;
  const cardHeight = 68;

  drawReportHeader(doc);

  let y = 120;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(17, 24, 39);
  doc.text('EXECUTIVE SUMMARY', margin, y);
  y += 18;

  summaryCards.forEach(([title, value], index) => {
    const row = Math.floor(index / 2);
    const col = index % 2;
    const x = margin + col * (cardWidth + 16);
    const cardY = y + row * (cardHeight + 16);
    drawSummaryCard(doc, x, cardY, cardWidth, cardHeight, title, String(value));
  });

  y = 120 + 2 * (cardHeight + 16) + 26;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('ADDITIONAL METRICS', margin, y);
  y += 14;
  renderPdfMetricTable(doc, extraMetrics, margin, y, contentWidth);
  y += 20 + extraMetrics.length * 18 + extraMetrics.filter((_, index) => index > 0).length * 12;

  const recordsByModuleTop = y + 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('RECORDS BY MODULE', margin, recordsByModuleTop - 10);

  if (moduleRows.length === 0) {
    const emptyText = 'No records found for the selected filters.';
    const emptyBlock = doc.splitTextToSize(emptyText, contentWidth - 12);
    const emptyY = recordsByModuleTop;
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, emptyY, contentWidth, 28, 'S');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(emptyBlock, margin + 12, emptyY + 16);
  } else {
    const tableTop = recordsByModuleTop;
    renderPdfModuleTable(doc, moduleRows, margin, tableTop, contentWidth, pageHeight);
  }

  const totalPages = doc.getNumberOfPages();
  for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
    doc.setPage(pageNumber);
    drawReportFooter(doc, pageNumber, totalPages);
  }

  doc.save(getReportFilename('pdf'));
}

function exportExcelReport(data: any) {
  const workbook = XLSX.utils.book_new();
  const summaryRows = buildSummaryRows(data);
  const summarySheet = XLSX.utils.aoa_to_sheet([
    ['ENZO CRM'],
    ['Sales Report'],
    ['Generated', formatDateTime()],
    ['Filter state', 'Current live dashboard view'],
    [],
    ['Metric', 'Value'],
    ...summaryRows,
  ]);
  summarySheet['!cols'] = [{ wch: 24 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Report');

  const moduleSheet = XLSX.utils.aoa_to_sheet([
    ['Module', 'Count'],
    ...buildModuleRows(data),
  ]);
  moduleSheet['!cols'] = [{ wch: 24 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(workbook, moduleSheet, 'Module Counts');

  const trendSheet = XLSX.utils.aoa_to_sheet([
    ['Month', 'Records'],
    ...buildTrendRows(data),
  ]);
  trendSheet['!cols'] = [{ wch: 16 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(workbook, trendSheet, 'Trend');

  XLSX.writeFile(workbook, getReportFilename('xlsx'));
}

function exportCsvReport(data: any) {
  const rows = [
    ['Section', 'Metric', 'Value'],
    ...buildSummaryRows(data).map(([label, value]) => ['Summary', label, value]),
    ...buildModuleRows(data).map(([module, count]) => ['Module Counts', module, count]),
    ...buildTrendRows(data).map(([month, count]) => ['Trend', month, count]),
  ];
  const csv = toCsv(rows);
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), getReportFilename('csv'));
}

export function ReportsPage() {
  const queryClient = useQueryClient();
  const period = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, []);
  const { data, isLoading, error, dataUpdatedAt, refetch } = useQuery({
    queryKey: ['reports-dashboard'],
    queryFn: () => fetchDashboard(),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const showModuleReport = true;
  const showStatusReport = true;
  const showTrendReport = true;
  const showLeadTarget = true;
  const leadTarget = 1000;
  const [widgetNotice, setWidgetNotice] = useState('');
  const goalQuery = useQuery({
    queryKey: ['sales-goal', period.year, period.month],
    queryFn: () => fetchSalesGoal(period.year, period.month),
  });
  const schedulesQuery = useQuery({
    queryKey: ['scheduled-reports'],
    queryFn: fetchScheduledReports,
  });
  const [goalTargets, setGoalTargets] = useState({
    revenueTarget: 0,
    leadsTarget: 0,
    dealsTarget: 0,
  });

  useEffect(() => {
    if (!exportOpen) return;
    const closeOnOutsidePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !exportMenuRef.current?.contains(event.target)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointerDown);
  }, [exportOpen]);

  const saveGoal = useMutation({
    mutationFn: () => saveSalesGoal(period.year, period.month, goalTargets),
    onSuccess: (goal) => {
      queryClient.setQueryData(['sales-goal', period.year, period.month], goal);
      setWidgetNotice('Sales goal saved.');
      window.setTimeout(() => setWidgetNotice(''), 2200);
    },
    onError: () => setWidgetNotice('Unable to save sales goal.'),
  });
  const [scheduleName, setScheduleName] = useState('');
  const [scheduleFormat, setScheduleFormat] = useState<'PDF' | 'XLSX'>('PDF');
  const [scheduleFrequency, setScheduleFrequency] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY'>('WEEKLY');
  const [scheduleRecipients, setScheduleRecipients] = useState('');
  const createSchedule = useMutation({
    mutationFn: () => createScheduledReport({
      name: scheduleName,
      format: scheduleFormat,
      frequency: scheduleFrequency,
      recipients: scheduleRecipients,
    }),
    onSuccess: () => {
      setScheduleName('');
      setScheduleRecipients('');
      setWidgetNotice('Scheduled report created.');
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
    },
    onError: (reason) => setWidgetNotice(reason instanceof Error ? reason.message : 'Unable to create scheduled report.'),
  });
  const runSchedule = useMutation({
    mutationFn: (id: string) => runScheduledReport(id),
    onSuccess: () => {
      setWidgetNotice('Scheduled report sent.');
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
    },
    onError: (reason) => setWidgetNotice(reason instanceof Error ? reason.message : 'Unable to run scheduled report.'),
  });
  const toggleSchedule = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => updateScheduledReport(id, { enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] }),
  });
  const removeSchedule = useMutation({
    mutationFn: (id: string) => deleteScheduledReport(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] }),
  });

  useEffect(() => {
    if (!goalQuery.data) return;
    setGoalTargets({
      revenueTarget: Number(goalQuery.data.revenueTarget ?? 0),
      leadsTarget: Number(goalQuery.data.leadsTarget ?? 0),
      dealsTarget: Number(goalQuery.data.dealsTarget ?? 0),
    });
  }, [goalQuery.data]);

  const exportMenuItems = useMemo(() => [
    { id: 'pdf', label: 'Export as PDF', icon: FileText },
    { id: 'xlsx', label: 'Export as Excel', icon: Sheet },
    { id: 'csv', label: 'Export as CSV', icon: Download },
    { id: 'print', label: 'Print Report', icon: Printer },
  ], []);

  async function handleExport(action: 'pdf' | 'xlsx' | 'csv' | 'print') {
    if (!data) return;
    setExporting(true);
    setExportOpen(false);
    try {
      if (action === 'pdf') exportPdfReport(data);
      if (action === 'xlsx') exportExcelReport(data);
      if (action === 'csv') exportCsvReport(data);
      if (action === 'print') {
        const printWindow = window.open('', '_blank', 'width=1200,height=900');
        if (!printWindow) {
          setWidgetNotice('Your browser blocked the print dialog.');
          return;
        }
        printWindow.document.write(createPrintableHtml(data));
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => printWindow.print(), 250);
      }
    } catch {
      setWidgetNotice('Unable to export report.');
    } finally {
      setExporting(false);
    }
  }

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Loading live CRM reports...</div>;
  if (error || !data) return <div className="p-6 text-sm text-rose-600">{error instanceof Error ? error.message : 'Unable to load live CRM reports.'}</div>;

  const moduleData = Object.entries(data.moduleCounts ?? {}).map(([name, value]) => ({ name: name[0].toUpperCase() + name.slice(1), value }));
  const statuses = Object.entries(data.statusBreakdown ?? {}).flatMap(([module, values]) => Object.entries(values).map(([status, value]) => ({ name: `${module} / ${status}`, value })));
  const trendData = Object.entries(data.trend ?? {}).map(([month, records]) => ({ month, records }));
  const notice = (message: string) => { setWidgetNotice(message); window.setTimeout(() => setWidgetNotice(''), 2200); };
  const moduleDownload = ['Module,Records', ...moduleData.map((item) => `${item.name},${item.value}`)].join('\n');
  const statusDownload = ['Status,Records', ...statuses.map((item) => `${item.name},${item.value}`)].join('\n');
  const trendDownload = ['Month,Records', ...trendData.map((item) => `${item.month},${item.records}`)].join('\n');
  const leadDownload = `Metric,Value\nLeads,${data.totalLeads}\nTarget,${leadTarget}\nRemaining,${Math.max(0, leadTarget - Number(data.totalLeads ?? 0))}`;
  const intelligence = data.salesIntelligence;
  const goal = goalQuery.data as SalesGoal | undefined;
  const forecast = intelligence?.forecast ?? { openPipeline: 0, weightedForecast: 0, averageProbability: 0 };
  const monthlyForecast = intelligence?.monthlyForecast ?? [];
  const winLoss = intelligence?.winLoss ?? [];
  const leadSources = intelligence?.leadSourceConversion ?? [];
  const representatives = intelligence?.representativePerformance ?? [];
  const pipelineAging = intelligence?.pipelineAging ?? [];

  return (
    <div className="reports-page space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="text-sm text-slate-500">Analytics</div><h1 className="text-2xl font-semibold text-slate-900">Reports</h1><p className="mt-1 text-sm text-slate-500">Live organization metrics from CRM records.</p></div>
        <div className="reports-header-actions">
          <div ref={exportMenuRef} className="reports-export-wrap">
            <button type="button" className="reports-export-button" onClick={() => setExportOpen((current) => !current)} disabled={exporting}>
              <span>{exporting ? 'Preparing...' : 'Export'}</span>
              <ChevronDown size={15} />
            </button>
            {exportOpen && (
              <div className="reports-export-menu" role="menu" aria-label="Export report options">
                {exportMenuItems.map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" role="menuitem" onClick={() => handleExport(id as 'pdf' | 'xlsx' | 'csv' | 'print')}>
                    <Icon size={15} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="text-xs text-slate-500">Updated {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : 'now'}</div>
        </div>
      </div>

      <div className="reports-summary-grid grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[['Total leads', data.totalLeads], ['Converted leads', data.convertedLeads], ['Total deals', data.totalDeals], ['Open deals', data.openOpportunities], ['Pipeline value', money(Number(data.activePipelineValue))], ['Won deal value', money(Number(data.wonDealValue))], ['Total invoiced', money(Number(data.invoiceTotal))], ['Paid amount', money(Number(data.totalPaid))], ['Outstanding', money(Number(data.outstandingAmount))], ['Overdue', money(Number(data.overdueAmount))], ['Quotes', data.totalQuotes], ['Payments', data.totalPayments]].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="text-sm text-slate-500">{String(label)}</div><div className="mt-2 text-2xl font-semibold text-slate-900">{String(value)}</div></div>)}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <div className="mb-5"><h2 className="text-lg font-semibold text-slate-900">Sales forecast</h2><p className="mt-1 text-sm text-slate-500">Weighted pipeline by deal stage and expected close month.</p></div>
        <div className="grid gap-4 md:grid-cols-3">
          {[['Open pipeline', money(Number(forecast.openPipeline))], ['Weighted forecast', money(Number(forecast.weightedForecast))], ['Average probability', `${Number(forecast.averageProbability * 100).toFixed(1)}%`]].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-4"><div className="text-xs uppercase tracking-wide text-slate-500">{label}</div><div className="mt-2 text-xl font-semibold">{value}</div></div>)}
        </div>
        <div className="mt-5 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyForecast}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`} />
              <Tooltip formatter={(value) => money(Number(value))} />
              <Bar dataKey="openAmount" name="Open pipeline" fill="#afc3dc" radius={[4, 4, 0, 0]} />
              <Bar dataKey="weightedForecast" name="Weighted forecast" fill="#2f7c70" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <h2 className="text-lg font-semibold">Win / loss analysis</h2>
          <p className="mt-1 text-sm text-slate-500">Closed deal outcomes and value.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {winLoss.map((item) => <div key={item.outcome} className={`rounded-xl p-4 ${item.outcome === 'Won' ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}><div className="text-sm font-semibold">{item.outcome}</div><div className="mt-2 text-2xl font-semibold">{item.count}</div><div className="mt-1 text-sm">{money(Number(item.value))}</div></div>)}
            {!winLoss.length && <p className="text-sm text-slate-500">No closed deals yet.</p>}
          </div>

        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <h2 className="text-lg font-semibold">Lead source conversion</h2>
          <p className="mt-1 text-sm text-slate-500">Conversion performance by lead source.</p>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm"><thead><tr className="border-b text-xs uppercase text-slate-400"><th className="pb-2">Source</th><th>Leads</th><th>Converted</th><th>Rate</th></tr></thead><tbody>{leadSources.map((item) => <tr key={item.source} className="border-b border-slate-100"><td className="py-3 font-medium">{item.source}</td><td>{item.leads}</td><td>{item.converted}</td><td>{Number(item.conversionRate).toFixed(1)}%</td></tr>)}</tbody></table>
            {!leadSources.length && <p className="py-5 text-sm text-slate-500">No lead source data available.</p>}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <div><h2 className="text-lg font-semibold">Scheduled PDF / Excel reports</h2><p className="mt-1 text-sm text-slate-500">Generate a live sales report and email it on a daily, weekly, or monthly schedule.</p></div>
        <div className="mt-5 grid gap-3 md:grid-cols-4">
          <label className="wide-field">Schedule name<input value={scheduleName} onChange={(event) => setScheduleName(event.target.value)} placeholder="Weekly sales report" /></label>
          <label className="wide-field">Format<select value={scheduleFormat} onChange={(event) => setScheduleFormat(event.target.value as 'PDF' | 'XLSX')}><option value="PDF">PDF</option><option value="XLSX">Excel</option></select></label>
          <label className="wide-field">Frequency<select value={scheduleFrequency} onChange={(event) => setScheduleFrequency(event.target.value as 'DAILY' | 'WEEKLY' | 'MONTHLY')}><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></select></label>
          <label className="wide-field">Recipients<input value={scheduleRecipients} onChange={(event) => setScheduleRecipients(event.target.value)} placeholder="sales@example.com,manager@example.com" /></label>
        </div>
        <button type="button" className="button-primary mt-4" disabled={!scheduleName || !scheduleRecipients || createSchedule.isPending} onClick={() => createSchedule.mutate()}>{createSchedule.isPending ? 'Creating...' : 'Create schedule'}</button>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm"><thead><tr className="border-b text-xs uppercase text-slate-400"><th className="pb-2">Name</th><th>Format</th><th>Frequency</th><th>Recipients</th><th>Next run</th><th>Last status</th><th>Actions</th></tr></thead><tbody>{schedulesQuery.data?.map((schedule) => <tr key={schedule.id} className="border-b border-slate-100"><td className="py-3 font-medium">{schedule.name}</td><td>{schedule.format}</td><td>{schedule.frequency}</td><td className="max-w-52 truncate">{schedule.recipients}</td><td>{new Date(schedule.nextRunAt).toLocaleString()}</td><td><span className={schedule.lastStatus === 'SUCCESS' ? 'text-emerald-600' : schedule.lastStatus === 'FAILED' ? 'text-rose-600' : 'text-slate-500'}>{schedule.lastStatus ?? 'Pending'}</span></td><td><div className="flex gap-2"><button type="button" className="button-secondary" disabled={runSchedule.isPending} onClick={() => runSchedule.mutate(schedule.id)}>Run now</button><button type="button" className="button-secondary" onClick={() => toggleSchedule.mutate({ id: schedule.id, enabled: !schedule.enabled })}>{schedule.enabled ? 'Pause' : 'Resume'}</button><button type="button" className="button-secondary" onClick={() => removeSchedule.mutate(schedule.id)}>Delete</button></div></td></tr>)}</tbody></table>
          {!schedulesQuery.data?.length && <p className="py-5 text-sm text-slate-500">No report schedules created yet.</p>}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <h2 className="text-lg font-semibold">Representative performance</h2>
        <p className="mt-1 text-sm text-slate-500">Deal activity, wins, losses, and open pipeline by owner.</p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm"><thead><tr className="border-b text-xs uppercase text-slate-400"><th className="pb-2">Representative</th><th>Deals</th><th>Won</th><th>Lost</th><th>Won value</th><th>Pipeline</th></tr></thead><tbody>{representatives.map((item) => <tr key={item.owner} className="border-b border-slate-100"><td className="py-3 font-medium">{item.owner}</td><td>{item.deals}</td><td>{item.won}</td><td>{item.lost}</td><td>{money(Number(item.wonValue))}</td><td>{money(Number(item.pipelineValue))}</td></tr>)}</tbody></table>
          {!representatives.length && <p className="py-5 text-sm text-slate-500">No representative data available.</p>}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <h2 className="text-lg font-semibold">Pipeline aging</h2>
          <p className="mt-1 text-sm text-slate-500">Open deals grouped by age.</p>
          <div className="mt-5 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineAging}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="bucket" />
                <YAxis allowDecimals={false} />
                <Tooltip formatter={(value, name) => name === 'value' ? money(Number(value)) : value} />
                <Bar dataKey="count" name="Open deals" fill="#d99545" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <h2 className="text-lg font-semibold">Monthly goal tracking</h2>
          <p className="mt-1 text-sm text-slate-500">{period.year} / {period.month} · Set targets and compare live actuals.</p>
          {goalQuery.isLoading ? <p className="mt-5 text-sm text-slate-500">Loading goal...</p> : goalQuery.error ? <p className="mt-5 text-sm text-rose-600">Unable to load sales goal.</p> : <>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <label className="wide-field">Revenue target<input type="number" min="0" value={goalTargets.revenueTarget} onChange={(event) => setGoalTargets((current) => ({ ...current, revenueTarget: Number(event.target.value) }))} /></label>
              <label className="wide-field">Leads target<input type="number" min="0" value={goalTargets.leadsTarget} onChange={(event) => setGoalTargets((current) => ({ ...current, leadsTarget: Number(event.target.value) }))} /></label>
              <label className="wide-field">Won deals target<input type="number" min="0" value={goalTargets.dealsTarget} onChange={(event) => setGoalTargets((current) => ({ ...current, dealsTarget: Number(event.target.value) }))} /></label>
            </div>
            <button type="button" className="button-primary mt-4" disabled={saveGoal.isPending} onClick={() => saveGoal.mutate()}>{saveGoal.isPending ? 'Saving...' : 'Save goal'}</button>
            {goal && <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[['Revenue', goal.actualRevenue, goal.revenueTarget, goal.revenueProgress, money], ['Leads', goal.actualLeads, goal.leadsTarget, goal.leadsProgress, String], ['Won deals', goal.actualDeals, goal.dealsTarget, goal.dealsProgress, String]].map(([label, actual, target, progress, formatter]) => <div key={String(label)} className="rounded-xl border border-slate-200 p-4"><div className="text-sm font-semibold">{String(label)}</div><div className="mt-2 text-lg">{typeof formatter === 'function' ? formatter(Number(actual)) : String(actual)} / {String(target)}</div><div className="mt-3 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-700" style={{ width: `${Math.min(100, Number(progress))}%` }} /></div><div className="mt-1 text-xs text-slate-500">{Number(progress).toFixed(1)}%</div></div>)}
            </div>}
          </>}
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {showModuleReport && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"><div className="mb-1 flex items-start justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Records by module</h2><p className="mt-1 text-sm text-slate-500">Current CRM workload distribution</p></div><ReportWidgetMenu title="Records by module" onRefresh={() => { void refetch(); }} onNotice={notice} downloadText={moduleDownload} /></div><div className="h-80"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={moduleData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius="72%" label>{moduleData.map((entry, index) => <Cell key={entry.name} fill={colors[index % colors.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div></section>}
        {showStatusReport && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"><div className="mb-1 flex items-start justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Status breakdown</h2><p className="mt-1 text-sm text-slate-500">Leads, deals, and invoices by current status</p></div><ReportWidgetMenu title="Status breakdown" onRefresh={() => { void refetch(); }} onNotice={notice} downloadText={statusDownload} /></div><div className="h-80"><ResponsiveContainer width="100%" height="100%"><BarChart data={statuses} margin={{ top: 8, right: 12, left: 0, bottom: 50 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" angle={-35} textAnchor="end" height={70} interval={0} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" name="Records" fill="#2f7c70" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></section>}
      </div>

      {showTrendReport && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"><div className="mb-1 flex items-start justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Record trend</h2><p className="mt-1 text-sm text-slate-500">Records created during the last 12 months</p></div><ReportWidgetMenu title="Record trend" onRefresh={() => { void refetch(); }} onNotice={notice} downloadText={trendDownload} /></div><div className="h-80"><ResponsiveContainer width="100%" height="100%"><BarChart data={trendData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="records" name="New records" fill="#4f8fc0" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></section>}

      {showLeadTarget && <section className="lead-target-card rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"><div className="mb-3 flex items-start justify-between"><div><h2 className="text-sm font-semibold uppercase tracking-wide text-slate-900">Lead generation target - this year</h2><p className="mt-1 text-xs text-slate-500">Live lead count against your saved target</p></div><ReportWidgetMenu title="Lead generation target" onRefresh={() => { void refetch(); }} onNotice={notice} downloadText={leadDownload} /></div><ReportLeadTargetGauge current={Number(data.totalLeads ?? 0)} target={leadTarget} /></section>}
      {widgetNotice && <div className="dashboard-widget-notice" role="status">{widgetNotice}</div>}
    </div>
  );
}