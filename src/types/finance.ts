export type TransactionType = 'income' | 'expense' | 'transfer';

export type WalletType = 'cash' | 'bank' | 'ewallet';

export type NavSection =
  | 'dashboard'
  | 'add'
  | 'history'
  | 'analytics'
  | 'budget'
  | 'goals'
  | 'wallets'
  | 'reports'
  | 'settings';

export type DashboardPeriod = 'today' | '7d' | 'this_month' | 'last_month' | 'custom';

export const INCOME_CATEGORIES = [
  'เงินเดือน',
  'เงินค่าขนม',
  'รายได้พิเศษ',
  'งานพาร์ตไทม์',
  'เงินของขวัญ',
  'อื่น ๆ',
] as const;

export const EXPENSE_CATEGORIES = [
  'อาหารและเครื่องดื่ม',
  'การเดินทาง',
  'การศึกษา',
  'เสื้อผ้าและเครื่องแต่งกาย',
  'ความบันเทิง',
  'ช้อปปิ้ง',
  'สุขภาพ',
  'ค่าโทรศัพท์และอินเทอร์เน็ต',
  'อื่น ๆ',
] as const;

export const PAYMENT_METHODS = [
  'เงินสด',
  'โอนผ่านธนาคาร',
  'พร้อมเพย์',
  'บัตรเดบิต / เครดิต',
  'กระเป๋าเงินดิจิทัล (E-Wallet)',
] as const;

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'เงินสด',
  bank: 'บัญชีธนาคาร',
  ewallet: 'กระเป๋าเงินดิจิทัล',
};

export const SAVING_GOAL_PRESETS = [
  { key: 'phone', label: 'ซื้อโทรศัพท์' },
  { key: 'computer', label: 'ซื้อคอมพิวเตอร์' },
  { key: 'travel', label: 'ท่องเที่ยว' },
  { key: 'emergency', label: 'เงินสำรองฉุกเฉิน' },
  { key: 'other', label: 'เป้าหมายอื่น ๆ' },
] as const;

export const CATEGORY_COLORS: Record<string, string> = {
  'อาหารและเครื่องดื่ม': '#ef4444',
  'การเดินทาง': '#f97316',
  'การศึกษา': '#3b82f6',
  'เสื้อผ้าและเครื่องแต่งกาย': '#ec4899',
  'ความบันเทิง': '#8b5cf6',
  'ช้อปปิ้ง': '#f59e0b',
  'สุขภาพ': '#10b981',
  'ค่าโทรศัพท์และอินเทอร์เน็ต': '#06b6d4',
  'เงินเดือน': '#16a34a',
  'เงินค่าขนม': '#22c55e',
  'รายได้พิเศษ': '#0d9488',
  'งานพาร์ตไทม์': '#059669',
  'เงินของขวัญ': '#65a30d',
  'อื่น ๆ': '#64748b',
  'โอนเงินระหว่างกระเป๋า': '#0284c7',
};

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  note: string;
  walletId: string;
  toWalletId?: string; // only for transfer
  paymentMethod: string;
  receiptImage?: string; // base64 compressed jpeg data URL
  createdAt: string;
  updatedAt: string;
}

export interface BudgetConfig {
  monthlyTotalLimit: number;
  categoryLimits: Record<string, number>;
}

export interface SavingGoal {
  id: string;
  name: string;
  presetType: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface StoredAuthUser extends UserProfile {
  salt: string;
  passwordHash: string;
}

export interface UserFinancialData {
  wallets: Wallet[];
  transactions: Transaction[];
  budget: BudgetConfig;
  goals: SavingGoal[];
  themePreference?: 'light' | 'dark';
}
