import { CATEGORY_COLORS, Transaction } from '../types/finance';
import {
  formatThaiDate,
  formatThaiMonthShort,
  getCurrentMonthKey,
  getMonthKey,
  getPreviousMonthKey,
  getTodayDateStr,
} from './format';

export interface CategorySummary {
  category: string;
  amount: number;
  count: number;
  percent: number;
  color: string;
}

export interface DailyPoint {
  date: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface MonthlyPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
}

export interface SmartInsights {
  todayExpense: number;
  todayIncome: number;
  weekExpense: number;
  weekIncome: number;
  thisMonthExpense: number;
  lastMonthExpense: number;
  expenseChangePct: number | null;
  topExpenseCategory: CategorySummary | null;
  avgDailyExpense30d: number;
  unusualAlert: {
    triggered: boolean;
    message: string;
    todayVsAvgRatio: number;
    highTransactions: Transaction[];
  };
}

export function summarizeTransactions(transactions: Transaction[]) {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let transferCount = 0;

  for (const tx of transactions) {
    if (tx.type === 'income') {
      income += tx.amount;
      incomeCount += 1;
    } else if (tx.type === 'expense') {
      expense += tx.amount;
      expenseCount += 1;
    } else if (tx.type === 'transfer') {
      transferCount += 1;
    }
  }

  const netSavings = income - expense;
  const savingsRate = income > 0 ? (netSavings / income) * 100 : 0;

  return {
    income,
    expense,
    netSavings,
    savingsRate,
    incomeCount,
    expenseCount,
    transferCount,
    totalCount: transactions.length,
  };
}

export function getCategoryBreakdown(
  transactions: Transaction[],
  type: 'expense' | 'income' = 'expense'
): CategorySummary[] {
  const map = new Map<string, { amount: number; count: number }>();
  let total = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    total += tx.amount;
    const prev = map.get(tx.category) || { amount: 0, count: 0 };
    map.set(tx.category, {
      amount: prev.amount + tx.amount,
      count: prev.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([category, val]) => ({
      category,
      amount: val.amount,
      count: val.count,
      percent: total > 0 ? (val.amount / total) * 100 : 0,
      color: CATEGORY_COLORS[category] || '#64748b',
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function buildDailySeries(
  transactions: Transaction[],
  startDate: string,
  endDate: string
): DailyPoint[] {
  const map = new Map<string, { income: number; expense: number }>();

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    if (tx.date < startDate || tx.date > endDate) continue;
    const cur = map.get(tx.date) || { income: 0, expense: 0 };
    if (tx.type === 'income') cur.income += tx.amount;
    if (tx.type === 'expense') cur.expense += tx.amount;
    map.set(tx.date, cur);
  }

  // Generate calendar days if span <= 45 days; otherwise only active days sorted
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  const spanDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  if (spanDays >= 1 && spanDays <= 45) {
    const result: DailyPoint[] = [];
    for (let i = 0; i < spanDays; i++) {
      const d = new Date(s);
      d.setDate(d.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const val = map.get(key) || { income: 0, expense: 0 };
      result.push({
        date: key,
        label: `${d.getDate()}/${d.getMonth() + 1}`,
        income: val.income,
        expense: val.expense,
        net: val.income - val.expense,
      });
    }
    return result;
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({
      date,
      label: formatThaiDate(date).slice(0, 6),
      income: val.income,
      expense: val.expense,
      net: val.income - val.expense,
    }));
}

export function buildMonthlySeries(transactions: Transaction[], monthsBack = 6): MonthlyPoint[] {
  const currentKey = getCurrentMonthKey();
  const keys: string[] = [];
  let cursor = currentKey;
  for (let i = 0; i < monthsBack; i++) {
    keys.unshift(cursor);
    cursor = getPreviousMonthKey(cursor);
  }

  const map = new Map<string, { income: number; expense: number }>();
  for (const k of keys) map.set(k, { income: 0, expense: 0 });

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    const mk = getMonthKey(tx.date);
    const entry = map.get(mk);
    if (!entry) continue;
    if (tx.type === 'income') entry.income += tx.amount;
    if (tx.type === 'expense') entry.expense += tx.amount;
  }

  return keys.map((monthKey) => {
    const val = map.get(monthKey) || { income: 0, expense: 0 };
    return {
      monthKey,
      label: formatThaiMonthShort(monthKey),
      income: val.income,
      expense: val.expense,
      savings: val.income - val.expense,
    };
  });
}

export function computeSmartInsights(transactions: Transaction[]): SmartInsights {
  const today = getTodayDateStr();
  const now = new Date();
  const weekStartDate = new Date(now);
  weekStartDate.setDate(weekStartDate.getDate() - 6);
  const weekStart = `${weekStartDate.getFullYear()}-${String(weekStartDate.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(weekStartDate.getDate()).padStart(2, '0')}`;

  const d30StartDate = new Date(now);
  d30StartDate.setDate(d30StartDate.getDate() - 29);
  const d30Start = `${d30StartDate.getFullYear()}-${String(d30StartDate.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(d30StartDate.getDate()).padStart(2, '0')}`;

  const thisMonthKey = getCurrentMonthKey();
  const lastMonthKey = getPreviousMonthKey(thisMonthKey);

  let todayExpense = 0;
  let todayIncome = 0;
  let weekExpense = 0;
  let weekIncome = 0;
  let thisMonthExpense = 0;
  let lastMonthExpense = 0;

  const d30DailyTotals = new Map<string, number>();
  const d30Expenses: Transaction[] = [];

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;

    if (tx.date === today) {
      if (tx.type === 'expense') todayExpense += tx.amount;
      else todayIncome += tx.amount;
    }
    if (tx.date >= weekStart && tx.date <= today) {
      if (tx.type === 'expense') weekExpense += tx.amount;
      else weekIncome += tx.amount;
    }
    const mk = getMonthKey(tx.date);
    if (mk === thisMonthKey && tx.type === 'expense') {
      thisMonthExpense += tx.amount;
    } else if (mk === lastMonthKey && tx.type === 'expense') {
      lastMonthExpense += tx.amount;
    }

    if (tx.type === 'expense' && tx.date >= d30Start && tx.date <= today) {
      d30DailyTotals.set(tx.date, (d30DailyTotals.get(tx.date) || 0) + tx.amount);
      d30Expenses.push(tx);
    }
  }

  const activeDaysCount = d30DailyTotals.size;
  const total30dExpense = Array.from(d30DailyTotals.values()).reduce((a, b) => a + b, 0);
  const avgDailyExpense30d = activeDaysCount > 0 ? total30dExpense / activeDaysCount : 0;

  // Exclude today when comparing historical baseline if there are other active days
  const pastDailyValues = Array.from(d30DailyTotals.entries())
    .filter(([d]) => d !== today)
    .map(([, v]) => v);
  const pastAvg =
    pastDailyValues.length > 0
      ? pastDailyValues.reduce((a, b) => a + b, 0) / pastDailyValues.length
      : avgDailyExpense30d;

  const todayVsAvgRatio = pastAvg > 0 ? todayExpense / pastAvg : 0;

  // Detect unusually high single expense (> 2x average expense item when >= 4 records exist)
  const avgTxAmount =
    d30Expenses.length >= 4
      ? d30Expenses.reduce((s, t) => s + t.amount, 0) / d30Expenses.length
      : 0;
  const highTransactions =
    avgTxAmount > 0
      ? d30Expenses
          .filter((t) => t.amount >= avgTxAmount * 2.2 && t.amount >= 500)
          .sort((a, b) => b.amount - a.amount)
          .slice(0, 3)
      : [];

  let alertTriggered = false;
  let alertMessage = '';
  if (pastAvg > 0 && todayExpense > pastAvg * 1.6 && pastDailyValues.length >= 2) {
    alertTriggered = true;
    alertMessage = `รายจ่ายวันนี้สูงกว่าค่าเฉลี่ยต่อวันของคุณ ${todayVsAvgRatio.toFixed(1)} เท่า`;
  } else if (highTransactions.length > 0 && thisMonthExpense > 0) {
    alertTriggered = true;
    alertMessage = `พบรายการใช้จ่ายสูงกว่าปกติ (${highTransactions[0].category}) ในช่วง 30 วันที่ผ่านมา`;
  }

  const thisMonthBreakdown = getCategoryBreakdown(
    transactions.filter((t) => getMonthKey(t.date) === thisMonthKey),
    'expense'
  );

  const expenseChangePct =
    lastMonthExpense > 0
      ? ((thisMonthExpense - lastMonthExpense) / lastMonthExpense) * 100
      : null;

  return {
    todayExpense,
    todayIncome,
    weekExpense,
    weekIncome,
    thisMonthExpense,
    lastMonthExpense,
    expenseChangePct,
    topExpenseCategory: thisMonthBreakdown[0] || null,
    avgDailyExpense30d,
    unusualAlert: {
      triggered: alertTriggered,
      message: alertMessage,
      todayVsAvgRatio,
      highTransactions,
    },
  };
}
