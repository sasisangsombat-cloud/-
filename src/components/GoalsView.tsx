import React, { useState } from 'react';
import { Check, Edit3, Plus, Target, Trash2 } from 'lucide-react';
import { SAVING_GOAL_PRESETS, SavingGoal } from '../types/finance';
import { daysBetween, formatTHB, formatThaiDate, getTodayDateStr } from '../utils/format';

interface GoalsViewProps {
  goals: SavingGoal[];
  onAddGoal: (goal: Omit<SavingGoal, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateGoal: (id: string, patch: Partial<SavingGoal>) => void;
  onDeleteGoal: (id: string) => void;
}

export function GoalsView({
  goals,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
}: GoalsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [presetType, setPresetType] = useState<string>('phone');
  const [name, setName] = useState('ซื้อโทรศัพท์');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('0');
  const [targetDate, setTargetDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [depositInputs, setDepositInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const handlePresetSelect = (key: string, label: string) => {
    setPresetType(key);
    if (!editingId) {
      setName(key === 'other' ? '' : label);
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setPresetType('phone');
    setName('ซื้อโทรศัพท์');
    setTargetAmount('');
    setSavedAmount('0');
    setError('');
  };

  const startEdit = (g: SavingGoal) => {
    setEditingId(g.id);
    setPresetType(g.presetType);
    setName(g.name);
    setTargetAmount(String(g.targetAmount));
    setSavedAmount(String(g.savedAmount));
    setTargetDate(g.targetDate);
    setShowForm(true);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const targetNum = Number(targetAmount);
    const savedNum = Math.max(0, Number(savedAmount) || 0);
    if (!name.trim()) {
      setError('กรุณาระบุชื่อเป้าหมาย');
      return;
    }
    if (!Number.isFinite(targetNum) || targetNum <= 0) {
      setError('จำนวนเงินเป้าหมายต้องมากกว่า 0 บาท');
      return;
    }
    if (!targetDate) {
      setError('กรุณาระบุวันที่ต้องการบรรลุเป้าหมาย');
      return;
    }

    if (editingId) {
      onUpdateGoal(editingId, {
        name: name.trim(),
        presetType,
        targetAmount: targetNum,
        savedAmount: savedNum,
        targetDate,
      });
    } else {
      onAddGoal({
        name: name.trim(),
        presetType,
        targetAmount: targetNum,
        savedAmount: savedNum,
        targetDate,
      });
    }
    resetForm();
  };

  const handleDeposit = (goal: SavingGoal) => {
    const addVal = Number(depositInputs[goal.id]);
    if (!Number.isFinite(addVal) || addVal <= 0) return;
    onUpdateGoal(goal.id, {
      savedAmount: goal.savedAmount + addVal,
    });
    setDepositInputs((prev) => ({ ...prev, [goal.id]: '' }));
  };

  const today = getTodayDateStr();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            เป้าหมายการออม ({goals.length} เป้าหมาย)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            ระบบคำนวณยอดที่ต้องออมต่อวันและต่อเดือนให้อัตโนมัติ
          </p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? resetForm() : setShowForm(true))}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold hover:bg-slate-800 dark:hover:bg-emerald-400 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'ปิดฟอร์ม' : 'เพิ่มเป้าหมายใหม่'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {editingId ? 'แก้ไขเป้าหมายการออม' : 'ตั้งเป้าหมายการออมใหม่'}
          </h3>

          {error && (
            <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
              ประเภทเป้าหมาย
            </div>
            <div className="flex flex-wrap gap-2">
              {SAVING_GOAL_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handlePresetSelect(p.key, p.label)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                    presetType === p.key
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                ชื่อเป้าหมาย *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น ซื้อคอมพิวเตอร์ใหม่"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                วันที่ต้องการบรรลุเป้าหมาย *
              </label>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                จำนวนเงินเป้าหมาย (บาท) *
              </label>
              <input
                type="number"
                required
                min="1"
                step="100"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="30000"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                จำนวนเงินที่ออมแล้ว (บาท)
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={savedAmount}
                onChange={(e) => setSavedAmount(e.target.value)}
                placeholder="0"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs font-semibold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              บันทึกเป้าหมาย
            </button>
          </div>
        </form>
      )}

      {goals.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <Target className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            คุณยังไม่มีเป้าหมายการออม เริ่มสร้างเป้าหมายเพื่อวางแผนการเก็บเงิน
          </p>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            สร้างเป้าหมายแรก
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {goals.map((goal) => {
            const pct = Math.min(100, (goal.savedAmount / goal.targetAmount) * 100);
            const remainingAmount = Math.max(0, goal.targetAmount - goal.savedAmount);
            const daysLeft = Math.max(1, daysBetween(today, goal.targetDate));
            const monthsLeft = Math.max(1, daysLeft / 30);
            const perDay = remainingAmount / daysLeft;
            const perMonth = remainingAmount / monthsLeft;
            const completed = goal.savedAmount >= goal.targetAmount;

            return (
              <div
                key={goal.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {goal.name}
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                      <span>เป้าหมายวันที่ {formatThaiDate(goal.targetDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {completed
                          ? 'สำเร็จแล้ว!'
                          : goal.targetDate < today
                          ? 'เลยกำหนดเวลา'
                          : `เหลืออีก ${daysLeft} วัน`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(goal)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="แก้ไขเป้าหมาย"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      aria-label="ลบเป้าหมาย"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-baseline text-xs mb-1.5">
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white text-sm">
                      {formatTHB(goal.savedAmount)}{' '}
                      <span className="font-normal text-slate-400">
                        / {formatTHB(goal.targetAmount)}
                      </span>
                    </span>
                    <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {!completed && (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">ต้องออมเฉลี่ยต่อวัน</div>
                      <div className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">
                        {formatTHB(perDay)} / วัน
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">ต้องออมเฉลี่ยต่อเดือน</div>
                      <div className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">
                        {formatTHB(perMonth)} / เดือน
                      </div>
                    </div>
                  </div>
                )}

                {!completed && (
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      step="50"
                      value={depositInputs[goal.id] || ''}
                      onChange={(e) =>
                        setDepositInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      placeholder="ระบุจำนวนเงินออมเพิ่ม (฿)"
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm font-mono-num"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeposit(goal)}
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      + ออมเพิ่ม
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
