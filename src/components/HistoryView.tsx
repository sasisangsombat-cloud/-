import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Edit3,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  NavSection,
  Transaction,
  Wallet,
} from '../types/finance';
import { summarizeTransactions } from '../utils/analytics';
import {
  formatTHB,
  formatThaiDateLong,
  getCurrentMonthKey,
  getTodayDateStr,
} from '../utils/format';

interface HistoryViewProps {
  wallets: Wallet[];
  transactions: Transaction[];
  onNavigate: (section: NavSection) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onPreviewReceipt: (imageUrl: string) => void;
}

type DateScope = 'all' | 'day' | 'month' | 'year';
type SortBy = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export function HistoryView({
  wallets,
  transactions,
  onNavigate,
  onEditTransaction,
  onDeleteTransaction,
  onPreviewReceipt,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [walletFilter, setWalletFilter] = useState('all');
  const [dateScope, setDateScope] = useState<DateScope>('all');
  const [dayValue, setDayValue] = useState(getTodayDateStr());
  const [monthValue, setMonthValue] = useState(getCurrentMonthKey());
  const [yearValue, setYearValue] = useState(getTodayDateStr().slice(0, 4));
  const [sortBy, setSortBy] = useState<SortBy>('date_desc');

  const availableYears = useMemo(() => {
    const years = new Set<string>([getTodayDateStr().slice(0, 4)]);
    transactions.forEach((t) => years.add(t.date.slice(0, 4)));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const allCategories = useMemo(() => {
    const set = new Set<string>([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES]);
    transactions.forEach((t) => set.add(t.category));
    return Array.from(set);
  }, [transactions]);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (
          walletFilter !== 'all' &&
          tx.walletId !== walletFilter &&
          tx.toWalletId !== walletFilter
        ) {
          return false;
        }
        if (dateScope === 'day' && tx.date !== dayValue) return false;
        if (dateScope === 'month' && tx.date.slice(0, 7) !== monthValue) return false;
        if (dateScope === 'year' && tx.date.slice(0, 4) !== yearValue) return false;

        if (q) {
          const wName = (walletMap.get(tx.walletId) || '').toLowerCase();
          const hit =
            tx.note.toLowerCase().includes(q) ||
            tx.category.toLowerCase().includes(q) ||
            tx.paymentMethod.toLowerCase().includes(q) ||
            wName.includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date_desc') return `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
        if (sortBy === 'date_asc') return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
        if (sortBy === 'amount_desc') return b.amount - a.amount;
        return a.amount - b.amount;
      });
  }, [
    transactions,
    search,
    typeFilter,
    categoryFilter,
    walletFilter,
    dateScope,
    dayValue,
    monthValue,
    yearValue,
    sortBy,
    walletMap,
  ]);

  const totals = useMemo(() => summarizeTransactions(filtered), [filtered]);

  // Group into timeline by date when sorted by date; flat list when sorted by amount
  const groupedTimeline = useMemo(() => {
    if (sortBy === 'amount_desc' || sortBy === 'amount_asc') {
      return [{ date: 'เรียงตามจำนวนเงิน', items: filtered }];
    }
    const groups = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const list = groups.get(tx.date) || [];
      list.push(tx);
      groups.set(tx.date, list);
    }
    return Array.from(groups.entries()).map(([date, items]) => ({
      date: formatThaiDateLong(date),
      items,
    }));
  }, [filtered, sortBy]);

  return (
    <div className="space-y-5">
      {/* Filter Controls Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อรายการ หมวดหมู่ กระเป๋าเงิน หรือช่องทางชำระ..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'income', label: 'รายรับ' },
                { id: 'expense', label: 'รายจ่าย' },
                { id: 'transfer', label: 'โอนเงิน' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  typeFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm"
            aria-label="กรองตามหมวดหมู่"
          >
            <option value="all">ทุกหมวดหมู่</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm"
            aria-label="กรองตามกระเป๋าเงิน"
          >
            <option value="all">ทุกกระเป๋าเงิน</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={dateScope}
              onChange={(e) => setDateScope(e.target.value as DateScope)}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm flex-1"
              aria-label="เลือกดูย้อนหลังตามช่วงเวลา"
            >
              <option value="all">ทุกช่วงเวลา</option>
              <option value="day">รายวัน</option>
              <option value="month">รายเดือน</option>
              <option value="year">รายปี</option>
            </select>

            {dateScope === 'day' && (
              <input
                type="date"
                value={dayValue}
                onChange={(e) => setDayValue(e.target.value)}
                className="min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-num"
              />
            )}
            {dateScope === 'month' && (
              <input
                type="month"
                value={monthValue}
                onChange={(e) => setMonthValue(e.target.value)}
                className="min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-num"
              />
            )}
            {dateScope === 'year' && (
              <select
                value={yearValue}
                onChange={(e) => setYearValue(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-num"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {Number(y) + 543}
                  </option>
                ))}
              </select>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm"
            aria-label="เรียงลำดับ"
          >
            <option value="date_desc">เรียง: วันที่ล่าสุด</option>
            <option value="date_asc">เรียง: วันที่เก่าสุด</option>
            <option value="amount_desc">เรียง: จำนวนเงินมากสุด</option>
            <option value="amount_asc">เรียง: จำนวนเงินน้อยสุด</option>
          </select>
        </div>

        {/* Automatic Filtered Totals Strip */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="text-slate-500 dark:text-slate-400">
            พบ <span className="font-mono-num font-semibold text-slate-900 dark:text-white">{filtered.length}</span> รายการ
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono-num tabular-nums">
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              รายรับ: +{formatTHB(totals.income)}
            </span>
            <span className="text-rose-600 dark:text-rose-400 font-semibold">
              รายจ่าย: -{formatTHB(totals.expense)}
            </span>
            <span className="text-slate-900 dark:text-white font-bold">
              สุทธิ: {totals.netSavings >= 0 ? '+' : ''}
              {formatTHB(totals.netSavings)}
            </span>
          </div>
        </div>
      </div>

      {/* Timeline / List */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            ไม่พบประวัติธุรกรรมตามเงื่อนไขที่เลือก
          </p>
          <button
            type="button"
            onClick={() => onNavigate('add')}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-emerald-400 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            เพิ่มรายการใหม่
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedTimeline.map((group) => (
            <div
              key={group.date}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
            >
              <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>{group.date}</span>
                <span className="font-mono-num">{group.items.length} รายการ</span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.items.map((tx) => {
                  const walletName = walletMap.get(tx.walletId) || 'กระเป๋าเงิน';
                  const targetName = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
                  return (
                    <div
                      key={tx.id}
                      className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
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
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {tx.note || tx.category}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span>{tx.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {tx.date} {tx.time}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{targetName ? `${walletName} → ${targetName}` : walletName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{tx.paymentMethod}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <div className="text-right mr-1">
                          <div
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
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500">
                            {tx.type === 'income' ? 'รายรับ' : tx.type === 'expense' ? 'รายจ่าย' : 'โอนเงิน'}
                          </div>
                        </div>

                        {tx.receiptImage && (
                          <button
                            type="button"
                            onClick={() => onPreviewReceipt(tx.receiptImage!)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            aria-label="ดูใบเสร็จ"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          aria-label="แก้ไขรายการ"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          aria-label="ลบรายการ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
