import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { Transaction, UserProfile, Wallet } from '../types/finance';
import {
  buildDailySeries,
  buildMonthlySeries,
  getCategoryBreakdown,
  summarizeTransactions,
} from '../utils/analytics';
import { exportReportToExcel, exportReportToPDF } from '../utils/exportReport';
import {
  formatTHB,
  formatThaiDate,
  formatThaiMonth,
  getCurrentMonthKey,
  getTodayDateStr,
} from '../utils/format';
import { CategoryDonutChart, IncomeExpenseBarChart } from './Charts';

interface ReportsViewProps {
  user: UserProfile;
  wallets: Wallet[];
  transactions: Transaction[];
}

type ReportMode = 'daily' | 'monthly' | 'yearly' | 'custom';

export function ReportsView({ user, wallets, transactions }: ReportsViewProps) {
  const [mode, setMode] = useState<ReportMode>('monthly');
  const [dayValue, setDayValue] = useState(getTodayDateStr());
  const [monthValue, setMonthValue] = useState(getCurrentMonthKey());
  const [yearValue, setYearValue] = useState(getTodayDateStr().slice(0, 4));
  const [customStart, setCustomStart] = useState(`${getCurrentMonthKey()}-01`);
  const [customEnd, setCustomEnd] = useState(getTodayDateStr());
  const [exportingPdf, setExportingPdf] = useState(false);

  const availableYears = useMemo(() => {
    const years = new Set<string>([getTodayDateStr().slice(0, 4)]);
    transactions.forEach((t) => years.add(t.date.slice(0, 4)));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const { filteredTransactions, periodLabel, startDate, endDate } = useMemo(() => {
    if (mode === 'daily') {
      return {
        filteredTransactions: transactions.filter((t) => t.date === dayValue),
        periodLabel: `รายวัน · ${formatThaiDate(dayValue)}`,
        startDate: dayValue,
        endDate: dayValue,
      };
    }
    if (mode === 'monthly') {
      return {
        filteredTransactions: transactions.filter((t) => t.date.slice(0, 7) === monthValue),
        periodLabel: `รายเดือน · ${formatThaiMonth(monthValue)}`,
        startDate: `${monthValue}-01`,
        endDate: `${monthValue}-31`,
      };
    }
    if (mode === 'yearly') {
      return {
        filteredTransactions: transactions.filter((t) => t.date.slice(0, 4) === yearValue),
        periodLabel: `รายปี · พ.ศ. ${Number(yearValue) + 543}`,
        startDate: `${yearValue}-01-01`,
        endDate: `${yearValue}-12-31`,
      };
    }
    return {
      filteredTransactions: transactions.filter(
        (t) => t.date >= customStart && t.date <= customEnd
      ),
      periodLabel: `กำหนดเอง · ${formatThaiDate(customStart)} – ${formatThaiDate(customEnd)}`,
      startDate: customStart,
      endDate: customEnd,
    };
  }, [mode, dayValue, monthValue, yearValue, customStart, customEnd, transactions]);

  const sortedFiltered = useMemo(
    () =>
      [...filteredTransactions].sort((a, b) =>
        `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
      ),
    [filteredTransactions]
  );

  const summary = useMemo(() => summarizeTransactions(sortedFiltered), [sortedFiltered]);
  const categoryBreakdown = useMemo(
    () => getCategoryBreakdown(sortedFiltered, 'expense'),
    [sortedFiltered]
  );

  const comparisonSeries = useMemo(() => {
    if (mode === 'yearly') {
      const months = Array.from({ length: 12 }, (_, idx) => {
        const mk = `${yearValue}-${String(idx + 1).padStart(2, '0')}`;
        let inc = 0;
        let exp = 0;
        for (const tx of sortedFiltered) {
          if (tx.date.slice(0, 7) === mk) {
            if (tx.type === 'income') inc += tx.amount;
            else if (tx.type === 'expense') exp += tx.amount;
          }
        }
        return { label: `ด.${idx + 1}`, income: inc, expense: exp };
      });
      return months;
    }
    if (mode === 'daily') {
      return buildDailySeries(sortedFiltered, startDate, endDate).map((d) => ({
        label: d.label,
        income: d.income,
        expense: d.expense,
      }));
    }
    if (mode === 'monthly') {
      return buildDailySeries(sortedFiltered, startDate, `${monthValue}-31`).map((d) => ({
        label: d.label,
        income: d.income,
        expense: d.expense,
      }));
    }
    return buildMonthlySeries(sortedFiltered, 6).map((m) => ({
      label: m.label,
      income: m.income,
      expense: m.expense,
    }));
  }, [mode, yearValue, sortedFiltered, startDate, endDate, monthValue]);

  const handleExportExcel = () => {
    exportReportToExcel({
      title: 'รายงานสรุปการเงิน',
      periodLabel,
      userName: user.name,
      income: summary.income,
      expense: summary.expense,
      netSavings: summary.netSavings,
      transactions: sortedFiltered,
      categoryBreakdown,
      wallets,
    });
  };

  const handleExportPDF = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportReportToPDF({
        title: 'รายงานสรุปทางการเงิน',
        periodLabel,
        userName: user.name,
        income: summary.income,
        expense: summary.expense,
        netSavings: summary.netSavings,
        transactions: sortedFiltered,
        categoryBreakdown,
        wallets,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls & Export Buttons */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(
              [
                { id: 'daily', label: 'รายวัน' },
                { id: 'monthly', label: 'รายเดือน' },
                { id: 'yearly', label: 'รายปี' },
                { id: 'custom', label: 'กำหนดช่วงเวลา' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  mode === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {mode === 'daily' && (
            <input
              type="date"
              value={dayValue}
              onChange={(e) => setDayValue(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm font-mono-num"
            />
          )}
          {mode === 'monthly' && (
            <input
              type="month"
              value={monthValue}
              onChange={(e) => setMonthValue(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm font-mono-num"
            />
          )}
          {mode === 'yearly' && (
            <select
              value={yearValue}
              onChange={(e) => setYearValue(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm font-mono-num"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  พ.ศ. {Number(y) + 543}
                </option>
              ))}
            </select>
          )}
          {mode === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
              />
              <span>ถึง</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            ส่งออก Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exportingPdf}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-emerald-400 text-xs sm:text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            {exportingPdf ? 'กำลังสร้าง PDF...' : 'ส่งออก PDF'}
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">สรุปรายรับ ({periodLabel})</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
            +{formatTHB(summary.income)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">สรุปรายจ่าย ({periodLabel})</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-rose-600 dark:text-rose-400">
            -{formatTHB(summary.expense)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">ยอดคงเหลือสุทธิ</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono-num ${
              summary.netSavings >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {summary.netSavings >= 0 ? '+' : ''}
            {formatTHB(summary.netSavings)}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            กราฟเปรียบเทียบ ({periodLabel})
          </h3>
          <IncomeExpenseBarChart data={comparisonSeries} />
        </div>
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            รายจ่ายแยกตามหมวดหมู่
          </h3>
          <CategoryDonutChart data={categoryBreakdown} />
        </div>
      </div>
    </div>
  );
}
