import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Edit3, ShieldAlert } from 'lucide-react';
import { BudgetConfig, EXPENSE_CATEGORIES, Transaction } from '../types/finance';
import { formatTHB, formatThaiMonth, getCurrentMonthKey } from '../utils/format';

interface BudgetViewProps {
  budget: BudgetConfig;
  transactions: Transaction[];
  onSaveBudget: (next: BudgetConfig) => void;
}

export function BudgetView({ budget, transactions, onSaveBudget }: BudgetViewProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [isEditing, setIsEditing] = useState(false);
  const [draftTotal, setDraftTotal] = useState(String(budget.monthlyTotalLimit || ''));
  const [draftCategories, setDraftCategories] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      EXPENSE_CATEGORIES.map((c) => [c, budget.categoryLimits[c] ? String(budget.categoryLimits[c]) : ''])
    )
  );

  const monthExpenses = useMemo(
    () =>
      transactions.filter(
        (t) => t.type === 'expense' && t.date.slice(0, 7) === selectedMonth
      ),
    [transactions, selectedMonth]
  );

  const totalSpent = useMemo(
    () => monthExpenses.reduce((s, t) => s + t.amount, 0),
    [monthExpenses]
  );

  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of monthExpenses) {
      map[tx.category] = (map[tx.category] || 0) + tx.amount;
    }
    return map;
  }, [monthExpenses]);

  const totalPct =
    budget.monthlyTotalLimit > 0 ? (totalSpent / budget.monthlyTotalLimit) * 100 : 0;
  const totalRemaining = budget.monthlyTotalLimit - totalSpent;

  const alerts = useMemo(() => {
    const list: { title: string; level: 'warn' | 'over'; pct: number }[] = [];
    if (budget.monthlyTotalLimit > 0) {
      if (totalPct > 100) {
        list.push({ title: 'งบประมาณรวมต่อเดือนเกินกำหนดแล้ว', level: 'over', pct: totalPct });
      } else if (totalPct >= 80) {
        list.push({ title: 'งบประมาณรวมต่อเดือนใช้ไปแล้วเกือบเต็มวงเงิน', level: 'warn', pct: totalPct });
      }
    }
    for (const cat of EXPENSE_CATEGORIES) {
      const limit = budget.categoryLimits[cat] || 0;
      const spent = spentByCategory[cat] || 0;
      if (limit > 0) {
        const pct = (spent / limit) * 100;
        if (pct > 100) {
          list.push({ title: `หมวดหมู่ "${cat}" เกินงบประมาณที่ตั้งไว้`, level: 'over', pct });
        } else if (pct >= 80) {
          list.push({ title: `หมวดหมู่ "${cat}" ใช้งบถึง ${pct.toFixed(0)}% แล้ว`, level: 'warn', pct });
        }
      }
    }
    return list;
  }, [budget, totalPct, spentByCategory]);

  const openEdit = () => {
    setDraftTotal(budget.monthlyTotalLimit > 0 ? String(budget.monthlyTotalLimit) : '');
    setDraftCategories(
      Object.fromEntries(
        EXPENSE_CATEGORIES.map((c) => [
          c,
          budget.categoryLimits[c] ? String(budget.categoryLimits[c]) : '',
        ])
      )
    );
    setIsEditing(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const categoryLimits: Record<string, number> = {};
    for (const cat of EXPENSE_CATEGORIES) {
      const val = Math.max(0, Number(draftCategories[cat]) || 0);
      if (val > 0) categoryLimits[cat] = val;
    }
    onSaveBudget({
      monthlyTotalLimit: Math.max(0, Number(draftTotal) || 0),
      categoryLimits,
    });
    setIsEditing(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-num"
          />
          <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {formatThaiMonth(selectedMonth)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => (isEditing ? setIsEditing(false) : openEdit())}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold hover:bg-slate-800 dark:hover:bg-emerald-400 cursor-pointer"
        >
          <Edit3 className="w-4 h-4" />
          {isEditing ? 'ปิดหน้าต่างตั้งงบ' : 'ตั้งค่า / แก้ไขงบประมาณ'}
        </button>
      </div>

      {/* Budget Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2.5">
          {alerts.map((a, idx) => (
            <div
              key={idx}
              role="alert"
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs sm:text-sm ${
                a.level === 'over'
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {a.level === 'over' ? (
                  <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <span className="font-medium">{a.title}</span>
              </div>
              <span className="font-mono-num font-bold shrink-0">{a.pct.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      )}

      {/* Edit Budget Form */}
      {isEditing && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            กำหนดงบประมาณรายเดือน (บาท)
          </h3>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              งบประมาณรวมต่อเดือน (ปล่อยว่างหรือ 0 หากไม่จำกัด)
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={draftTotal}
              onChange={(e) => setDraftTotal(e.target.value)}
              placeholder="เช่น 15000"
              className="w-full sm:max-w-xs min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2.5">
              งบประมาณแยกตามหมวดหมู่รายจ่าย
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {EXPENSE_CATEGORIES.map((cat) => (
                <div key={cat}>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1 truncate">
                    {cat}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    value={draftCategories[cat] || ''}
                    onChange={(e) =>
                      setDraftCategories((prev) => ({ ...prev, [cat]: e.target.value }))
                    }
                    placeholder="0"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs font-semibold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              บันทึกงบประมาณ
            </button>
          </div>
        </form>
      )}

      {/* Overall Monthly Budget Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              งบประมาณรวมประจำเดือน
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {budget.monthlyTotalLimit > 0
                ? `วงเงินที่ตั้งไว้ ${formatTHB(budget.monthlyTotalLimit)}`
                : 'ยังไม่ได้ตั้งงบประมาณรวมต่อเดือน'}
            </p>
          </div>
          {budget.monthlyTotalLimit > 0 && (
            <span
              className={`text-xs font-semibold font-mono-num ${
                totalPct > 100
                  ? 'text-rose-600 dark:text-rose-400'
                  : totalPct >= 80
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {totalPct > 100 ? 'เกินงบประมาณ' : totalPct >= 80 ? 'ใกล้ถึงขีดจำกัด' : 'อยู่ในงบประมาณ'} ·{' '}
              {totalPct.toFixed(1)}%
            </span>
          )}
        </div>

        <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              totalPct > 100
                ? 'bg-rose-500'
                : totalPct >= 80
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            }`}
            style={{
              width: `${budget.monthlyTotalLimit > 0 ? Math.min(100, totalPct) : 0}%`,
            }}
          />
        </div>

        <div className="grid grid-cols-3 gap-4 text-xs sm:text-sm">
          <div>
            <div className="text-slate-500 dark:text-slate-400">ใช้ไปแล้ว</div>
            <div className="mt-1 font-bold font-mono-num text-rose-600 dark:text-rose-400">
              {formatTHB(totalSpent)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">คงเหลือใช้ได้</div>
            <div
              className={`mt-1 font-bold font-mono-num ${
                budget.monthlyTotalLimit > 0 && totalRemaining < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {budget.monthlyTotalLimit > 0 ? formatTHB(totalRemaining) : '-'}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">งบที่กำหนด</div>
            <div className="mt-1 font-bold font-mono-num text-slate-900 dark:text-white">
              {budget.monthlyTotalLimit > 0 ? formatTHB(budget.monthlyTotalLimit) : 'ยังไม่กำหนด'}
            </div>
          </div>
        </div>
      </div>

      {/* Per-Category Budgets */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
          งบประมาณแยกตามหมวดหมู่
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EXPENSE_CATEGORIES.map((cat) => {
            const limit = budget.categoryLimits[cat] || 0;
            const spent = spentByCategory[cat] || 0;
            const pct = limit > 0 ? (spent / limit) * 100 : 0;
            const remaining = limit - spent;

            return (
              <div
                key={cat}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {cat}
                  </span>
                  {limit > 0 ? (
                    <span
                      className={`text-xs font-semibold font-mono-num shrink-0 ${
                        pct > 100
                          ? 'text-rose-600 dark:text-rose-400'
                          : pct >= 80
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {pct.toFixed(0)}%
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">ไม่ได้ตั้งงบ</span>
                  )}
                </div>

                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      pct > 100
                        ? 'bg-rose-500'
                        : pct >= 80
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${limit > 0 ? Math.min(100, pct) : 0}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-mono-num text-slate-500 dark:text-slate-400">
                  <span>ใช้ไป {formatTHB(spent)}</span>
                  <span>
                    {limit > 0
                      ? remaining >= 0
                        ? `เหลือ ${formatTHB(remaining)} / ${formatTHB(limit)}`
                        : `เกินงบ ${formatTHB(Math.abs(remaining))}`
                      : 'คลิกแก้ไขเพื่อตั้งงบ'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
