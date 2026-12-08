import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Check,
  Edit3,
  Landmark,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { computeWalletBalance } from '../services/storage';
import {
  Transaction,
  WALLET_TYPE_LABELS,
  Wallet,
  WalletType,
} from '../types/finance';
import { formatTHB, getCurrentTimeStr, getTodayDateStr } from '../utils/format';

interface WalletsViewProps {
  wallets: Wallet[];
  transactions: Transaction[];
  onAddWallet: (w: Omit<Wallet, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateWallet: (id: string, patch: Partial<Wallet>) => void;
  onDeleteWallet: (id: string) => void;
  onTransfer: (payload: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

const WALLET_COLORS = ['#16a34a', '#0284c7', '#7c3aed', '#d97706', '#e11d48', '#0f172a'];

export function WalletsView({
  wallets,
  transactions,
  onAddWallet,
  onUpdateWallet,
  onDeleteWallet,
  onTransfer,
}: WalletsViewProps) {
  const [showWalletForm, setShowWalletForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [initialBalance, setInitialBalance] = useState('0');
  const [color, setColor] = useState(WALLET_COLORS[0]);

  const [showTransferForm, setShowTransferForm] = useState(false);
  const [fromWalletId, setFromWalletId] = useState(wallets[0]?.id || '');
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id || '');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [error, setError] = useState('');

  const walletSummaries = useMemo(() => {
    return wallets.map((w) => {
      const balance = computeWalletBalance(w, transactions);
      let income = 0;
      let expense = 0;
      for (const tx of transactions) {
        if (tx.type === 'income' && tx.walletId === w.id) income += tx.amount;
        if (tx.type === 'expense' && tx.walletId === w.id) expense += tx.amount;
      }
      return { wallet: w, balance, income, expense };
    });
  }, [wallets, transactions]);

  const totalBalance = useMemo(
    () => walletSummaries.reduce((s, item) => s + item.balance, 0),
    [walletSummaries]
  );

  const resetWalletForm = () => {
    setShowWalletForm(false);
    setEditingId(null);
    setName('');
    setType('bank');
    setInitialBalance('0');
    setColor(WALLET_COLORS[0]);
    setError('');
  };

  const openEdit = (w: Wallet) => {
    setEditingId(w.id);
    setName(w.name);
    setType(w.type);
    setInitialBalance(String(w.initialBalance));
    setColor(w.color);
    setShowWalletForm(true);
    setShowTransferForm(false);
    setError('');
  };

  const handleWalletSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('กรุณาระบุชื่อกระเป๋าเงิน');
      return;
    }
    const initBal = Number(initialBalance) || 0;
    if (editingId) {
      onUpdateWallet(editingId, {
        name: name.trim(),
        type,
        initialBalance: initBal,
        color,
      });
    } else {
      onAddWallet({
        name: name.trim(),
        type,
        initialBalance: initBal,
        color,
      });
    }
    resetWalletForm();
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = Number(transferAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('กรุณาระบุจำนวนเงินโอนที่มากกว่า 0 บาท');
      return;
    }
    if (!fromWalletId || !toWalletId || fromWalletId === toWalletId) {
      setError('กรุณาเลือกกระเป๋าต้นทางและปลายทางที่แตกต่างกัน');
      return;
    }
    onTransfer({
      type: 'transfer',
      amount: Math.round(amt * 100) / 100,
      category: 'โอนเงินระหว่างกระเป๋า',
      date: getTodayDateStr(),
      time: getCurrentTimeStr(),
      note: transferNote.trim() || 'โอนเงินระหว่างกระเป๋า',
      walletId: fromWalletId,
      toWalletId,
      paymentMethod: 'โอนผ่านธนาคาร',
    });
    setTransferAmount('');
    setTransferNote('');
    setShowTransferForm(false);
  };

  const renderIcon = (wType: WalletType) => {
    if (wType === 'cash') return <Banknote className="w-5 h-5" />;
    if (wType === 'bank') return <Landmark className="w-5 h-5" />;
    return <Smartphone className="w-5 h-5" />;
  };

  return (
    <div className="space-y-6">
      {/* Summary & Action Bar */}
      <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-300">ยอดเงินรวมทุกกระเป๋า ({wallets.length} บัญชี)</div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono-num tabular-nums">
            {formatTHB(totalBalance)}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {wallets.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                setFromWalletId(wallets[0].id);
                setToWalletId(wallets[1].id);
                setShowTransferForm(!showTransferForm);
                setShowWalletForm(false);
                setError('');
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              โอนเงินระหว่างกระเป๋า
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (showWalletForm) resetWalletForm();
              else {
                setShowWalletForm(true);
                setShowTransferForm(false);
              }
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            เพิ่มกระเป๋าเงิน
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Add/Edit Wallet Form */}
      {showWalletForm && (
        <form
          onSubmit={handleWalletSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {editingId ? 'แก้ไขกระเป๋าเงิน' : 'เพิ่มกระเป๋าเงินใหม่'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                ชื่อกระเป๋าเงิน *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น บัญชี KBank, TrueMoney"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                ประเภทบัญชี
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as WalletType)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="cash">เงินสด</option>
                <option value="bank">บัญชีธนาคาร</option>
                <option value="ewallet">กระเป๋าเงินดิจิทัล</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                ยอดเงินเริ่มต้น (บาท)
              </label>
              <input
                type="number"
                step="0.01"
                value={initialBalance}
                onChange={(e) => setInitialBalance(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
              สีประจำกระเป๋า
            </div>
            <div className="flex gap-2.5">
              {WALLET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full cursor-pointer transition-transform ${
                    color === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`เลือกสี ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={resetWalletForm}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs font-semibold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              บันทึกกระเป๋าเงิน
            </button>
          </div>
        </form>
      )}

      {/* Transfer Form */}
      {showTransferForm && wallets.length >= 2 && (
        <form
          onSubmit={handleTransferSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              โอนเงินระหว่างกระเป๋า
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              การโอนเงินระหว่างกระเป๋าจะไม่ถูกนับเป็นรายรับหรือรายจ่ายรวม
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                จากกระเป๋า
              </label>
              <select
                value={fromWalletId}
                onChange={(e) => setFromWalletId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                ไปยังกระเป๋า
              </label>
              <select
                value={toWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                จำนวนเงิน (บาท)
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              หมายเหตุ
            </label>
            <input
              type="text"
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="เช่น ถอนเงินสดเข้ากระเป๋า, เติมเงินเข้า Wallet"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowTransferForm(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              ยืนยันการโอนเงิน
            </button>
          </div>
        </form>
      )}

      {/* Wallets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {walletSummaries.map(({ wallet, balance, income, expense }) => (
          <div
            key={wallet.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: wallet.color }}
                >
                  {renderIcon(wallet.type)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {wallet.name}
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {WALLET_TYPE_LABELS[wallet.type]}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(wallet)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="แก้ไขกระเป๋าเงิน"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                {wallets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteWallet(wallet.id)}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    aria-label="ลบกระเป๋าเงิน"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">ยอดเงินคงเหลือ</div>
              <div className="mt-1 text-2xl font-bold font-mono-num tabular-nums text-slate-900 dark:text-white">
                {formatTHB(balance)}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs font-mono-num">
              <div>
                <div className="text-slate-400">เริ่มต้น</div>
                <div className="text-slate-700 dark:text-slate-300 font-medium">
                  {formatTHB(wallet.initialBalance)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">รายรับ</div>
                <div className="text-emerald-600 dark:text-emerald-400 font-medium">
                  +{formatTHB(income)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">รายจ่าย</div>
                <div className="text-rose-600 dark:text-rose-400 font-medium">
                  -{formatTHB(expense)}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
