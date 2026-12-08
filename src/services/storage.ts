import {
  BudgetConfig,
  SavingGoal,
  StoredAuthUser,
  Transaction,
  UserFinancialData,
  UserProfile,
  Wallet,
} from '../types/finance';

const USERS_KEY = 'mt_auth_users_v1';
const SESSION_KEY = 'mt_active_session_v1';
const DATA_KEY_PREFIX = 'mt_user_data_v1_';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}::${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash if subtle crypto unavailable in non-secure context
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < data.length; i++) {
    h1 = Math.imul(h1 ^ data[i], 2654435761);
    h2 = Math.imul(h2 ^ data[i], 1597334677);
  }
  return `${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

function getUsers(): StoredAuthUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredAuthUser[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getActiveSessionUser(): UserProfile | null {
  try {
    const userId = localStorage.getItem(SESSION_KEY);
    if (!userId) return null;
    const user = getUsers().find((u) => u.id === userId);
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
  } catch {
    return null;
  }
}

export async function registerUser(params: {
  name: string;
  email: string;
  password: string;
  initialCashBalance?: number;
}): Promise<UserProfile> {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!name) throw new Error('กรุณากรอกชื่อผู้ใช้งาน');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('รูปแบบอีเมลไม่ถูกต้อง');
  }
  if (password.length < 6) {
    throw new Error('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
  }

  const users = getUsers();
  if (users.some((u) => u.email === email)) {
    throw new Error('อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบ');
  }

  const salt = createId('salt');
  const passwordHash = await hashPassword(password, salt);
  const now = new Date().toISOString();
  const userId = createId('usr');

  const newUser: StoredAuthUser = {
    id: userId,
    name,
    email,
    salt,
    passwordHash,
    createdAt: now,
  };

  users.push(newUser);
  saveUsers(users);

  // Initialize clean empty account with 1 primary wallet (no mock transactions!)
  const initialBalance = Math.max(0, Number(params.initialCashBalance) || 0);
  const defaultWallet: Wallet = {
    id: createId('wal'),
    name: 'กระเป๋าเงินสดหลัก',
    type: 'cash',
    initialBalance,
    color: '#16a34a',
    createdAt: now,
    updatedAt: now,
  };

  const initialData: UserFinancialData = {
    wallets: [defaultWallet],
    transactions: [],
    budget: {
      monthlyTotalLimit: 0,
      categoryLimits: {},
    },
    goals: [],
    themePreference: 'light',
  };

  saveUserData(userId, initialData);
  localStorage.setItem(SESSION_KEY, userId);

  return {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    createdAt: newUser.createdAt,
  };
}

export async function loginUser(emailRaw: string, password: string): Promise<UserProfile> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) {
    throw new Error('กรุณากรอกอีเมลและรหัสผ่าน');
  }
  const users = getUsers();
  const found = users.find((u) => u.email === email);
  if (!found) {
    throw new Error('ไม่พบบัญชีผู้ใช้งานนี้ในระบบ');
  }
  const candidateHash = await hashPassword(password, found.salt);
  if (candidateHash !== found.passwordHash) {
    throw new Error('รหัสผ่านไม่ถูกต้อง');
  }
  localStorage.setItem(SESSION_KEY, found.id);
  return {
    id: found.id,
    name: found.name,
    email: found.email,
    createdAt: found.createdAt,
  };
}

export function logoutUser(): void {
  localStorage.removeItem(SESSION_KEY);
}

const LOCAL_PROFILE_KEY = 'mt_local_profile_v1';

export function getLocalProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed && parsed.id && parsed.name) {
        return {
          id: String(parsed.id),
          name: String(parsed.name),
          email: String(parsed.email || 'บันทึกข้อมูลบนอุปกรณ์นี้'),
          createdAt: String(parsed.createdAt || new Date().toISOString()),
        };
      }
    }
  } catch {
    // fallback to creating default local profile
  }

  // Migrate active logged-in user if one existed previously, otherwise create default
  const existingSession = getActiveSessionUser();
  const profile: UserProfile = existingSession || {
    id: 'local_default',
    name: 'บัญชีส่วนตัว',
    email: 'บันทึกข้อมูลบนอุปกรณ์นี้',
    createdAt: new Date().toISOString(),
  };
  localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  return profile;
}

export function updateLocalProfile(name: string): UserProfile {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('ชื่อผู้ใช้งานต้องไม่ว่างเปล่า');
  const current = getLocalProfile();
  const next: UserProfile = { ...current, name: trimmed };
  localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(next));
  return next;
}

export function updateUserProfile(userId: string, name: string): UserProfile {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('ชื่อผู้ใช้งานต้องไม่ว่างเปล่า');
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return updateLocalProfile(trimmed);
  users[idx] = { ...users[idx], name: trimmed };
  saveUsers(users);
  return {
    id: users[idx].id,
    name: users[idx].name,
    email: users[idx].email,
    createdAt: users[idx].createdAt,
  };
}

export function loadUserData(userId: string): UserFinancialData {
  try {
    const raw = localStorage.getItem(`${DATA_KEY_PREFIX}${userId}`);
    if (!raw) {
      const now = new Date().toISOString();
      const empty: UserFinancialData = {
        wallets: [
          {
            id: createId('wal'),
            name: 'กระเป๋าเงินสดหลัก',
            type: 'cash',
            initialBalance: 0,
            color: '#16a34a',
            createdAt: now,
            updatedAt: now,
          },
        ],
        transactions: [],
        budget: { monthlyTotalLimit: 0, categoryLimits: {} },
        goals: [],
        themePreference: 'light',
      };
      saveUserData(userId, empty);
      return empty;
    }
    const parsed = JSON.parse(raw) as Partial<UserFinancialData>;
    return {
      wallets: Array.isArray(parsed.wallets) ? parsed.wallets : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      budget: parsed.budget && typeof parsed.budget === 'object'
        ? {
            monthlyTotalLimit: Number(parsed.budget.monthlyTotalLimit) || 0,
            categoryLimits: parsed.budget.categoryLimits || {},
          }
        : { monthlyTotalLimit: 0, categoryLimits: {} },
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      themePreference: parsed.themePreference === 'dark' ? 'dark' : 'light',
    };
  } catch {
    throw new Error('ไม่สามารถโหลดข้อมูลทางการเงินได้');
  }
}

export function saveUserData(userId: string, data: UserFinancialData): void {
  try {
    localStorage.setItem(`${DATA_KEY_PREFIX}${userId}`, JSON.stringify(data));
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error('พื้นที่จัดเก็บในเบราว์เซอร์เต็ม กรุณาลบรูปภาพใบเสร็จเก่าหรือสำรองข้อมูล');
    }
    throw new Error('ไม่สามารถบันทึกข้อมูลลงระบบได้');
  }
}

export function computeWalletBalance(wallet: Wallet, transactions: Transaction[]): number {
  let balance = Number(wallet.initialBalance) || 0;
  for (const tx of transactions) {
    if (tx.type === 'income' && tx.walletId === wallet.id) {
      balance += tx.amount;
    } else if (tx.type === 'expense' && tx.walletId === wallet.id) {
      balance -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.walletId === wallet.id) {
        balance -= tx.amount;
      }
      if (tx.toWalletId === wallet.id) {
        balance += tx.amount;
      }
    }
  }
  return balance;
}

export function generateRecordId(prefix: string): string {
  return createId(prefix);
}

export function validateBackupPayload(raw: unknown): UserFinancialData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('ไฟล์สำรองข้อมูลไม่ถูกต้อง');
  }
  const obj = raw as Record<string, unknown>;
  const data = (obj.data && typeof obj.data === 'object' ? obj.data : obj) as Record<string, unknown>;

  if (!Array.isArray(data.wallets) || !Array.isArray(data.transactions)) {
    throw new Error('โครงสร้างไฟล์สำรองข้อมูลไม่ครบถ้วน (ต้องมี wallets และ transactions)');
  }

  const wallets: Wallet[] = data.wallets.map((w: Record<string, unknown>) => ({
    id: String(w.id || createId('wal')),
    name: String(w.name || 'กระเป๋าเงิน'),
    type: w.type === 'bank' || w.type === 'ewallet' ? w.type : 'cash',
    initialBalance: Number(w.initialBalance) || 0,
    color: String(w.color || '#16a34a'),
    createdAt: String(w.createdAt || new Date().toISOString()),
    updatedAt: String(w.updatedAt || new Date().toISOString()),
  }));

  const transactions: Transaction[] = data.transactions.map((t: Record<string, unknown>) => ({
    id: String(t.id || createId('tx')),
    type: t.type === 'income' || t.type === 'transfer' ? t.type : 'expense',
    amount: Math.max(0.01, Number(t.amount) || 0),
    category: String(t.category || 'อื่น ๆ'),
    date: String(t.date || new Date().toISOString().slice(0, 10)),
    time: String(t.time || '12:00'),
    note: String(t.note || ''),
    walletId: String(t.walletId || wallets[0]?.id || ''),
    toWalletId: t.toWalletId ? String(t.toWalletId) : undefined,
    paymentMethod: String(t.paymentMethod || 'เงินสด'),
    receiptImage: typeof t.receiptImage === 'string' ? t.receiptImage : undefined,
    createdAt: String(t.createdAt || new Date().toISOString()),
    updatedAt: String(t.updatedAt || new Date().toISOString()),
  }));

  const rawBudget = (data.budget && typeof data.budget === 'object' ? data.budget : {}) as Record<string, unknown>;
  const budget: BudgetConfig = {
    monthlyTotalLimit: Math.max(0, Number(rawBudget.monthlyTotalLimit) || 0),
    categoryLimits:
      rawBudget.categoryLimits && typeof rawBudget.categoryLimits === 'object'
        ? Object.fromEntries(
            Object.entries(rawBudget.categoryLimits as Record<string, unknown>).map(([k, v]) => [
              k,
              Math.max(0, Number(v) || 0),
            ])
          )
        : {},
  };

  const goals: SavingGoal[] = Array.isArray(data.goals)
    ? data.goals.map((g: Record<string, unknown>) => ({
        id: String(g.id || createId('goal')),
        name: String(g.name || 'เป้าหมายการออม'),
        presetType: String(g.presetType || 'other'),
        targetAmount: Math.max(1, Number(g.targetAmount) || 1),
        savedAmount: Math.max(0, Number(g.savedAmount) || 0),
        targetDate: String(g.targetDate || new Date().toISOString().slice(0, 10)),
        createdAt: String(g.createdAt || new Date().toISOString()),
        updatedAt: String(g.updatedAt || new Date().toISOString()),
      }))
    : [];

  return {
    wallets,
    transactions,
    budget,
    goals,
    themePreference: data.themePreference === 'dark' ? 'dark' : 'light',
  };
}
