import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Wallet as WalletIcon,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  PiggyBank,
  Search,
  X,
  Pencil,
  Trash2,
  Gift,
  Plus,
} from 'lucide-react';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import {
  allocateSavingGoal,
  createTransaction,
  isTauriRuntime,
  listFinanceCategories,
  listPersonalItems,
  listSavingGoals,
  listTransactions,
  listWallets,
  upsertFinanceCategory,
  upsertSavingGoal,
  upsertWallet,
} from '@/lib/tauri';
import { cn } from '@/lib/cn';
import { clampRatio, formatIdr } from '@/utils/format';
import { CategoryBreakdownBar, type CategorySlice } from './CategoryBreakdownBar';
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  CategoryIcon,
} from './CategoryIcon';
import type {
  FinanceCategory,
  PersonalItem,
  SavingGoal,
  Transaction,
  TransactionType,
  Wallet,
} from '@/types';

interface FinancePageProps {
  onDataChanged: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

interface QuickPreset {
  id: string;
  label: string;
  categoryId: string;
  amount: number;
  note: string;
}

const BUDGET_STORAGE_KEY = 'lifeos_monthly_budget_idr';
const DEFAULT_MONTHLY_BUDGET_IDR = 1_500_000;

const QUICK_PRESETS: QuickPreset[] = [
  { id: 'p-bensin', label: 'Fuel', categoryId: 'cat-transport', amount: 30_000, note: 'Fuel refill' },
  { id: 'p-makan', label: 'Lunch', categoryId: 'cat-food', amount: 25_000, note: 'Lunch' },
  { id: 'p-parkir', label: 'Parking', categoryId: 'cat-transport', amount: 5_000, note: 'Parking' },
  { id: 'p-kopi', label: 'Coffee', categoryId: 'cat-food', amount: 18_000, note: 'Coffee' },
];

const MOCK_CATEGORIES: FinanceCategory[] = [
  { id: 'cat-food', name: 'Food', type: 'expense', icon: 'utensils', color: '#e07a5f' },
  { id: 'cat-transport', name: 'Transport', type: 'expense', icon: 'car', color: '#2f5d50' },
  { id: 'cat-bills', name: 'Bills', type: 'expense', icon: 'receipt', color: '#eab308' },
  { id: 'cat-other', name: 'Other', type: 'expense', icon: 'tag', color: '#64748b' },
  { id: 'cat-salary', name: 'Salary', type: 'income', icon: 'briefcase', color: '#10b981' },
];

const MOCK_WALLETS: Wallet[] = [
  {
    id: 'w-cash',
    name: 'Tunai',
    type: 'cash',
    initialBalance: 650_000,
    currentBalance: 650_000,
    isArchived: false,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'w-bank',
    name: 'Bank Utama',
    type: 'bank',
    initialBalance: 4_200_000,
    currentBalance: 4_200_000,
    isArchived: false,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

const MOCK_GOALS: SavingGoal[] = [
  {
    id: 'g-1',
    name: 'Upgrade Laptop Kerja',
    targetAmount: 12_000_000,
    currentAmount: 4_500_000,
    walletId: 'w-bank',
    deadlineDate: '2027-06-01',
    status: 'active',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

const MOCK_TXS: Transaction[] = [
  {
    id: 'tx-1',
    walletId: 'w-cash',
    toWalletId: null,
    categoryId: 'cat-food',
    type: 'expense',
    amount: 32_000,
    note: 'Makan siang',
    transactedAt: '2026-12-25T12:10:00Z',
    createdAt: '2026-12-25T12:10:00Z',
  },
  {
    id: 'tx-2',
    walletId: 'w-cash',
    toWalletId: null,
    categoryId: 'cat-transport',
    type: 'expense',
    amount: 25_000,
    note: 'Bensin harian',
    transactedAt: '2026-12-25T08:15:00Z',
    createdAt: '2026-12-25T08:15:00Z',
  },
  {
    id: 'tx-3',
    walletId: 'w-bank',
    toWalletId: null,
    categoryId: 'cat-salary',
    type: 'income',
    amount: 6_500_000,
    note: 'Gaji bulanan',
    transactedAt: '2026-12-24T09:00:00Z',
    createdAt: '2026-12-24T09:00:00Z',
  },
  {
    id: 'tx-4',
    walletId: 'w-bank',
    toWalletId: null,
    categoryId: 'cat-other',
    type: 'expense',
    amount: 45_000,
    note: 'Kebutuhan meja',
    transactedAt: '2026-12-24T17:30:00Z',
    createdAt: '2026-12-24T17:30:00Z',
  },
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || m < 1 || m > 12) return yearMonth;
  return `${SHORT_MONTHS[m - 1]} ${y}`;
}

function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  const date = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatCompactIdr(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}Rp ${val}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  }
  return formatIdr(amount);
}

function formatDateGroupLabel(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return 'Today';
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const targetMs = Date.parse(`${dateStr}T00:00:00Z`);
  const diffDays = Math.round((todayMs - targetMs) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return 'Yesterday';
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return dateStr;
  return `${SHORT_MONTHS[m - 1] ?? m} ${d}, ${y}`;
}

function getDaysRemainingInMonth(yearMonth: string, todayStr: string): number {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (todayStr.startsWith(yearMonth)) {
    const currentDay = Number.parseInt(todayStr.slice(8, 10), 10) || 1;
    return Math.max(1, lastDay - currentDay + 1);
  }
  return Math.max(1, lastDay);
}

function readStoredBudget(): number {
  if (typeof window === 'undefined') return DEFAULT_MONTHLY_BUDGET_IDR;
  const raw = window.localStorage.getItem(BUDGET_STORAGE_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MONTHLY_BUDGET_IDR;
}

export function FinancePage({ onDataChanged, onToast }: FinancePageProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedMonth, setSelectedMonth] = useState<string>(todayStr.slice(0, 7));
  const [hideNumbers, setHideNumbers] = useState<boolean>(false);

  const [wallets, setWallets] = useState<Wallet[]>(MOCK_WALLETS);
  const [categories, setCategories] = useState<FinanceCategory[]>(MOCK_CATEGORIES);
  const [goals, setGoals] = useState<SavingGoal[]>(MOCK_GOALS);
  const [transactions, setTransactions] = useState<Transaction[]>(MOCK_TXS);
  const [wishlistItems, setWishlistItems] = useState<PersonalItem[]>([]);
  const [monthlyBudgetIdr, setMonthlyBudgetIdr] = useState<number>(readStoredBudget);

  // Filters & Search
  const [txFilter, setTxFilter] = useState<'all' | TransactionType>('all');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Sheets
  const [isTxSheetOpen, setIsTxSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [isWalletSheetOpen, setIsWalletSheetOpen] = useState(false);
  const [isGoalSheetOpen, setIsGoalSheetOpen] = useState(false);
  const [allocatingGoal, setAllocatingGoal] = useState<SavingGoal | null>(null);
  const [isBudgetSheetOpen, setIsBudgetSheetOpen] = useState(false);
  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);

  // Custom category form state
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');
  const [catIcon, setCatIcon] = useState('shopping');
  const [catColor, setCatColor] = useState(CATEGORY_COLOR_OPTIONS[0]);

  // Transaction form state
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txCategoryId, setTxCategoryId] = useState(MOCK_CATEGORIES[0]?.id ?? '');
  const [txWalletId, setTxWalletId] = useState(MOCK_WALLETS[0]?.id ?? '');
  const [txToWalletId, setTxToWalletId] = useState(MOCK_WALLETS[1]?.id ?? '');

  // Wallet / Goal / Allocation / Budget form state
  const [walletName, setWalletName] = useState('');
  const [walletInitial, setWalletInitial] = useState('');
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [allocateAmount, setAllocateAmount] = useState('');
  const [budgetDraft, setBudgetDraft] = useState(String(monthlyBudgetIdr));

  const maskIdr = (amount: number, compact = false) =>
    hideNumbers ? 'Rp ••••••' : compact ? formatCompactIdr(amount) : formatIdr(amount);

  const loadData = async (monthPrefix: string) => {
    if (!isTauriRuntime()) return;
    try {
      const [w, c, g, t, items] = await Promise.all([
        listWallets(),
        listFinanceCategories(),
        listSavingGoals(),
        listTransactions(monthPrefix),
        listPersonalItems('wishlist'),
      ]);
      setWallets(w);
      setCategories(c.length > 0 ? c : MOCK_CATEGORIES);
      setGoals(g);
      setTransactions(t);
      setWishlistItems(items);
      if (w.length > 0 && !txWalletId) {
        setTxWalletId(w[0].id);
      }
    } catch {
      onToast('Gagal memuat data keuangan lokal.', 'error');
    }
  };

  useEffect(() => {
    void loadData(selectedMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth]);

  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w.name])),
    [wallets],
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const linkedGoalIds = useMemo(
    () =>
      new Set(
        wishlistItems
          .filter((item) => item.status === 'pending' && item.savingGoalId)
          .map((item) => item.savingGoalId as string),
      ),
    [wishlistItems],
  );

  const totalBalance = useMemo(
    () =>
      wallets
        .filter((w) => !w.isArchived)
        .reduce((acc, w) => acc + w.currentBalance, 0),
    [wallets],
  );

  const totalSavingGoals = useMemo(
    () =>
      goals
        .filter((g) => g.status !== 'cancelled')
        .reduce((acc, g) => acc + g.currentAmount, 0),
    [goals],
  );

  const freeToSpend = totalBalance - totalSavingGoals;

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.transactedAt.startsWith(selectedMonth)),
    [transactions, selectedMonth],
  );

  const { monthlyIncome, monthlyExpense } = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of monthTransactions) {
      if (tx.type === 'income') income += tx.amount;
      if (tx.type === 'expense') expense += tx.amount;
    }
    return { monthlyIncome: income, monthlyExpense: expense };
  }, [monthTransactions]);

  const netCashflow = monthlyIncome - monthlyExpense;
  const budgetUsedPct = Math.round(clampRatio(monthlyExpense / Math.max(1, monthlyBudgetIdr)) * 100);
  const budgetRemaining = Math.max(0, monthlyBudgetIdr - monthlyExpense);
  const daysLeft = getDaysRemainingInMonth(selectedMonth, todayStr);
  const safeDailyLimit = Math.floor(budgetRemaining / daysLeft);

  const categorySlices = useMemo<CategorySlice[]>(() => {
    if (monthlyExpense <= 0) return [];
    const totals = new Map<string, number>();
    for (const tx of monthTransactions) {
      if (tx.type !== 'expense') continue;
      const key = tx.categoryId ?? 'cat-other';
      totals.set(key, (totals.get(key) ?? 0) + tx.amount);
    }
    const sorted = Array.from(totals.entries())
      .map(([id, amount]) => {
        const cat = categoryMap.get(id);
        return {
          id,
          name: cat?.name ?? 'Other',
          icon: cat?.icon ?? 'tag',
          amount,
          color: cat?.color ?? '#64748b',
          percent: Math.round((amount / monthlyExpense) * 100),
        };
      })
      .sort((a, b) => b.amount - a.amount);

    if (sorted.length <= 4) return sorted;
    const top3 = sorted.slice(0, 3);
    const otherAmount = sorted.slice(3).reduce((acc, s) => acc + s.amount, 0);
    return [
      ...top3,
      {
        id: 'other-grouped',
        name: 'Other',
        icon: 'tag',
        amount: otherAmount,
        color: '#94a3b8',
        percent: Math.round((otherAmount / monthlyExpense) * 100),
      },
    ];
  }, [monthTransactions, monthlyExpense, categoryMap]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthTransactions.filter((tx) => {
      if (txFilter !== 'all' && tx.type !== txFilter) return false;
      if (!q) return true;
      const noteMatch = (tx.note ?? '').toLowerCase().includes(q);
      const walletMatch = (walletMap.get(tx.walletId) ?? '').toLowerCase().includes(q);
      const catMatch = (tx.categoryId ? categoryMap.get(tx.categoryId)?.name ?? '' : '')
        .toLowerCase()
        .includes(q);
      return noteMatch || walletMatch || catMatch;
    });
  }, [monthTransactions, txFilter, searchQuery, walletMap, categoryMap]);

  const groupedTransactions = useMemo(() => {
    const groups = new Map<string, { items: Transaction[]; dailyExpense: number }>();
    for (const tx of filteredTransactions) {
      const dateKey = tx.transactedAt.slice(0, 10);
      const existing = groups.get(dateKey) ?? { items: [], dailyExpense: 0 };
      existing.items.push(tx);
      if (tx.type === 'expense') {
        existing.dailyExpense += tx.amount;
      }
      groups.set(dateKey, existing);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredTransactions]);

  const openQuickTx = (type: TransactionType, preset?: QuickPreset) => {
    setEditingTx(null);
    setTxType(type);
    setTxAmount(preset ? String(preset.amount) : '');
    setTxNote(preset ? preset.note : '');
    setTxCategoryId(
      preset?.categoryId ??
        categories.find((c) => c.type === (type === 'income' ? 'income' : 'expense'))?.id ??
        '',
    );
    setIsTxSheetOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxAmount(String(tx.amount));
    setTxNote(tx.note ?? '');
    setTxCategoryId(tx.categoryId ?? '');
    setTxWalletId(tx.walletId);
    setTxToWalletId(tx.toWalletId ?? '');
    setIsTxSheetOpen(true);
  };

  const handleSaveTransaction = async () => {
    const parsedAmount = Number.parseInt(txAmount.replace(/\D/g, ''), 10);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      onToast('Nominal harus lebih dari Rp 0.', 'error');
      return;
    }
    if (!txWalletId) {
      onToast('Pilih dompet terlebih dahulu.', 'error');
      return;
    }
    if (txType === 'transfer' && (!txToWalletId || txToWalletId === txWalletId)) {
      onToast('Dompet tujuan transfer harus berbeda.', 'error');
      return;
    }

    if (editingTx && !isTauriRuntime()) {
      setTransactions((prev) =>
        prev.map((row) =>
          row.id === editingTx.id
            ? {
                ...row,
                type: txType,
                amount: parsedAmount,
                note: txNote.trim() || null,
                walletId: txWalletId,
                toWalletId: txType === 'transfer' ? txToWalletId : null,
                categoryId: txType === 'transfer' ? null : txCategoryId || null,
              }
            : row,
        ),
      );
      setIsTxSheetOpen(false);
      setEditingTx(null);
      onToast('Transaksi diperbarui.', 'success');
      return;
    }

    if (isTauriRuntime()) {
      try {
        await createTransaction({
          walletId: txWalletId,
          toWalletId: txType === 'transfer' ? txToWalletId : null,
          categoryId: txType === 'transfer' ? null : txCategoryId || null,
          type: txType,
          amount: parsedAmount,
          note: txNote.trim() || null,
        });
        await loadData(selectedMonth);
        onDataChanged();
      } catch {
        onToast('Gagal menyimpan transaksi.', 'error');
        return;
      }
    } else {
      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        walletId: txWalletId,
        toWalletId: txType === 'transfer' ? txToWalletId : null,
        categoryId: txType === 'transfer' ? null : txCategoryId || null,
        type: txType,
        amount: parsedAmount,
        note: txNote.trim() || null,
        transactedAt: `${selectedMonth}-${todayStr.slice(8, 10)}T12:00:00Z`,
        createdAt: new Date().toISOString(),
      };
      setTransactions((prev) => [newTx, ...prev]);
      setWallets((prev) =>
        prev.map((w) => {
          if (txType === 'income' && w.id === txWalletId) {
            return { ...w, currentBalance: w.currentBalance + parsedAmount };
          }
          if (txType === 'expense' && w.id === txWalletId) {
            return { ...w, currentBalance: w.currentBalance - parsedAmount };
          }
          if (txType === 'transfer') {
            if (w.id === txWalletId) return { ...w, currentBalance: w.currentBalance - parsedAmount };
            if (w.id === txToWalletId) return { ...w, currentBalance: w.currentBalance + parsedAmount };
          }
          return w;
        }),
      );
      onDataChanged();
    }

    setTxAmount('');
    setTxNote('');
    setEditingTx(null);
    setIsTxSheetOpen(false);
    onToast('Transaksi berhasil dicatat.', 'success');
  };

  const handleDeleteMockTx = (txId: string) => {
    setTransactions((prev) => prev.filter((row) => row.id !== txId));
    setIsTxSheetOpen(false);
    setEditingTx(null);
    onToast('Transaksi dihapus dari pratinjau.', 'info');
  };

  const handleSaveWallet = async () => {
    if (!walletName.trim()) {
      onToast('Nama dompet wajib diisi.', 'error');
      return;
    }
    const initial = Number.parseInt(walletInitial.replace(/\D/g, ''), 10) || 0;

    if (isTauriRuntime()) {
      try {
        await upsertWallet({
          name: walletName.trim(),
          type: 'ewallet',
          initialBalance: initial,
          isArchived: false,
        });
        await loadData(selectedMonth);
        onDataChanged();
      } catch {
        onToast('Gagal menyimpan dompet baru.', 'error');
        return;
      }
    } else {
      setWallets((prev) => [
        ...prev,
        {
          id: `w-${Date.now()}`,
          name: walletName.trim(),
          type: 'ewallet',
          initialBalance: initial,
          currentBalance: initial,
          isArchived: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);
      onDataChanged();
    }
    setWalletName('');
    setWalletInitial('');
    setIsWalletSheetOpen(false);
    onToast('Dompet baru ditambahkan.', 'success');
  };

  const handleSaveGoal = async () => {
    const target = Number.parseInt(goalTarget.replace(/\D/g, ''), 10);
    const current = Number.parseInt(goalCurrent.replace(/\D/g, ''), 10) || 0;
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) {
      onToast('Nama dan target pos tabungan wajib valid.', 'error');
      return;
    }
    if (isTauriRuntime()) {
      try {
        await upsertSavingGoal({
          name: goalName.trim(),
          targetAmount: target,
          currentAmount: current,
          walletId: txWalletId || null,
        });
        await loadData(selectedMonth);
      } catch {
        onToast('Gagal menambahkan pos tabungan.', 'error');
        return;
      }
    } else {
      setGoals((prev) => [
        {
          id: `g-${Date.now()}`,
          name: goalName.trim(),
          targetAmount: target,
          currentAmount: current,
          walletId: txWalletId || null,
          deadlineDate: null,
          status: current >= target ? 'completed' : 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('');
    setIsGoalSheetOpen(false);
    onToast('Pos tabungan ditambahkan.', 'success');
  };

  const handleAllocateGoal = async () => {
    if (!allocatingGoal) return;
    const delta = Number.parseInt(allocateAmount.replace(/\D/g, ''), 10);
    if (!Number.isFinite(delta) || delta <= 0) {
      onToast('Nominal alokasi harus lebih dari Rp 0.', 'error');
      return;
    }
    if (isTauriRuntime()) {
      try {
        await allocateSavingGoal(allocatingGoal.id, delta);
        await loadData(selectedMonth);
      } catch {
        onToast('Gagal mengalokasikan dana.', 'error');
        return;
      }
    } else {
      setGoals((prev) =>
        prev.map((g) => {
          if (g.id !== allocatingGoal.id) return g;
          const next = g.currentAmount + delta;
          return { ...g, currentAmount: next, status: next >= g.targetAmount ? 'completed' : 'active' };
        }),
      );
    }
    setAllocateAmount('');
    setAllocatingGoal(null);
    onToast('Alokasi pos tabungan diperbarui.', 'success');
  };

  const handleSaveBudget = () => {
    const parsed = Number.parseInt(budgetDraft.replace(/\D/g, ''), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      onToast('Budget limit must be greater than Rp 0.', 'error');
      return;
    }
    setMonthlyBudgetIdr(parsed);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(BUDGET_STORAGE_KEY, String(parsed));
    }
    setIsBudgetSheetOpen(false);
    onToast('Monthly budget updated.', 'success');
  };

  const handleSaveCategory = async () => {
    if (!catName.trim()) {
      onToast('Category name is required.', 'error');
      return;
    }
    if (isTauriRuntime()) {
      try {
        const created = await upsertFinanceCategory({
          name: catName.trim(),
          type: catType,
          icon: catIcon,
          color: catColor,
        });
        await loadData(selectedMonth);
        setTxCategoryId(created.id);
      } catch {
        onToast('Failed to save category.', 'error');
        return;
      }
    } else {
      const id = `cat-${Date.now()}`;
      setCategories((prev) => [
        ...prev,
        {
          id,
          name: catName.trim(),
          type: catType,
          icon: catIcon,
          color: catColor,
        },
      ]);
      setTxCategoryId(id);
    }
    setCatName('');
    setIsCategorySheetOpen(false);
    onToast('Category added.', 'success');
  };

  return (
    <section className="space-y-4 px-4 pt-5 pb-24">
      {/* Header with Month Picker & Privacy Eye */}
      <div className="flex items-center justify-between gap-2 pr-10">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Finance</h1>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-0.5 shadow-xs">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => setSelectedMonth((m) => shiftYearMonth(m, -1))}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-stone-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[68px] text-center text-xs font-semibold text-[var(--text-primary)]">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => setSelectedMonth((m) => shiftYearMonth(m, 1))}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-stone-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            aria-label={hideNumbers ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            onClick={() => setHideNumbers((prev) => !prev)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-xs"
          >
            {hideNumbers ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* HERO CARD — Forest Green */}
      <div className="rounded-3xl bg-[var(--brand-primary)] p-5 text-white shadow-md">
        <p className="text-xs font-medium text-white/75">Total Active Balance</p>
        <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">
          {maskIdr(totalBalance)}
        </p>

        <p className="mt-1.5 text-xs text-white/85 tabular-nums">
          Safe to spend:{' '}
          <span className="font-semibold text-white">{maskIdr(freeToSpend)}</span>
          {' • '}
          Saved: {maskIdr(totalSavingGoals, true)}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl bg-white/10 p-3 text-xs">
          <div>
            <p className="text-white/75">Income</p>
            <p className="mt-0.5 font-semibold text-emerald-200 tabular-nums">
              +{maskIdr(monthlyIncome)}
            </p>
          </div>
          <div className="border-l border-white/15 pl-3">
            <p className="text-white/75">Expenses</p>
            <p className="mt-0.5 font-semibold text-orange-200 tabular-nums">
              -{maskIdr(monthlyExpense)}
            </p>
          </div>
          <div className="col-span-2 flex items-center justify-between border-t border-white/15 pt-2 text-[11px]">
            <span className="text-white/75">Net Cashflow</span>
            <span
              className={cn(
                'font-semibold tabular-nums',
                netCashflow >= 0 ? 'text-emerald-200' : 'text-red-200',
              )}
            >
              {netCashflow >= 0 ? '+' : ''}
              {maskIdr(netCashflow)}
            </span>
          </div>
        </div>

        {/* 3 Quick Action Buttons */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => openQuickTx('expense')}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-white/15 text-xs font-semibold text-white transition active:scale-[0.98]"
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-orange-200" />
            <span>Expense</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickTx('income')}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-white/15 text-xs font-semibold text-white transition active:scale-[0.98]"
          >
            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-200" />
            <span>Income</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickTx('transfer')}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-white/15 text-xs font-semibold text-white transition active:scale-[0.98]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-sky-200" />
            <span>Transfer</span>
          </button>
        </div>
      </div>

      {/* Budget Guard Bar */}
      <button
        type="button"
        onClick={() => {
          setBudgetDraft(String(monthlyBudgetIdr));
          setIsBudgetSheetOpen(true);
        }}
        className="w-full text-left"
      >
        <Card className="space-y-2 p-3.5 transition active:scale-[0.99]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              Monthly Budget ({budgetUsedPct}% used)
            </span>
            <span className="font-medium text-[var(--brand-primary)] tabular-nums">
              {maskIdr(monthlyBudgetIdr, true)}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                budgetUsedPct >= 90
                  ? 'bg-[var(--color-danger)]'
                  : budgetUsedPct >= 70
                    ? 'bg-[var(--color-warning)]'
                    : 'bg-[var(--brand-primary)]',
              )}
              style={{ width: `${budgetUsedPct}%` }}
            />
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            Safe daily limit: <span className="font-semibold text-[var(--text-primary)]">{maskIdr(safeDailyLimit)}/day</span> ({daysLeft} days left)
          </p>
        </Card>
      </button>

      {/* Wallets */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Wallets</h2>
          <button
            type="button"
            onClick={() => setIsWalletSheetOpen(true)}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
            Wallet
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {wallets.filter((w) => !w.isArchived).map((wallet) => (
            <Card key={wallet.id} className="p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <WalletIcon className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                <span className="truncate">{wallet.name}</span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-[var(--text-primary)] tabular-nums">
                {maskIdr(wallet.currentBalance)}
              </p>
            </Card>
          ))}
        </div>
      </div>

      {/* Sinking Funds (Pos Tabungan) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Saving Goals</h2>
          <button
            type="button"
            onClick={() => setIsGoalSheetOpen(true)}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
            Goal
          </button>
        </div>
        {goals.length === 0 ? (
          <Card className="p-4 text-center text-xs text-[var(--text-secondary)]">
            Belum ada pos tabungan. Tekan + Pos untuk membuat target baru.
          </Card>
        ) : (
          goals.map((goal) => {
            const pct = Math.round(clampRatio(goal.currentAmount / Math.max(1, goal.targetAmount)) * 100);
            const shortage = Math.max(0, goal.targetAmount - goal.currentAmount);
            const isLinked = linkedGoalIds.has(goal.id);
            return (
              <Card key={goal.id} className="space-y-2.5 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <PiggyBank className="h-4 w-4 shrink-0 text-[var(--color-success)]" />
                      <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {goal.name}
                      </span>
                      {isLinked ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                          <Gift className="h-2.5 w-2.5" />
                          Wishlist
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)] tabular-nums">
                      {shortage > 0 ? `${maskIdr(shortage)} remaining` : 'Goal reached'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAllocateAmount('');
                      setAllocatingGoal(goal);
                    }}
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-[11px] font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
                  >
                    <Plus className="h-3 w-3 text-[var(--brand-text)]" />
                    Allocate
                  </button>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
                  <span>
                    {maskIdr(goal.currentAmount)} / {maskIdr(goal.targetAmount)}
                  </span>
                  <span className="font-semibold text-[var(--brand-primary)]">{pct}%</span>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Categories Section (with custom 2D icons) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Categories</h2>
          <button
            type="button"
            onClick={() => {
              setCatName('');
              setCatType('expense');
              setCatIcon('shopping');
              setIsCategorySheetOpen(true);
            }}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
            Category
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
            >
              <CategoryIcon icon={cat.icon} color={cat.color} className="h-4 w-4" />
              <span>{cat.name}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Category Breakdown SVG Chart */}
      <CategoryBreakdownBar
        slices={categorySlices}
        totalExpense={monthlyExpense}
        hideNumbers={hideNumbers}
      />

      {/* Quick Presets */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {QUICK_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => openQuickTx('expense', preset)}
            className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-xs transition active:scale-[0.97]"
          >
            {preset.label} · {hideNumbers ? '•••' : formatCompactIdr(preset.amount)}
          </button>
        ))}
      </div>

      {/* Recent Transactions */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Transactions</h2>
          <button
            type="button"
            aria-label="Cari transaksi"
            onClick={() => {
              setShowSearch((prev) => !prev);
              if (showSearch) setSearchQuery('');
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
          >
            {showSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
        </div>

        {showSearch ? (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari catatan, kategori, atau dompet..."
            className="min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs outline-none"
          />
        ) : null}

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {([
            { id: 'all', label: 'All' },
            { id: 'expense', label: 'Expense' },
            { id: 'income', label: 'Income' },
            { id: 'transfer', label: 'Transfer' },
          ] as const).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setTxFilter(pill.id)}
              className={cn(
                'min-h-[34px] shrink-0 rounded-full px-3 text-xs font-medium transition',
                txFilter === pill.id
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {groupedTransactions.length === 0 ? (
          <Card className="p-4 text-center text-xs text-[var(--text-secondary)]">
            Tidak ada transaksi yang cocok pada bulan ini.
          </Card>
        ) : (
          groupedTransactions.map(([dateKey, group]) => (
            <div key={dateKey} className="space-y-1.5">
              <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[var(--text-secondary)]">
                <span>{formatDateGroupLabel(dateKey, todayStr)}</span>
                {group.dailyExpense > 0 ? (
                  <span className="tabular-nums">-{maskIdr(group.dailyExpense)}</span>
                ) : null}
              </div>
              {group.items.map((tx) => {
                const Icon =
                  tx.type === 'income'
                    ? ArrowDownLeft
                    : tx.type === 'expense'
                      ? ArrowUpRight
                      : ArrowLeftRight;
                const toneClass =
                  tx.type === 'income'
                    ? 'text-[var(--color-success)]'
                    : tx.type === 'expense'
                      ? 'text-[var(--color-danger)]'
                      : 'text-[var(--color-info)]';
                const walletNameText = walletMap.get(tx.walletId) ?? 'Dompet';
                const metaText =
                  tx.type === 'transfer'
                    ? `${walletNameText} → ${walletMap.get(tx.toWalletId ?? '') ?? 'Tujuan'}`
                    : `${tx.categoryId ? categoryMap.get(tx.categoryId)?.name ?? 'Umum' : 'Umum'} • ${walletNameText}`;
                const matchedCategory = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => openEditTx(tx)}
                    className="w-full text-left"
                  >
                    <Card className="flex items-center justify-between p-3.5 transition active:scale-[0.99]">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {tx.type === 'transfer' ? (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface-muted)]">
                            <Icon className={cn('h-4 w-4', toneClass)} />
                          </div>
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface-muted)]">
                            <CategoryIcon
                              icon={matchedCategory?.icon ?? 'tag'}
                              color={matchedCategory?.color ?? '#64748b'}
                              className="h-4.5 w-4.5"
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {tx.note || (tx.type === 'income' ? 'Income' : tx.type === 'expense' ? 'Expense' : 'Transfer')}
                          </p>
                          <p className="truncate text-[11px] text-[var(--text-secondary)]">
                            {metaText}
                          </p>
                        </div>
                      </div>
                      <span className={cn('shrink-0 pl-2 text-sm font-semibold tabular-nums', toneClass)}>
                        {tx.type === 'expense' ? '-' : tx.type === 'income' ? '+' : ''}
                        {maskIdr(tx.amount)}
                      </span>
                    </Card>
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>

      {/* Quick Transaction / Edit Sheet */}
      <BottomSheet
        open={isTxSheetOpen}
        title={editingTx ? 'Detail / Ubah Transaksi' : 'Catat Transaksi Cepat'}
        subtitle="Nominal disimpan sebagai bilangan bulat Rupiah"
        onClose={() => {
          setIsTxSheetOpen(false);
          setEditingTx(null);
        }}
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-surface-muted)] p-1">
            {([
              { id: 'expense', label: 'Keluar' },
              { id: 'income', label: 'Masuk' },
              { id: 'transfer', label: 'Transfer' },
            ] as const).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setTxType(option.id)}
                className={cn(
                  'min-h-[38px] rounded-lg text-xs font-semibold transition',
                  txType === option.id
                    ? 'bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Nominal</span>
            <div className="mt-1 flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
              <span className="text-sm font-semibold text-[var(--text-secondary)]">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="50000"
                className="min-h-[44px] w-full bg-transparent pl-2 text-sm font-semibold text-[var(--text-primary)] tabular-nums outline-none"
              />
            </div>
          </label>

          {txType !== 'transfer' ? (
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Kategori</span>
              <select
                value={txCategoryId}
                onChange={(e) => setTxCategoryId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
              >
                {categories
                  .filter((c) => c.type === txType)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
          ) : null}

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {txType === 'transfer' ? 'Dari Dompet' : 'Dompet'}
            </span>
            <select
              value={txWalletId}
              onChange={(e) => setTxWalletId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatIdr(w.currentBalance)})
                </option>
              ))}
            </select>
          </label>

          {txType === 'transfer' ? (
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Ke Dompet</span>
              <select
                value={txToWalletId}
                onChange={(e) => setTxToWalletId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Catatan (opsional)</span>
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="Contoh: Makan siang / Gaji bulanan"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
            />
          </label>

          <div className="flex gap-2">
            <Button fullWidth onClick={() => void handleSaveTransaction()}>
              {editingTx ? <Pencil className="h-4 w-4" /> : null}
              <span>{editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}</span>
            </Button>
            {editingTx && !isTauriRuntime() ? (
              <Button
                variant="danger"
                aria-label="Hapus transaksi"
                onClick={() => handleDeleteMockTx(editingTx.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        </div>
      </BottomSheet>

      {/* Add Wallet Sheet */}
      <BottomSheet
        open={isWalletSheetOpen}
        title="Tambah Dompet"
        onClose={() => setIsWalletSheetOpen(false)}
      >
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Nama Dompet</span>
            <input
              type="text"
              value={walletName}
              onChange={(e) => setWalletName(e.target.value)}
              placeholder="Contoh: E-Wallet / Tabungan"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Saldo Awal (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={walletInitial}
              onChange={(e) => setWalletInitial(e.target.value)}
              placeholder="0"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm tabular-nums outline-none"
            />
          </label>
          <Button fullWidth onClick={() => void handleSaveWallet()}>
            Simpan Dompet
          </Button>
        </div>
      </BottomSheet>

      {/* Add Saving Goal Sheet */}
      <BottomSheet
        open={isGoalSheetOpen}
        title="Tambah Pos Tabungan"
        onClose={() => setIsGoalSheetOpen(false)}
      >
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Nama Pos</span>
            <input
              type="text"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="Contoh: Dana Darurat / Upgrade Laptop"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Target (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="10000000"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm tabular-nums outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Terkumpul Saat Ini (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={goalCurrent}
              onChange={(e) => setGoalCurrent(e.target.value)}
              placeholder="0"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm tabular-nums outline-none"
            />
          </label>
          <Button fullWidth onClick={() => void handleSaveGoal()}>
            Simpan Pos Tabungan
          </Button>
        </div>
      </BottomSheet>

      {/* Allocate Saving Goal Sheet */}
      <BottomSheet
        open={allocatingGoal !== null}
        title={`Alokasi — ${allocatingGoal?.name ?? ''}`}
        subtitle={
          allocatingGoal
            ? `Terkumpul ${formatIdr(allocatingGoal.currentAmount)} dari ${formatIdr(allocatingGoal.targetAmount)}`
            : undefined
        }
        onClose={() => setAllocatingGoal(null)}
      >
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Nominal Tambahan (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={allocateAmount}
              onChange={(e) => setAllocateAmount(e.target.value)}
              placeholder="250000"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm tabular-nums outline-none"
            />
          </label>
          <Button fullWidth onClick={() => void handleAllocateGoal()}>
            Tambahkan Alokasi
          </Button>
        </div>
      </BottomSheet>

      {/* Monthly Budget Guard Sheet */}
      <BottomSheet
        open={isBudgetSheetOpen}
        title="Set Monthly Budget Limit"
        subtitle="Stored locally without changing database schema"
        onClose={() => setIsBudgetSheetOpen(false)}
      >
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Spending Limit / Month (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={budgetDraft}
              onChange={(e) => setBudgetDraft(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
            />
          </label>
          <Button fullWidth onClick={handleSaveBudget}>
            Save Budget
          </Button>
        </div>
      </BottomSheet>

      {/* Add Custom Category Sheet */}
      <BottomSheet
        open={isCategorySheetOpen}
        title="Add Custom Category"
        subtitle="Choose a name, type, 2D icon, and color"
        onClose={() => setIsCategorySheetOpen(false)}
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--bg-surface-muted)] p-1">
            {([
              { id: 'expense', label: 'Expense' },
              { id: 'income', label: 'Income' },
            ] as const).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setCatType(option.id)}
                className={cn(
                  'min-h-[36px] rounded-lg text-xs font-semibold transition',
                  catType === option.id
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'text-[var(--text-primary)]',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Category name (e.g. Groceries)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm outline-none"
          />

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">2D Icon</span>
            <div className="grid grid-cols-5 gap-1.5">
              {CATEGORY_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCatIcon(opt.id)}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-xl border py-2 text-[10px] font-medium transition',
                    catIcon === opt.id
                      ? 'border-[var(--brand-text)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]',
                  )}
                >
                  <CategoryIcon icon={opt.id} color={catColor} className="h-5 w-5" />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Accent Color</span>
            <div className="flex items-center gap-2">
              {CATEGORY_COLOR_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Color ${hex}`}
                  onClick={() => setCatColor(hex)}
                  className={cn(
                    'h-7 w-7 rounded-full transition',
                    catColor === hex ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]' : '',
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <Button fullWidth onClick={() => void handleSaveCategory()}>
            Save Category
          </Button>
        </div>
      </BottomSheet>
    </section>
  );
}
