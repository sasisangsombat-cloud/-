import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, ImagePlus, Trash2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  Transaction,
  TransactionType,
  Wallet,
} from '../types/finance';
import {
  compressReceiptImage,
  getCurrentTimeStr,
  getTodayDateStr,
} from '../utils/format';

interface TransactionFormViewProps {
  wallets: Wallet[];
  editingTransaction: Transaction | null;
  onSave: (payload: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>, editId?: string) => Promise<void> | void;
  onCancelEdit: () => void;
}

const QUICK_AMOUNTS = [50, 100, 200, 500, 1000];

export function TransactionFormView({
  wallets,
  editingTransaction,
  onSave,
  onCancelEdit,
}: TransactionFormViewProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(getTodayDateStr());
  const [time, setTime] = useState(getCurrentTimeStr());
  const [note, setNote] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id || wallets[0]?.id || '');
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [receiptImage, setReceiptImage] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(String(editingTransaction.amount));
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setTime(editingTransaction.time);
      setNote(editingTransaction.note);
      setWalletId(editingTransaction.walletId);
      setToWalletId(editingTransaction.toWalletId || wallets[1]?.id || '');
      setPaymentMethod(editingTransaction.paymentMethod);
      setReceiptImage(editingTransaction.receiptImage);
      setError('');
    } else {
      // Auto-detect current date & time when opening fresh form
      setDate(getTodayDateStr());
      setTime(getCurrentTimeStr());
      if (!walletId && wallets[0]) setWalletId(wallets[0].id);
      if (!toWalletId && wallets[1]) setToWalletId(wallets[1].id);
    }
  }, [editingTransaction, wallets]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setError('');
    if (nextType === 'income') {
      setCategory(INCOME_CATEGORIES[0]);
    } else if (nextType === 'expense') {
      setCategory(EXPENSE_CATEGORIES[0]);
    } else {
      setCategory('โอนเงินระหว่างกระเป๋า');
    }
  };

  const handleQuickAmount = (addVal: number) => {
    const cur = parseFloat(amount) || 0;
    setAmount(String(cur + addVal));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptImage(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปภาพได้');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('กรุณาระบุจำนวนเงินที่มากกว่า 0 บาท');
      return;
    }
    if (!walletId) {
      setError('กรุณาเลือกกระเป๋าเงิน');
      return;
    }
    if (type === 'transfer') {
      if (wallets.length < 2) {
        setError('ต้องมีกระเป๋าเงินอย่างน้อย 2 กระเป๋าเพื่อโอนเงินระหว่างกระเป๋า');
        return;
      }
      if (!toWalletId || toWalletId === walletId) {
        setError('กระเป๋าปลายทางต้องแตกต่างจากกระเป๋าต้นทาง');
        return;
      }
    }
    if (!date || !time) {
      setError('กรุณาระบุวันที่และเวลา');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          type,
          amount: Math.round(numAmount * 100) / 100,
          category: type === 'transfer' ? 'โอนเงินระหว่างกระเป๋า' : category,
          date,
          time,
          note: note.trim(),
          walletId,
          toWalletId: type === 'transfer' ? toWalletId : undefined,
          paymentMethod,
          receiptImage,
        },
        editingTransaction?.id
      );

      if (!editingTransaction) {
        setAmount('');
        setNote('');
        setReceiptImage(undefined);
        setDate(getTodayDateStr());
        setTime(getCurrentTimeStr());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setSaving(false);
    }
  };

  const categories =
    type === 'income' ? INCOME_CATEGORIES : type === 'expense' ? EXPENSE_CATEGORIES : [];

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editingTransaction ? 'แก้ไขรายการธุรกรรม' : 'บันทึกรายการใหม่'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              กรอกข้อมูลรายรับ รายจ่าย หรือโอนระหว่างกระเป๋า
            </p>
          </div>
          {editingTransaction && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              ยกเลิกการแก้ไข
            </button>
          )}
        </div>

        {/* Type Segmented Control */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => handleTypeChange('expense')}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              type === 'expense'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            รายจ่าย (-)
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('income')}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              type === 'income'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            รายรับ (+)
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('transfer')}
            className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              type === 'transfer'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            โอนกระเป๋า
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Amount Input */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              จำนวนเงิน (บาท) *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                ฿
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[56px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-2xl font-bold font-mono-num tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
              />
            </div>
            <div className="flex flex-wrap gap-2 mt-2.5">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickAmount(val)}
                  className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono-num font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  +{val.toLocaleString()}
                </button>
              ))}
              {amount && (
                <button
                  type="button"
                  onClick={() => setAmount('')}
                  className="min-h-[36px] px-3 py-1 rounded-lg text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  ล้างยอด
                </button>
              )}
            </div>
          </div>

          {/* Category */}
          {type !== 'transfer' ? (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
                หมวดหมู่ *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer truncate ${
                      category === cat
                        ? type === 'income'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 text-xs text-sky-800 dark:text-sky-200 flex items-center gap-2.5">
              <ArrowLeftRight className="w-4 h-4 shrink-0" />
              <span>
                การโอนเงินระหว่างกระเป๋าจะย้ายยอดเงินระหว่างบัญชี โดยไม่นับเป็นรายรับหรือรายจ่ายรวม
              </span>
            </div>
          )}

          {/* Wallet Selection */}
          <div className={`grid grid-cols-1 ${type === 'transfer' ? 'sm:grid-cols-2' : ''} gap-4`}>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {type === 'transfer' ? 'กระเป๋าต้นทาง *' : 'กระเป๋าเงิน / บัญชี *'}
              </label>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  กระเป๋าปลายทาง *
                </label>
                <select
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Date, Time & Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                วันที่ *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                เวลา *
              </label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                ช่องทางการชำระเงิน
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              รายละเอียดเพิ่มเติม / ชื่อรายการ
            </label>
            <input
              type="text"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ข้าวกลางวัน, ค่ารถไฟฟ้า, เงินเดือนเดือนนี้"
              className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          {/* Receipt Upload (Optional) */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              แนบรูปภาพใบเสร็จ (ไม่บังคับ)
            </label>
            {receiptImage ? (
              <div className="relative inline-block">
                <img
                  src={receiptImage}
                  alt="รูปภาพใบเสร็จ"
                  className="max-h-48 rounded-xl border border-slate-200 dark:border-slate-700 object-contain"
                />
                <button
                  type="button"
                  onClick={() => setReceiptImage(undefined)}
                  className="absolute top-2 right-2 min-w-[36px] min-h-[36px] rounded-full bg-slate-900/80 text-white flex items-center justify-center hover:bg-rose-600 transition-colors cursor-pointer"
                  aria-label="ลบรูปใบเสร็จ"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 min-h-[52px] px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer transition-colors">
                <ImagePlus className="w-4 h-4" />
                <span>เลือกรูปใบเสร็จหรือสลิปโอนเงิน (ย่อขนาดอัตโนมัติ)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Submit */}
          <div className="flex items-center gap-3 pt-2">
            {editingTransaction && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="flex-1 min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
                ยกเลิก
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-[2] min-h-[48px] rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-emerald-400 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving
                ? 'กำลังบันทึก...'
                : editingTransaction
                ? 'บันทึกการแก้ไข'
                : 'บันทึกรายการ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
