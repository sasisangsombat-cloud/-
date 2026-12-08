import { useMemo, useState } from 'react';
import { Transaction } from '../types/finance';
import {
  buildMonthlySeries,
  getCategoryBreakdown,
  summarizeTransactions,
} from '../utils/analytics';
import {
  formatTHB,
  formatThaiDate,
  getCurrentMonthKey,
  getPreviousMonthKey,
} from '../utils/format';
import {
  CategoryDonutChart,
  IncomeExpenseBarChart,
  SavingsLineChart,
} from './Charts';

interface AnalyticsViewProps {
  transactions: Transaction[];
}

type AnalyticsScope = 'this_month' | '3m' | '6m' | 'year' | 'all';

export function AnalyticsView({ transactions }: AnalyticsViewProps) {
  const [scope, setScope] = useState<AnalyticsScope>('this_month');

  const scopedTransactions = useMemo(() => {
    const curMonth = getCurrentMonthKey();
    const curYear = curMonth.slice(0, 4);
    if (scope === 'all') return transactions;
    if (scope === 'this_month') {
      return transactions.filter((t) => t.date.slice(0, 7) === curMonth);
    }
    if (scope === 'year') {
      return transactions.filter((t) => t.date.slice(0, 4) === curYear);
    }
    const months = scope === '3m' ? 3 : 6;
    let startMonth = curMonth;
    for (let i = 1; i < months; i++) {
      startMonth = getPreviousMonthKey(startMonth);
    }
    return transactions.filter((t) => t.date.slice(0, 7) >= startMonth);
  }, [transactions, scope]);

  const summary = useMemo(() => summarizeTransactions(scopedTransactions), [scopedTransactions]);
  const categoryBreakdown = useMemo(
    () => getCategoryBreakdown(scopedTransactions, 'expense'),
    [scopedTransactions]
  );
  const monthlySeries = useMemo(() => buildMonthlySeries(transactions, 6), [transactions]);

  // Daily expense average and highest spending day from scopedTransactions
  const dayStats = useMemo(() => {
    const dayTotals = new Map<string, number>();
    for (const tx of scopedTransactions) {
      if (tx.type !== 'expense') continue;
      dayTotals.set(tx.date, (dayTotals.get(tx.date) || 0) + tx.amount);
    }
    const entries = Array.from(dayTotals.entries());
    const avgDaily =
      entries.length > 0
        ? entries.reduce((s, [, v]) => s + v, 0) / entries.length
        : 0;
    let maxDay: { date: string; amount: number } | null = null;
    for (const [date, amount] of entries) {
      if (!maxDay || amount > maxDay.amount) {
        maxDay = { date, amount };
      }
    }
    return { avgDaily, maxDay, activeDays: entries.length };
  }, [scopedTransactions]);

  const incomeExpenseRatioText = useMemo(() => {
    if (summary.income === 0 && summary.expense === 0) return '-';
    if (summary.expense === 0) return '100% รายรับ';
    const ratio = summary.income / summary.expense;
    return `${ratio.toFixed(2)} : 1`;
  }, [summary]);

  return (
    <div className="space-y-6">
      {/* Scope Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          {(
            [
              { id: 'this_month', label: 'เดือนนี้' },
              { id: '3m', label: '3 เดือนล่าสุด' },
              { id: '6m', label: '6 เดือนล่าสุด' },
              { id: 'year', label: 'ปีนี้' },
              { id: 'all', label: 'ทั้งหมด' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScope(item.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                scope === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">หมวดหมู่ที่ใช้เงินมากที่สุด</div>
          <div className="mt-2 text-lg font-bold text-slate-900 dark:text-white truncate">
            {categoryBreakdown[0] ? categoryBreakdown[0].category : '-'}
          </div>
          <div className="mt-1 text-xs font-mono-num text-rose-600 dark:text-rose-400">
            {categoryBreakdown[0]
              ? `${formatTHB(categoryBreakdown[0].amount)} (${categoryBreakdown[0].percent.toFixed(1)}%)`
              : 'ยังไม่มีรายจ่าย'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">ค่าใช้จ่ายเฉลี่ยต่อวัน</div>
          <div className="mt-2 text-lg font-bold font-mono-num text-slate-900 dark:text-white">
            {formatTHB(dayStats.avgDaily)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            เฉลี่ยจาก {dayStats.activeDays} วันที่มีรายจ่าย
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">วันที่มีรายจ่ายสูงที่สุด</div>
          <div className="mt-2 text-lg font-bold font-mono-num text-rose-600 dark:text-rose-400">
            {dayStats.maxDay ? formatTHB(dayStats.maxDay.amount) : '-'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {dayStats.maxDay ? formatThaiDate(dayStats.maxDay.date) : 'ไม่มีข้อมูล'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">สัดส่วนรายรับต่อรายจ่าย</div>
          <div className="mt-2 text-lg font-bold font-mono-num text-slate-900 dark:text-white">
            {incomeExpenseRatioText}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            อัตราการออม: {summary.income > 0 ? `${summary.savingsRate.toFixed(1)}%` : '0%'}
          </div>
        </div>
      </div>

      {/* Charts: Pie/Donut & Monthly Comparison Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            สัดส่วนรายจ่ายแต่ละหมวดหมู่ (Pie Chart)
          </h3>
          <CategoryDonutChart data={categoryBreakdown} />
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            เปรียบเทียบรายรับ-รายจ่ายระหว่างเดือน (Bar Chart · 6 เดือนล่าสุด)
          </h3>
          <IncomeExpenseBarChart
            data={monthlySeries.map((m) => ({
              label: m.label,
              income: m.income,
              expense: m.expense,
            }))}
          />
        </div>
      </div>

      {/* Savings Trend Line Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            แนวโน้มการออมสุทธิรายเดือน (Line Chart)
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            คำนวณจาก รายรับ − รายจ่าย ในแต่ละเดือน
          </span>
        </div>
        <SavingsLineChart data={monthlySeries} />
      </div>

      {/* Category Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
          ตารางสรุปรายจ่ายแยกตามหมวดหมู่
        </h3>
        {categoryBreakdown.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
            ยังไม่มีข้อมูลรายจ่ายในช่วงเวลานี้
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 text-left font-medium">หมวดหมู่</th>
                  <th className="py-2.5 text-right font-medium">จำนวนรายการ</th>
                  <th className="py-2.5 text-right font-medium">ยอดใช้จ่าย</th>
                  <th className="py-2.5 text-right font-medium">สัดส่วน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {categoryBreakdown.map((cat) => (
                  <tr key={cat.category} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 font-medium text-slate-900 dark:text-slate-100">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.category}
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono-num text-slate-600 dark:text-slate-300">
                      {cat.count}
                    </td>
                    <td className="py-3 text-right font-mono-num font-semibold text-rose-600 dark:text-rose-400">
                      {formatTHB(cat.amount)}
                    </td>
                    <td className="py-3 text-right font-mono-num text-slate-600 dark:text-slate-300">
                      {cat.percent.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
