import React, { useState } from 'react';
import {
  Check,
  Download,
  Moon,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { validateBackupPayload } from '../services/storage';
import { UserFinancialData, UserProfile } from '../types/finance';

interface SettingsViewProps {
  user: UserProfile;
  data: UserFinancialData;
  isDark: boolean;
  onToggleTheme: () => void;
  onUpdateName: (name: string) => void;
  onRestoreBackup: (restored: UserFinancialData) => void;
  onClearTransactions: () => void;
}

export function SettingsView({
  user,
  data,
  isDark,
  onToggleTheme,
  onUpdateName,
  onRestoreBackup,
  onClearTransactions,
}: SettingsViewProps) {
  const [name, setName] = useState(user.name);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      onUpdateName(name);
      setStatusMsg('อัปเดตชื่อบัญชีผู้ใช้เรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้');
    }
  };

  const handleExportJSON = () => {
    const payload = {
      app: 'MONEY TRACKER – Daily Income & Expense',
      exportedAt: new Date().toISOString(),
      user: { name: user.name, email: user.email },
      data,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MoneyTracker_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('ดาวน์โหลดไฟล์สำรองข้อมูล (.json) เรียบร้อยแล้ว');
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('');
    setErrorMsg('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateBackupPayload(parsed);
      onRestoreBackup(validated);
      setStatusMsg('กู้คืนข้อมูลจากไฟล์สำรองเรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไฟล์สำรองข้อมูลไม่ถูกต้อง');
    }
    e.target.value = '';
  };

  return (
    <div className="max-w-3xl space-y-6">
      {statusMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Account Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          ข้อมูลบัญชีผู้ใช้งาน
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              ชื่อที่แสดง
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              รูปแบบการจัดเก็บข้อมูล
            </label>
            <input
              type="text"
              disabled
              value="บันทึกอัตโนมัติบนอุปกรณ์นี้ (ไม่ต้องล็อกอิน)"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950/60 text-sm text-slate-500"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <Check className="w-4 h-4" />
            บันทึกโปรไฟล์
          </button>
        </div>
      </form>

      {/* Theme Appearance */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            โหมดการแสดงผล (Light / Dark Mode)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            ปัจจุบันใช้งานโหมด: {isDark ? 'โหมดมืด (Dark Mode)' : 'โหมดสว่าง (Light Mode)'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-semibold cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {isDark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
        </button>
      </div>

      {/* Backup & Restore */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            สำรองและกู้คืนข้อมูล (Backup &amp; Restore)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            ส่งออกข้อมูลกระเป๋าเงิน รายการธุรกรรม งบประมาณ และเป้าหมายการออมเป็นไฟล์ JSON
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            สำรองข้อมูล (.json)
          </button>

          <label className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold cursor-pointer">
            <Upload className="w-4 h-4" />
            กู้คืนข้อมูลจากไฟล์
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleImportJSON}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            จัดการข้อมูลธุรกรรม
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            ข้อมูลทั้งหมดถูกบันทึกถาวรบนเบราว์เซอร์ของคุณและไม่หายเมื่อรีเฟรชหน้าเว็บ
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              ล้างรายการธุรกรรมทั้งหมด
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearTransactions();
                  setConfirmClear(false);
                  setStatusMsg('ล้างรายการธุรกรรมทั้งหมดเรียบร้อยแล้ว');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                ยืนยันลบทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
