import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Clock,
  FileText,
  LayoutDashboard,
  Menu,
  Moon,
  PieChart,
  Plus,
  PlusCircle,
  Settings,
  Sun,
  Target,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { BudgetView } from './components/BudgetView';
import { DashboardView } from './components/DashboardView';
import { GoalsView } from './components/GoalsView';
import { HistoryView } from './components/HistoryView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { TransactionFormView } from './components/TransactionFormView';
import { WalletsView } from './components/WalletsView';
import {
  generateRecordId,
  getLocalProfile,
  loadUserData,
  saveUserData,
  updateLocalProfile,
} from './services/storage';
import {
  BudgetConfig,
  NavSection,
  SavingGoal,
  Transaction,
  UserFinancialData,
  UserProfile,
  Wallet,
} from './types/finance';

const NAV_ITEMS: { id: NavSection; label: string; subtitle: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', subtitle: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'add', label: 'เพิ่มรายการ', subtitle: 'บันทึกรายรับรายจ่าย', icon: PlusCircle },
  { id: 'history', label: 'ประวัติ', subtitle: 'รายการย้อนหลัง', icon: Clock },
  { id: 'analytics', label: 'วิเคราะห์', subtitle: 'วิเคราะห์การเงิน', icon: BarChart3 },
  { id: 'budget', label: 'งบประมาณ', subtitle: 'วางแผนค่าใช้จ่าย', icon: PieChart },
  { id: 'goals', label: 'เป้าหมายการออม', subtitle: 'ติดตามเงินออม', icon: Target },
  { id: 'wallets', label: 'กระเป๋าเงิน', subtitle: 'จัดการบัญชี', icon: WalletIcon },
  { id: 'reports', label: 'รายงาน', subtitle: 'สรุปข้อมูล', icon: FileText },
  { id: 'settings', label: 'ตั้งค่า', subtitle: 'จัดการบัญชีผู้ใช้', icon: Settings },
];

export default function App() {
  const [user, setUser] = useState<UserProfile>(() => getLocalProfile());
  const [data, setData] = useState<UserFinancialData>(() => loadUserData(getLocalProfile().id));

  const [isDark, setIsDark] = useState<boolean>(() => {
    const d = loadUserData(getLocalProfile().id);
    return d.themePreference === 'dark' || localStorage.getItem('mt_theme_pref') === 'dark';
  });

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [receiptModalUrl, setReceiptModalUrl] = useState<string | null>(null);
  const [deleteTxId, setDeleteTxId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const lastSaveSigRef = useRef<{ sig: string; at: number } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('mt_theme_pref', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  const persistData = (updater: (prev: UserFinancialData) => UserFinancialData) => {
    const next = updater(data);
    try {
      saveUserData(user.id, next);
      setData(next);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้', 'error');
    }
  };

  const handleToggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    const next: UserFinancialData = {
      ...data,
      themePreference: nextDark ? 'dark' : 'light',
    };
    try {
      saveUserData(user.id, next);
      setData(next);
    } catch {
      // ignore storage theme write failure
    }
  };

  const handleSaveTransaction = (
    payload: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>,
    editId?: string
  ) => {
    // Duplicate submission protection within 3 seconds for new entries
    if (!editId) {
      const sig = `${payload.type}|${payload.amount}|${payload.category}|${payload.date}|${payload.time}|${payload.walletId}|${payload.note}`;
      const nowMs = Date.now();
      if (
        lastSaveSigRef.current &&
        lastSaveSigRef.current.sig === sig &&
        nowMs - lastSaveSigRef.current.at < 3000
      ) {
        showToast('ป้องกันการบันทึกข้อมูลซ้ำ กรุณารอสักครู่', 'error');
        return;
      }
      lastSaveSigRef.current = { sig, at: nowMs };
    }

    const now = new Date().toISOString();
    if (editId) {
      persistData((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === editId ? { ...t, ...payload, updatedAt: now } : t
        ),
      }));
      setEditingTx(null);
      setActiveSection('history');
      showToast('อัปเดตรายการเรียบร้อยแล้ว');
    } else {
      const newTx: Transaction = {
        ...payload,
        id: generateRecordId('tx'),
        createdAt: now,
        updatedAt: now,
      };
      persistData((prev) => ({
        ...prev,
        transactions: [newTx, ...prev.transactions],
      }));
      showToast('บันทึกรายการเรียบร้อยแล้ว');
      setActiveSection('dashboard');
    }
  };

  const confirmDeleteTransaction = () => {
    if (!deleteTxId) return;
    const id = deleteTxId;
    persistData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
    setDeleteTxId(null);
    showToast('ลบรายการเรียบร้อยแล้ว');
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setActiveSection('add');
  };

  const handleSaveBudget = (nextBudget: BudgetConfig) => {
    persistData((prev) => ({ ...prev, budget: nextBudget }));
    showToast('บันทึกงบประมาณเรียบร้อยแล้ว');
  };

  const handleAddGoal = (goal: Omit<SavingGoal, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newGoal: SavingGoal = {
      ...goal,
      id: generateRecordId('goal'),
      createdAt: now,
      updatedAt: now,
    };
    persistData((prev) => ({ ...prev, goals: [newGoal, ...prev.goals] }));
    showToast('เพิ่มเป้าหมายการออมแล้ว');
  };

  const handleUpdateGoal = (id: string, patch: Partial<SavingGoal>) => {
    const now = new Date().toISOString();
    persistData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch, updatedAt: now } : g)),
    }));
    showToast('อัปเดตเป้าหมายการออมแล้ว');
  };

  const handleDeleteGoal = (id: string) => {
    persistData((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
    showToast('ลบเป้าหมายการออมแล้ว');
  };

  const handleAddWallet = (w: Omit<Wallet, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newWallet: Wallet = {
      ...w,
      id: generateRecordId('wal'),
      createdAt: now,
      updatedAt: now,
    };
    persistData((prev) => ({ ...prev, wallets: [...prev.wallets, newWallet] }));
    showToast('เพิ่มกระเป๋าเงินเรียบร้อยแล้ว');
  };

  const handleUpdateWallet = (id: string, patch: Partial<Wallet>) => {
    const now = new Date().toISOString();
    persistData((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w) => (w.id === id ? { ...w, ...patch, updatedAt: now } : w)),
    }));
    showToast('อัปเดตกระเป๋าเงินเรียบร้อยแล้ว');
  };

  const handleDeleteWallet = (id: string) => {
    const usedInTx = data.transactions.some(
      (t) => t.walletId === id || t.toWalletId === id
    );
    if (usedInTx) {
      showToast('ไม่สามารถลบกระเป๋าเงินที่มีประวัติธุรกรรมอยู่ได้', 'error');
      return;
    }
    persistData((prev) => ({
      ...prev,
      wallets: prev.wallets.filter((w) => w.id !== id),
    }));
    showToast('ลบกระเป๋าเงินเรียบร้อยแล้ว');
  };

  const handleTransfer = (payload: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newTx: Transaction = {
      ...payload,
      id: generateRecordId('tx'),
      createdAt: now,
      updatedAt: now,
    };
    persistData((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));
    showToast('โอนเงินระหว่างกระเป๋าเรียบร้อยแล้ว');
  };

  const handleNavigate = (section: NavSection) => {
    if (section !== 'add') setEditingTx(null);
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-30">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 flex items-center justify-center shrink-0">
            <WalletIcon className="w-5 h-5" />
          </div>
          <span className="font-display font-bold text-base tracking-tight whitespace-nowrap truncate">
            MONEY TRACKER
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="เมนูหลัก">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
            {user.name}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {user.email}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-[52px] lg:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden w-8 h-8 rounded-lg bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 flex items-center justify-center shrink-0">
              <WalletIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {currentNav.label}
                <span className="hidden sm:inline font-normal text-slate-400 dark:text-slate-500 ml-2 text-xs">
                  {currentNav.subtitle}
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="สลับโหมดสี"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                handleNavigate('add');
              }}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold hover:bg-slate-800 dark:hover:bg-emerald-400 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              เพิ่มรายการ
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 lg:pb-10">
          {activeSection === 'dashboard' && (
            <DashboardView
              wallets={data.wallets}
              transactions={data.transactions}
              onNavigate={handleNavigate}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={(id) => setDeleteTxId(id)}
              onPreviewReceipt={(url) => setReceiptModalUrl(url)}
            />
          )}

          {activeSection === 'add' && (
            <TransactionFormView
              wallets={data.wallets}
              editingTransaction={editingTx}
              onSave={handleSaveTransaction}
              onCancelEdit={() => {
                setEditingTx(null);
                setActiveSection('history');
              }}
            />
          )}

          {activeSection === 'history' && (
            <HistoryView
              wallets={data.wallets}
              transactions={data.transactions}
              onNavigate={handleNavigate}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={(id) => setDeleteTxId(id)}
              onPreviewReceipt={(url) => setReceiptModalUrl(url)}
            />
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView transactions={data.transactions} />
          )}

          {activeSection === 'budget' && (
            <BudgetView
              budget={data.budget}
              transactions={data.transactions}
              onSaveBudget={handleSaveBudget}
            />
          )}

          {activeSection === 'goals' && (
            <GoalsView
              goals={data.goals}
              onAddGoal={handleAddGoal}
              onUpdateGoal={handleUpdateGoal}
              onDeleteGoal={handleDeleteGoal}
            />
          )}

          {activeSection === 'wallets' && (
            <WalletsView
              wallets={data.wallets}
              transactions={data.transactions}
              onAddWallet={handleAddWallet}
              onUpdateWallet={handleUpdateWallet}
              onDeleteWallet={handleDeleteWallet}
              onTransfer={handleTransfer}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView
              user={user}
              wallets={data.wallets}
              transactions={data.transactions}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              user={user}
              data={data}
              isDark={isDark}
              onToggleTheme={handleToggleTheme}
              onUpdateName={(newName) => {
                const updated = updateLocalProfile(newName);
                setUser(updated);
              }}
              onRestoreBackup={(restored) => {
                saveUserData(user.id, restored);
                setData(restored);
                setIsDark(restored.themePreference === 'dark');
              }}
              onClearTransactions={() => {
                persistData((prev) => ({ ...prev, transactions: [] }));
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (58px height for <= 15% sticky cap) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="แถบนำทางมือถือ"
      >
        <div className="grid grid-cols-5 h-[58px] items-center">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              activeSection === 'dashboard'
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>ภาพรวม</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('history')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              activeSection === 'history'
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Clock className="w-5 h-5" />
            <span>ประวัติ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              handleNavigate('add');
            }}
            className="min-h-[44px] flex flex-col items-center justify-center"
            aria-label="เพิ่มรายการ"
          >
            <span className="w-11 h-9 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 flex items-center justify-center shadow-xs">
              <Plus className="w-5 h-5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('budget')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              activeSection === 'budget'
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <PieChart className="w-5 h-5" />
            <span>งบประมาณ</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              ['analytics', 'goals', 'wallets', 'reports', 'settings'].includes(activeSection)
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>เมนูทั้งหมด</span>
          </button>
        </div>
      </nav>

      {/* Mobile All-9-Menu Bottom Sheet */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full bg-white dark:bg-slate-900 rounded-t-3xl p-5 pb-8 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{user.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500"
                aria-label="ปิดเมนู"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`min-h-[76px] p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs font-medium leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTxId && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTxId(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ยืนยันการลบรายการ
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              คุณต้องการลบรายการธุรกรรมนี้หรือไม่? ยอดเงินคงเหลือและกราฟทั้งหมดจะถูกคำนวณใหม่ทันที
            </p>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTxId(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={confirmDeleteTransaction}
                className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                ลบรายการ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Image Lightbox */}
      {receiptModalUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReceiptModalUrl(null)}
        >
          <div
            className="relative max-w-lg w-full bg-white dark:bg-slate-900 rounded-2xl p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setReceiptModalUrl(null)}
              className="absolute top-3 right-3 min-w-[40px] min-h-[40px] rounded-full bg-slate-900/80 text-white flex items-center justify-center cursor-pointer"
              aria-label="ปิดรูปใบเสร็จ"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={receiptModalUrl}
              alt="รูปภาพใบเสร็จ"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-semibold ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
