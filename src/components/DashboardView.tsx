import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  Edit3,
  Image as ImageIcon,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { computeWalletBalance } from '../services/storage';
import { DashboardPeriod, NavSection, Transaction, Wallet } from '../types/finance';
import {
  buildDailySeries,
  computeSmartInsights,
  getCategoryBreakdown,
  summarizeTransactions,
} from '../utils/analytics';
import {
  formatTHB,
  formatThaiDate,
  getCurrentMonthKey,
  getDateRangeForPeriod,
  getTodayDateStr,
} from '../utils/format';
import { CategoryDonutChart, IncomeExpenseBarChart } from './Charts';

interface DashboardViewProps {
  wallets: Wallet[];
  transactions: Transaction[];
  onNavigate: (section: NavSection) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onPreviewReceipt: (imageUrl: string) => void;
}

const PERIOD_OPTIONS: { id: DashboardPeriod; label: string }[] = [
  { id: 'today', label: 'วันนี้' },
  { id: '7d', label: '7 วันที่ผ่านมา' },
  { id: 'this_month', label: 'เดือนนี้' },
  { id: 'last_month', label: 'เดือนที่แล้ว' },
  { id: 'custom', label: 'กำหนดช่วงเวลาเอง' },
];

export function DashboardView({
  wallets,
  transactions,
  onNavigate,
  onEditTransaction,
  onDeleteTransaction,
  onPreviewReceipt,
}: DashboardViewProps) {
  const [period, setPeriod] = useState<DashboardPeriod>('this_month');
  const [customStart, setCustomStart] = useState(`${getCurrentMonthKey()}-01`);
  const [customEnd, setCustomEnd] = useState(getTodayDateStr());

  const totalNetWorth = useMemo(
    () => wallets.reduce((sum, w) => sum + computeWalletBalance(w, transactions), 0),
    [wallets, transactions]
  );

  const range = useMemo(
    () => getDateRangeForPeriod(period, customStart, customEnd),
    [period, customStart, customEnd]
  );

  const periodTransactions = useMemo(
    () => transactions.filter((t) => t.date >= range.start && t.date <= range.end),
    [transactions, range]
  );

  const summary = useMemo(() => summarizeTransactions(periodTransactions), [periodTransactions]);
  const categoryBreakdown = useMemo(
    () => getCategoryBreakdown(periodTransactions, 'expense'),
    [periodTransactions]
  );
  const dailySeries = useMemo(
    () => buildDailySeries(periodTransactions, range.start, range.end),
    [periodTransactions, range]
  );
  const smart = useMemo(() => computeSmartInsights(transactions), [transactions]);

  const recentTransactions = useMemo(
    () =>
      [...periodTransactions]
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
        .slice(0, 6),
    [periodTransactions]
  );

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);

  const periodTitle =
    period === 'today'
      ? 'วันนี้'
      : period === '7d'
      ? '7 วันที่ผ่านมา'
      : period === 'this_month'
      ? 'เดือนนี้'
      : period === 'last_month'
      ? 'เดือนที่แล้ว'
      : `${formatThaiDate(range.start)} – ${formatThaiDate(range.end)}`;

  const maxCompare = Math.max(1, summary.income, summary.expense);

  return (
    <div className="space-y-6">
      {/* Period Selector Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                period === opt.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num"
            />
            <span className="text-slate-400">ถึง</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num"
            />
          </div>
        )}
      </div>

      {/* Smart Anomaly Alert (if triggered) */}
      {smart.unusualAlert.triggered && (
        <div
          role="status"
          className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-semibold">แจ้งเตือนพฤติกรรมการใช้จ่าย</div>
            <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-300 mt-0.5">
              {smart.unusualAlert.message} · ค่าเฉลี่ยรายจ่ายต่อวัน (30 วัน):{' '}
              <span className="font-mono-num font-semibold">{formatTHB(smart.avgDailyExpense30d)}</span>
            </p>
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-slate-900 dark:bg-slate-900 border border-slate-800 text-white rounded-2xl p-5 flex flex-col justify-between">
          <div className="text-xs font-medium text-slate-300">ยอดเงินคงเหลือทั้งหมด</div>
          <div className="mt-3 text-2xl sm:text-3xl font-bold font-mono-num tabular-nums tracking-tight">
            {formatTHB(totalNetWorth)}
          </div>
          <div className="mt-3 text-xs text-slate-400 flex items-center gap-2">
            <span>{wallets.length} กระเป๋าเงิน</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('wallets')}
              className="text-emerald-400 hover:underline cursor-pointer"
            >
              จัดการกระเป๋า
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              รายรับ ({periodTitle})
            </span>
            <ArrowUpRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-num tabular-nums">
            +{formatTHB(summary.income)}
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {summary.incomeCount} รายการรายรับ
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              รายจ่าย ({periodTitle})
            </span>
            <ArrowDownRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono-num tabular-nums">
            -{formatTHB(summary.expense)}
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {summary.expenseCount} รายการรายจ่าย
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              เงินออมสุทธิ ({periodTitle})
            </span>
            {summary.netSavings >= 0 ? (
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            )}
          </div>
          <div
            className={`mt-3 text-2xl font-bold font-mono-num tabular-nums ${
              summary.netSavings >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {summary.netSavings >= 0 ? '+' : ''}
            {formatTHB(summary.netSavings)}
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            อัตราการออม:{' '}
            <span className="font-mono-num font-medium">
              {summary.income > 0 ? `${summary.savingsRate.toFixed(1)}%` : '0%'}
            </span>
          </div>
        </div>
      </div>

      {/* Income vs Expense Comparison + Smart Daily/Weekly/Monthly Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              เปรียบเทียบรายรับและรายจ่าย ({periodTitle})
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              รวม {summary.incomeCount + summary.expenseCount} รายการ
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-emerald-700 dark:text-emerald-400">รายรับรวม</span>
                <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                  +{formatTHB(summary.income)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                  style={{ width: `${summary.income > 0 ? (summary.income / maxCompare) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-rose-700 dark:text-rose-400">รายจ่ายรวม</span>
                <span className="font-mono-num font-semibold text-rose-600 dark:text-rose-400">
                  -{formatTHB(summary.expense)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-rose-500 dark:bg-rose-400 transition-all duration-300"
                  style={{ width: `${summary.expense > 0 ? (summary.expense / maxCompare) * 100 : 0}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">สรุปอัจฉริยะ</h2>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">รายจ่ายวันนี้</div>
              <div className="mt-1 text-base font-bold text-rose-600 dark:text-rose-400 font-mono-num">
                -{formatTHB(smart.todayExpense)}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">รายจ่าย 7 วันล่าสุด</div>
              <div className="mt-1 text-base font-bold text-slate-900 dark:text-white font-mono-num">
                {formatTHB(smart.weekExpense)}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">เทียบเดือนก่อน</div>
              <div className="mt-1 text-sm font-semibold font-mono-num">
                {smart.expenseChangePct === null ? (
                  <span className="text-slate-400">ยังไม่มีข้อมูลเดือนก่อน</span>
                ) : (
                  <span
                    className={
                      smart.expenseChangePct > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }
                  >
                    {smart.expenseChangePct > 0 ? '+' : ''}
                    {smart.expenseChangePct.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">หมวดใช้จ่ายสูงสุด</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                {smart.topExpenseCategory ? smart.topExpenseCategory.category : '-'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              กราฟรายรับรายจ่ายรายวัน
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              แตะหรือชี้แท่งกราฟเพื่อดูยอด
            </span>
          </div>
          <IncomeExpenseBarChart
            data={dailySeries.map((d) => ({
              label: d.label,
              subLabel: formatThaiDate(d.date),
              income: d.income,
              expense: d.expense,
            }))}
          />
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              สรุปค่าใช้จ่ายตามหมวดหมู่
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              ดูวิเคราะห์เชิงลึก
            </button>
          </div>
          <CategoryDonutChart data={categoryBreakdown} />
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            รายการธุรกรรมล่าสุด ({periodTitle})
          </h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
            >
              ดูทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => onNavigate('add')}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              เพิ่มรายการ
            </button>
          </div>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              ยังไม่มีรายการธุรกรรมในช่วงเวลานี้
            </p>
            <button
              type="button"
              onClick={() => onNavigate('add')}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              บันทึกรายการแรกของคุณ
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTransactions.map((tx) => {
              const walletName = walletMap.get(tx.walletId) || 'กระเป๋าเงิน';
              const targetName = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
              return (
                <div
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 px-2 -mx-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : tx.type === 'expense'
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                          : 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <ArrowUpRight className="w-5 h-5" />
                      ) : tx.type === 'expense' ? (
                        <ArrowDownRight className="w-5 h-5" />
                      ) : (
                        <ArrowLeftRight className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.note || tx.category}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{tx.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          {formatThaiDate(tx.date)} {tx.time}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {targetName ? `${walletName} → ${targetName}` : walletName}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm sm:text-base font-bold font-mono-num tabular-nums ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : tx.type === 'expense'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '⇄ '}
                      {formatTHB(tx.amount)}
                    </span>

                    {tx.receiptImage && (
                      <button
                        type="button"
                        onClick={() => onPreviewReceipt(tx.receiptImage!)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        aria-label="ดูรูปใบเสร็จ"
                      >
                        <ImageIcon className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="แก้ไขรายการ"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      aria-label="ลบรายการ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
