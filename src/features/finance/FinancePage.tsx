import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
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
import { ScrollReveal } from '@/components/shared/ScrollReveal';
import {
  SETTING_KEYS,
  persistSetting,
  readSettingSync,
} from '@/lib/settingsStore';
import {
  allocateSavingGoal,
  createTransaction,
  deleteFinanceCategory,
  deleteSavingGoal,
  deleteTransaction,
  deleteWallet,
  isTauriRuntime,
  listFinanceCategories,
  listPersonalItems,
  listSavingGoals,
  listTransactions,
  listWallets,
  updateTransaction,
  upsertFinanceCategory,
  upsertSavingGoal,
  upsertWallet,
} from '@/lib/tauri';
import { cn } from '@/lib/cn';
import { buildCsv, exportCsvFile } from '@/utils/csv';
import { clampRatio, formatIdr } from '@/utils/format';
import { CategoryBreakdownBar, type CategorySlice } from './CategoryBreakdownBar';
import { CashflowChart } from './CashflowChart';
import {
  ExpenseHeroIcon,
  IncomeHeroIcon,
  TransferHeroIcon,
} from '@/components/ui/NavIcons';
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
  WalletType,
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

type BudgetDistribution = 'daily' | 'weekly' | 'monthly';

const BUDGET_STORAGE_KEY = 'lifeos_monthly_budget_idr';
const BUDGET_DAILY_KEY = 'lifeos_daily_budget_idr';
const BUDGET_WEEKLY_KEY = 'lifeos_weekly_budget_idr';
const BUDGET_DIST_STORAGE_KEY = 'lifeos_budget_distribution';
const DEFAULT_MONTHLY_BUDGET_IDR = 0;

const QUICK_PRESETS: QuickPreset[] = [];

const MOCK_CATEGORIES: FinanceCategory[] = [];

const MOCK_WALLETS: Wallet[] = [];

const MOCK_GOALS: SavingGoal[] = [];

const MOCK_TXS: Transaction[] = [];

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
  const raw =
    readSettingSync(SETTING_KEYS.monthlyBudgetIdr) ??
    window.localStorage.getItem(BUDGET_STORAGE_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MONTHLY_BUDGET_IDR;
}

function readStoredBudgetDist(): BudgetDistribution {
  if (typeof window === 'undefined') return 'monthly';
  const raw =
    readSettingSync(SETTING_KEYS.budgetDistribution) ??
    window.localStorage.getItem(BUDGET_DIST_STORAGE_KEY);
  return raw === 'daily' || raw === 'weekly' || raw === 'monthly' ? raw : 'monthly';
}

const STARTER_CATEGORIES: Array<Omit<FinanceCategory, 'id'>> = [
  { name: 'Food', type: 'expense', icon: 'utensils', color: '#e07a5f' },
  { name: 'Transport', type: 'expense', icon: 'car', color: '#2f5d50' },
  { name: 'Bills', type: 'expense', icon: 'receipt', color: '#eab308' },
  { name: 'Shopping', type: 'expense', icon: 'shopping', color: '#8b5cf6' },
  { name: 'Salary', type: 'income', icon: 'briefcase', color: '#10b981' },
];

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
  const [dailyBudgetIdr, setDailyBudgetIdr] = useState<number>(() => {
    if (typeof window === 'undefined') return Math.round(DEFAULT_MONTHLY_BUDGET_IDR / 30);
    const raw =
      readSettingSync(SETTING_KEYS.dailyBudgetIdr) ??
      window.localStorage.getItem(BUDGET_DAILY_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    return Number.isFinite(parsed) && parsed > 0
      ? parsed
      : Math.round(readStoredBudget() / 30);
  });
  const [weeklyBudgetIdr, setWeeklyBudgetIdr] = useState<number>(() => {
    if (typeof window === 'undefined') return Math.round(DEFAULT_MONTHLY_BUDGET_IDR / 4);
    const raw =
      readSettingSync(SETTING_KEYS.weeklyBudgetIdr) ??
      window.localStorage.getItem(BUDGET_WEEKLY_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    return Number.isFinite(parsed) && parsed > 0
      ? parsed
      : Math.round(readStoredBudget() / 4);
  });
  const [budgetDistribution, setBudgetDistribution] =
    useState<BudgetDistribution>(readStoredBudgetDist);
  const [budgetDistDraft, setBudgetDistDraft] = useState<BudgetDistribution>(budgetDistribution);
  const [dailyDraft, setDailyDraft] = useState<string>(String(dailyBudgetIdr));
  const [weeklyDraft, setWeeklyDraft] = useState<string>(String(weeklyBudgetIdr));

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
  const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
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
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [deletingWallet, setDeletingWallet] = useState<Wallet | null>(null);
  const [editingGoal, setEditingGoal] = useState<SavingGoal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<SavingGoal | null>(null);
  const [walletName, setWalletName] = useState('');
  const [walletType, setWalletType] = useState<WalletType>('ewallet');
  const [walletInitial, setWalletInitial] = useState('');
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [allocateAmount, setAllocateAmount] = useState('');
  const [budgetDraft, setBudgetDraft] = useState(String(monthlyBudgetIdr));

  const maskIdr = (amount: number, compact = false) =>
    hideNumbers ? 'Rp ••••••' : compact ? formatCompactIdr(amount) : formatIdr(amount);

  const loadData = async () => {
    if (!isTauriRuntime()) return;
    try {
      const [w, c, g, t, items] = await Promise.all([
        listWallets(),
        listFinanceCategories(),
        listSavingGoals(),
        listTransactions(),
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
      onToast('Failed to load local finance data.', 'error');
    }
  };

  useEffect(() => {
    void loadData();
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
    const activeWallets = wallets.filter((w) => !w.isArchived);
    const nextWalletId =
      activeWallets.find((w) => w.id === txWalletId)?.id ?? activeWallets[0]?.id ?? '';
    const nextToWalletId =
      activeWallets.find((w) => w.id !== nextWalletId && w.id === txToWalletId)?.id ??
      activeWallets.find((w) => w.id !== nextWalletId)?.id ??
      '';
    setTxWalletId(nextWalletId);
    setTxToWalletId(nextToWalletId);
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
      onToast('Amount must be greater than Rp 0.', 'error');
      return;
    }
    if (!txWalletId) {
      onToast('Please select a wallet first.', 'error');
      return;
    }
    if (txType === 'transfer' && (!txToWalletId || txToWalletId === txWalletId)) {
      onToast('Destination wallet must be different.', 'error');
      return;
    }

    if (editingTx) {
      if (isTauriRuntime()) {
        try {
          await updateTransaction({
            id: editingTx.id,
            walletId: txWalletId,
            toWalletId: txType === 'transfer' ? txToWalletId : null,
            categoryId: txType === 'transfer' ? null : txCategoryId || null,
            type: txType,
            amount: parsedAmount,
            note: txNote.trim() || null,
          });
          await loadData();
          onDataChanged();
        } catch {
          onToast('Failed to update transaction.', 'error');
          return;
        }
      } else {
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
        onDataChanged();
      }
      setIsTxSheetOpen(false);
      setEditingTx(null);
      onToast('Transaction updated.', 'success');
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
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to save transaction.', 'error');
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
    onToast('Transaction recorded.', 'success');
  };

  const handleDeleteTx = async (txId: string) => {
    if (isTauriRuntime()) {
      try {
        await deleteTransaction(txId);
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to delete transaction.', 'error');
        return;
      }
    } else {
      setTransactions((prev) => prev.filter((row) => row.id !== txId));
      onDataChanged();
    }
    setIsTxSheetOpen(false);
    setEditingTx(null);
    onToast('Transaction deleted.', 'info');
  };

  const openAddWalletSheet = () => {
    setEditingWallet(null);
    setWalletName('');
    setWalletType('ewallet');
    setWalletInitial('');
    setIsWalletSheetOpen(true);
  };

  const openEditWalletSheet = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setWalletName(wallet.name);
    setWalletType(wallet.type);
    setWalletInitial(String(wallet.initialBalance));
    setIsWalletSheetOpen(true);
  };

  const handleSaveWallet = async () => {
    if (!walletName.trim()) {
      onToast('Wallet name is required.', 'error');
      return;
    }
    const initial = Number.parseInt(walletInitial.replace(/\D/g, ''), 10) || 0;

    if (isTauriRuntime()) {
      try {
        await upsertWallet({
          id: editingWallet?.id,
          name: walletName.trim(),
          type: walletType,
          initialBalance: initial,
          isArchived: editingWallet?.isArchived ?? false,
        });
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to save wallet.', 'error');
        return;
      }
    } else if (editingWallet) {
      setWallets((prev) =>
        prev.map((w) => {
          if (w.id !== editingWallet.id) return w;
          const delta = initial - w.initialBalance;
          return {
            ...w,
            name: walletName.trim(),
            type: walletType,
            initialBalance: initial,
            currentBalance: w.currentBalance + delta,
            updatedAt: new Date().toISOString(),
          };
        }),
      );
      onDataChanged();
    } else {
      const id = `w-${Date.now()}`;
      setWallets((prev) => [
        ...prev,
        {
          id,
          name: walletName.trim(),
          type: walletType,
          initialBalance: initial,
          currentBalance: initial,
          isArchived: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);
      if (!txWalletId) {
        setTxWalletId(id);
      }
      onDataChanged();
    }
    setEditingWallet(null);
    setWalletName('');
    setWalletInitial('');
    setIsWalletSheetOpen(false);
    onToast(editingWallet ? 'Wallet updated.' : 'Wallet added.', 'success');
  };

  const handleConfirmDeleteWallet = async () => {
    if (!deletingWallet) return;
    if (isTauriRuntime()) {
      try {
        await deleteWallet(deletingWallet.id);
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to delete wallet.', 'error');
        return;
      }
    } else {
      setWallets((prev) => prev.filter((w) => w.id !== deletingWallet.id));
      setTransactions((prev) =>
        prev.filter((t) => t.walletId !== deletingWallet.id && t.toWalletId !== deletingWallet.id),
      );
      onDataChanged();
    }
    onToast(`Wallet "${deletingWallet.name}" deleted.`, 'info');
    setDeletingWallet(null);
  };

  const openAddGoalSheet = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('');
    setIsGoalSheetOpen(true);
  };

  const openEditGoalSheet = (goal: SavingGoal) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalTarget(String(goal.targetAmount));
    setGoalCurrent(String(goal.currentAmount));
    setIsGoalSheetOpen(true);
  };

  const handleSaveGoal = async () => {
    const target = Number.parseInt(goalTarget.replace(/\D/g, ''), 10);
    const current = Number.parseInt(goalCurrent.replace(/\D/g, ''), 10) || 0;
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) {
      onToast('Goal name and target amount must be valid.', 'error');
      return;
    }
    if (isTauriRuntime()) {
      try {
        await upsertSavingGoal({
          id: editingGoal?.id,
          name: goalName.trim(),
          targetAmount: target,
          currentAmount: current,
          walletId: editingGoal?.walletId ?? (txWalletId || null),
          status: current >= target ? 'completed' : 'active',
        });
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to save saving goal.', 'error');
        return;
      }
    } else if (editingGoal) {
      setGoals((prev) =>
        prev.map((g) =>
          g.id === editingGoal.id
            ? {
                ...g,
                name: goalName.trim(),
                targetAmount: target,
                currentAmount: current,
                status: current >= target ? 'completed' : 'active',
                updatedAt: new Date().toISOString(),
              }
            : g,
        ),
      );
      onDataChanged();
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
      onDataChanged();
    }
    setEditingGoal(null);
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('');
    setIsGoalSheetOpen(false);
    onToast(editingGoal ? 'Saving goal updated.' : 'Saving goal added.', 'success');
  };

  const handleConfirmDeleteGoal = async () => {
    if (!deletingGoal) return;
    if (isTauriRuntime()) {
      try {
        await deleteSavingGoal(deletingGoal.id);
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to delete saving goal.', 'error');
        return;
      }
    } else {
      setGoals((prev) => prev.filter((g) => g.id !== deletingGoal.id));
      onDataChanged();
    }
    onToast(`Saving goal "${deletingGoal.name}" deleted.`, 'info');
    setDeletingGoal(null);
  };

  const handleAllocateGoal = async () => {
    if (!allocatingGoal) return;
    const delta = Number.parseInt(allocateAmount.replace(/\D/g, ''), 10);
    if (!Number.isFinite(delta) || delta <= 0) {
      onToast('Allocation amount must be greater than Rp 0.', 'error');
      return;
    }
    if (isTauriRuntime()) {
      try {
        await allocateSavingGoal(allocatingGoal.id, delta);
        await loadData();
      } catch {
        onToast('Failed to allocate funds.', 'error');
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
    onToast('Saving goal allocation updated.', 'success');
  };

  const handleSaveBudget = () => {
    const parsedDaily = Number.parseInt(dailyDraft.replace(/\D/g, ''), 10);
    const parsedWeekly = Number.parseInt(weeklyDraft.replace(/\D/g, ''), 10);
    const parsedMonthly = Number.parseInt(budgetDraft.replace(/\D/g, ''), 10);
    if (!Number.isFinite(parsedMonthly) || parsedMonthly <= 0) {
      onToast('Monthly budget must be greater than Rp 0.', 'error');
      return;
    }
    const finalDaily =
      Number.isFinite(parsedDaily) && parsedDaily > 0
        ? parsedDaily
        : Math.round(parsedMonthly / 30);
    const finalWeekly =
      Number.isFinite(parsedWeekly) && parsedWeekly > 0
        ? parsedWeekly
        : Math.round(parsedMonthly / 4);

    setDailyBudgetIdr(finalDaily);
    setWeeklyBudgetIdr(finalWeekly);
    setMonthlyBudgetIdr(parsedMonthly);
    setBudgetDistribution(budgetDistDraft);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(BUDGET_DAILY_KEY, String(finalDaily));
      window.localStorage.setItem(BUDGET_WEEKLY_KEY, String(finalWeekly));
      window.localStorage.setItem(BUDGET_STORAGE_KEY, String(parsedMonthly));
      window.localStorage.setItem(BUDGET_DIST_STORAGE_KEY, budgetDistDraft);
    }
    void persistSetting(SETTING_KEYS.dailyBudgetIdr, String(finalDaily));
    void persistSetting(SETTING_KEYS.weeklyBudgetIdr, String(finalWeekly));
    void persistSetting(SETTING_KEYS.monthlyBudgetIdr, String(parsedMonthly));
    void persistSetting(SETTING_KEYS.budgetDistribution, budgetDistDraft);
    setIsBudgetSheetOpen(false);
    onToast('Budget limits saved.', 'success');
  };

  const openAddCategorySheet = () => {
    setEditingCategory(null);
    setCatName('');
    setCatType('expense');
    setCatIcon('shopping');
    setCatColor(CATEGORY_COLOR_OPTIONS[0]);
    setIsCategorySheetOpen(true);
  };

  const openEditCategorySheet = (cat: FinanceCategory) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatType(cat.type);
    setCatIcon(cat.icon);
    setCatColor(cat.color);
    setIsCategorySheetOpen(true);
  };

  const handleSaveCategory = async () => {
    if (!catName.trim()) {
      onToast('Category name is required.', 'error');
      return;
    }
    const wasEditing = editingCategory !== null;
    if (isTauriRuntime()) {
      try {
        const saved = await upsertFinanceCategory({
          id: editingCategory?.id,
          name: catName.trim(),
          type: catType,
          icon: catIcon,
          color: catColor,
        });
        await loadData();
        setTxCategoryId(saved.id);
      } catch {
        onToast('Failed to save category.', 'error');
        return;
      }
    } else if (editingCategory) {
      setCategories((prev) =>
        prev.map((c) =>
          c.id === editingCategory.id
            ? { ...c, name: catName.trim(), type: catType, icon: catIcon, color: catColor }
            : c,
        ),
      );
      setTxCategoryId(editingCategory.id);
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
    setEditingCategory(null);
    setCatName('');
    setIsCategorySheetOpen(false);
    onToast(wasEditing ? 'Category updated.' : 'Category added.', 'success');
  };

  const handleDeleteCategory = async (cat: FinanceCategory) => {
    if (isTauriRuntime()) {
      try {
        await deleteFinanceCategory(cat.id);
        await loadData();
      } catch {
        onToast('Failed to delete category.', 'error');
        return;
      }
    } else {
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      setTransactions((prev) =>
        prev.map((tx) => (tx.categoryId === cat.id ? { ...tx, categoryId: null } : tx)),
      );
    }
    setEditingCategory(null);
    setIsCategorySheetOpen(false);
    onToast('Category deleted.', 'info');
  };

  const handleSeedStarterCategories = async () => {
    if (isTauriRuntime()) {
      try {
        for (const item of STARTER_CATEGORIES) {
          await upsertFinanceCategory(item);
        }
        await loadData();
      } catch {
        onToast('Failed to add starter categories.', 'error');
        return;
      }
    } else {
      const now = Date.now();
      const seeded: FinanceCategory[] = STARTER_CATEGORIES.map((item, idx) => ({
        ...item,
        id: `cat-starter-${now}-${idx}`,
      }));
      setCategories((prev) => [...prev, ...seeded]);
      if (seeded[0]) setTxCategoryId(seeded[0].id);
    }
    onToast('Starter categories added.', 'success');
  };

  const handleExportTransactionsCsv = async () => {
    const source = monthTransactions.length > 0 ? monthTransactions : transactions;
    if (source.length === 0) {
      onToast('No transactions available to export.', 'info');
      return;
    }
    const headers = ['Date', 'Type', 'Amount (IDR)', 'Category', 'Wallet', 'To Wallet', 'Note'];
    const rows = source.map((tx) => [
      tx.transactedAt.slice(0, 10),
      tx.type,
      tx.amount,
      tx.categoryId ? categoryMap.get(tx.categoryId)?.name ?? '' : '',
      walletMap.get(tx.walletId) ?? '',
      tx.toWalletId ? walletMap.get(tx.toWalletId) ?? '' : '',
      tx.note ?? '',
    ]);
    try {
      const csv = buildCsv(headers, rows);
      const { locationLabel } = await exportCsvFile(`lifeos-finance-${selectedMonth}.csv`, csv);
      onToast(`Exported CSV: ${locationLabel}`, 'success');
    } catch {
      onToast('Failed to export finance CSV.', 'error');
    }
  };

  return (
    <section className="space-y-4 px-4 pt-5 pb-24">
      {/* Clean Header */}
      <div className="flex items-center justify-between pr-10">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Finance</h1>
      </div>

      {/* HERO CARD — Forest Green (Month Picker & Eye Toggle neatly inside) */}
      <div className="rounded-3xl bg-[var(--brand-primary)] p-5 text-white shadow-md">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-white/80">Total Active Balance</p>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center rounded-full bg-white/15 px-1 py-0.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setSelectedMonth((m) => shiftYearMonth(m, -1))}
                className="flex h-6 w-6 items-center justify-center rounded-full text-white/90 hover:bg-white/15"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[62px] text-center text-[11px] font-semibold text-white">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setSelectedMonth((m) => shiftYearMonth(m, 1))}
                className="flex h-6 w-6 items-center justify-center rounded-full text-white/90 hover:bg-white/15"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              aria-label={hideNumbers ? 'Show amounts' : 'Hide amounts'}
              onClick={() => setHideNumbers((prev) => !prev)}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              {hideNumbers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
        <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">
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

        {/* 3 Quick Action Buttons with custom 2D duotone icons */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => openQuickTx('expense')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/15 text-xs font-semibold text-white transition active:scale-[0.98]"
          >
            <ExpenseHeroIcon className="h-4.5 w-4.5 shrink-0" />
            <span>Expense</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickTx('income')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/15 text-xs font-semibold text-white transition active:scale-[0.98]"
          >
            <IncomeHeroIcon className="h-4.5 w-4.5 shrink-0" />
            <span>Income</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickTx('transfer')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/15 text-xs font-semibold text-white transition active:scale-[0.98]"
          >
            <TransferHeroIcon className="h-4.5 w-4.5 shrink-0" />
            <span>Transfer</span>
          </button>
        </div>
      </div>

      {/* Budget Guard Bar (with explicit Edit button & distribution hint) */}
      <Card className="space-y-2 p-3.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--text-primary)]">
            Budget ({budgetUsedPct}% used • {budgetDistribution})
          </span>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[var(--brand-text)] tabular-nums">
              {maskIdr(monthlyBudgetIdr, true)}
            </span>
            <button
              type="button"
              onClick={() => {
                setBudgetDistDraft(budgetDistribution);
                setDailyDraft(String(dailyBudgetIdr));
                setWeeklyDraft(String(weeklyBudgetIdr));
                setBudgetDraft(String(monthlyBudgetIdr));
                setIsBudgetSheetOpen(true);
              }}
              className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)]"
            >
              <Pencil className="h-3 w-3 text-[var(--brand-text)]" />
              Edit
            </button>
          </div>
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
          Safe daily limit: <span className="font-semibold text-[var(--text-primary)]">{maskIdr(safeDailyLimit)}/day</span>
          {' • '}
          {maskIdr(Math.floor(safeDailyLimit * 7))}/wk ({daysLeft}d left)
        </p>
      </Card>

      {/* Wallets (with Edit & Delete) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Wallets</h2>
          <button
            type="button"
            onClick={openAddWalletSheet}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
            Wallet
          </button>
        </div>
        {wallets.filter((w) => !w.isArchived).length === 0 ? (
          <Card className="flex flex-col items-center gap-2 p-4 text-center">
            <p className="text-xs text-[var(--text-secondary)]">
              No wallets yet. Add a cash, bank, or e-wallet account to start tracking.
            </p>
            <Button variant="secondary" onClick={openAddWalletSheet} className="min-h-[34px] text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add First Wallet
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {wallets.filter((w) => !w.isArchived).map((wallet) => (
            <Card key={wallet.id} className="space-y-2 p-3.5">
              <div className="flex items-start justify-between gap-1">
                <div className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <WalletIcon className="h-3.5 w-3.5 shrink-0 text-[var(--brand-text)]" />
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {wallet.name}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${wallet.name}`}
                    onClick={() => openEditWalletSheet(wallet)}
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${wallet.name}`}
                    onClick={() => setDeletingWallet(wallet)}
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-red-500/15 text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <p className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
                {maskIdr(wallet.currentBalance)}
              </p>
            </Card>
          ))}
          </div>
        )}
      </div>

      {/* Sinking Funds (Pos Tabungan) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Saving Goals</h2>
          <button
            type="button"
            onClick={openAddGoalSheet}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
            Goal
          </button>
        </div>
        {goals.length === 0 ? (
          <Card className="p-4 text-center text-xs text-[var(--text-secondary)]">
            No saving goals yet. Tap + Goal to create a new target.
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
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAllocateAmount('');
                        setAllocatingGoal(goal);
                      }}
                      className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
                    >
                      <Plus className="h-3 w-3 text-[var(--brand-text)]" />
                      Allocate
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${goal.name}`}
                      onClick={() => openEditGoalSheet(goal)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${goal.name}`}
                      onClick={() => setDeletingGoal(goal)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/15 text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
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

      {/* Categories Section (with custom 2D icons, edit/delete, and optional starter pack) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Categories</h2>
          <button
            type="button"
            onClick={openAddCategorySheet}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
            Category
          </button>
        </div>
        {categories.length === 0 ? (
          <Card className="flex flex-col items-center gap-2.5 p-4 text-center">
            <p className="text-xs text-[var(--text-secondary)]">
              No categories yet. Create your own or load starter categories.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="secondary" onClick={openAddCategorySheet} className="min-h-[34px] text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Custom
              </Button>
              <Button onClick={() => void handleSeedStarterCategories()} className="min-h-[34px] text-xs">
                Add Starter Categories
              </Button>
            </div>
          </Card>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => openEditCategorySheet(cat)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition active:scale-[0.97]"
              >
                <CategoryIcon icon={cat.icon} color={cat.color} className="h-4 w-4" />
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Category Breakdown Recharts Donut */}
      <ScrollReveal>
        <CategoryBreakdownBar
          slices={categorySlices}
          totalExpense={monthlyExpense}
          hideNumbers={hideNumbers}
        />
      </ScrollReveal>

      {/* Weekly / Monthly / Yearly Cashflow Recharts Bar Chart */}
      <ScrollReveal delayMs={60}>
        <CashflowChart
          transactions={transactions}
          selectedMonth={selectedMonth}
          hideNumbers={hideNumbers}
        />
      </ScrollReveal>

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

      {/* Recent Transactions + Monthly Recap + CSV Export */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Transactions</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Export transactions CSV"
              onClick={() => void handleExportTransactionsCsv()}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--brand-text)]" />
              CSV
            </button>
            <button
              type="button"
              aria-label="Search transactions"
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) setSearchQuery('');
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            >
              {showSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Monthly Recap Strip */}
        <Card className="grid grid-cols-3 gap-2 p-3 text-center text-[11px]">
          <div>
            <p className="text-[var(--text-secondary)]">Income</p>
            <p className="mt-0.5 font-semibold text-emerald-500 tabular-nums">
              +{maskIdr(monthlyIncome, true)}
            </p>
          </div>
          <div className="border-x border-[var(--border-subtle)]">
            <p className="text-[var(--text-secondary)]">Expense</p>
            <p className="mt-0.5 font-semibold text-[var(--brand-accent)] tabular-nums">
              -{maskIdr(monthlyExpense, true)}
            </p>
          </div>
          <div>
            <p className="text-[var(--text-secondary)]">{monthTransactions.length} entries</p>
            <p
              className={cn(
                'mt-0.5 font-semibold tabular-nums',
                netCashflow >= 0 ? 'text-emerald-500' : 'text-red-400',
              )}
            >
              {netCashflow >= 0 ? '+' : ''}
              {maskIdr(netCashflow, true)}
            </p>
          </div>
        </Card>

        {showSearch ? (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, categories, or wallets..."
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
            No matching transactions for this month.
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
                const walletNameText = walletMap.get(tx.walletId) ?? 'Wallet';
                const metaText =
                  tx.type === 'transfer'
                    ? `${walletNameText} → ${walletMap.get(tx.toWalletId ?? '') ?? 'Destination'}`
                    : `${tx.categoryId ? categoryMap.get(tx.categoryId)?.name ?? 'General' : 'General'} • ${walletNameText}`;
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
        title={editingTx ? 'Transaction Details / Edit' : 'Quick Transaction'}
        subtitle="Amounts are stored as whole integer Rupiah"
        onClose={() => {
          setIsTxSheetOpen(false);
          setEditingTx(null);
        }}
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-surface-muted)] p-1">
            {([
              { id: 'expense', label: 'Expense' },
              { id: 'income', label: 'Income' },
              { id: 'transfer', label: 'Transfer' },
            ] as const).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  setTxType(option.id);
                  if (option.id !== 'transfer') {
                    const matchedCat = categories.find((c) => c.type === option.id);
                    setTxCategoryId(matchedCat?.id ?? '');
                  }
                }}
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
            <span className="text-xs font-medium text-[var(--text-secondary)]">Amount</span>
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
            <div className="block">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Category</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(null);
                    setCatName('');
                    setCatType(txType === 'income' ? 'income' : 'expense');
                    setCatIcon(txType === 'income' ? 'briefcase' : 'shopping');
                    setIsCategorySheetOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
                >
                  <Plus className="h-3 w-3 text-[var(--brand-text)]" />
                  <span>Category</span>
                </button>
              </div>
              <select
                value={txCategoryId}
                onChange={(e) => setTxCategoryId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
              >
                {categories.filter((c) => c.type === txType).length === 0 ? (
                  <option value="">No {txType} category yet — tap + Category</option>
                ) : null}
                {categories
                  .filter((c) => c.type === txType)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          ) : null}

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {txType === 'transfer' ? 'From Wallet' : 'Wallet'}
            </span>
            <select
              value={txWalletId}
              onChange={(e) => setTxWalletId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
            >
              {wallets.length === 0 ? (
                <option value="">No wallet yet — create one first</option>
              ) : null}
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatIdr(w.currentBalance)})
                </option>
              ))}
            </select>
          </label>

          {txType === 'transfer' ? (
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-secondary)]">To Wallet</span>
              <select
                value={txToWalletId}
                onChange={(e) => setTxToWalletId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
              >
                {wallets.length === 0 ? (
                <option value="">No wallet yet — create one first</option>
              ) : null}
              {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Note (optional)</span>
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="e.g. Lunch / Monthly salary"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none"
            />
          </label>

          <div className="flex gap-2">
            <Button fullWidth onClick={() => void handleSaveTransaction()}>
              {editingTx ? <Pencil className="h-4 w-4" /> : null}
              <span>{editingTx ? 'Save Changes' : 'Save Transaction'}</span>
            </Button>
            {editingTx ? (
              <Button
                variant="danger"
                aria-label="Delete transaction"
                onClick={() => void handleDeleteTx(editingTx.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        </div>
      </BottomSheet>

      {/* Add / Edit Wallet Sheet */}
      <BottomSheet
        open={isWalletSheetOpen}
        title={editingWallet ? 'Edit Wallet' : 'Add Wallet'}
        onClose={() => {
          setIsWalletSheetOpen(false);
          setEditingWallet(null);
        }}
      >
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Wallet Name</span>
            <input
              type="text"
              value={walletName}
              onChange={(e) => setWalletName(e.target.value)}
              placeholder="e.g. Cash / Bank / E-Wallet"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Type</span>
            <select
              value={walletType}
              onChange={(e) => setWalletType(e.target.value as WalletType)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm outline-none"
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="ewallet">E-Wallet</option>
              <option value="investment">Investment</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Initial Balance (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={walletInitial}
              onChange={(e) => setWalletInitial(e.target.value)}
              placeholder="0"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
            />
          </label>
          <Button fullWidth onClick={() => void handleSaveWallet()}>
            {editingWallet ? 'Save Changes' : 'Save Wallet'}
          </Button>
        </div>
      </BottomSheet>

      {/* Confirm Delete Wallet Sheet */}
      <BottomSheet
        open={deletingWallet !== null}
        title="Delete Wallet?"
        subtitle={deletingWallet?.name}
        onClose={() => setDeletingWallet(null)}
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Deleting this wallet will also remove its linked transactions. This action cannot be undone.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" fullWidth onClick={() => setDeletingWallet(null)}>
              Cancel
            </Button>
            <Button variant="danger" fullWidth onClick={() => void handleConfirmDeleteWallet()}>
              <Trash2 className="h-4 w-4" />
              <span>Yes, Delete</span>
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Add / Edit Saving Goal Sheet */}
      <BottomSheet
        open={isGoalSheetOpen}
        title={editingGoal ? 'Edit Saving Goal' : 'Add Saving Goal'}
        onClose={() => {
          setIsGoalSheetOpen(false);
          setEditingGoal(null);
        }}
      >
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Goal Name</span>
            <input
              type="text"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="e.g. Emergency Fund / Laptop Upgrade"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Target Amount (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="10000000"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Current Saved (Rp)</span>
            <input
              type="text"
              inputMode="numeric"
              value={goalCurrent}
              onChange={(e) => setGoalCurrent(e.target.value)}
              placeholder="0"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
            />
          </label>
          <Button fullWidth onClick={() => void handleSaveGoal()}>
            {editingGoal ? 'Save Changes' : 'Save Saving Goal'}
          </Button>
        </div>
      </BottomSheet>

      {/* Confirm Delete Saving Goal Sheet */}
      <BottomSheet
        open={deletingGoal !== null}
        title="Delete Saving Goal?"
        subtitle={deletingGoal?.name}
        onClose={() => setDeletingGoal(null)}
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Linked wishlist items will be unlinked safely, and your wallet balances will remain unchanged.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" fullWidth onClick={() => setDeletingGoal(null)}>
              Cancel
            </Button>
            <Button variant="danger" fullWidth onClick={() => void handleConfirmDeleteGoal()}>
              <Trash2 className="h-4 w-4" />
              <span>Yes, Delete</span>
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Allocate Saving Goal Sheet */}
      <BottomSheet
        open={allocatingGoal !== null}
        title={`Allocate — ${allocatingGoal?.name ?? ''}`}
        subtitle={
          allocatingGoal
            ? `Terkumpul ${formatIdr(allocatingGoal.currentAmount)} dari ${formatIdr(allocatingGoal.targetAmount)}`
            : undefined
        }
        onClose={() => setAllocatingGoal(null)}
      >
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Additional Amount (Rp)</span>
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
            Add Allocation
          </Button>
        </div>
      </BottomSheet>

      {/* Monthly Budget Guard Sheet with separate Daily / Weekly / Monthly input fields */}
      <BottomSheet
        open={isBudgetSheetOpen}
        title="Set Spending Budget"
        subtitle="Fill in your daily, weekly, and monthly limits"
        onClose={() => setIsBudgetSheetOpen(false)}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-surface-muted)] p-1">
            {([
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
            ] as const).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setBudgetDistDraft(option.id)}
                className={cn(
                  'min-h-[34px] rounded-lg text-xs font-semibold transition',
                  budgetDistDraft === option.id
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'text-[var(--text-primary)]',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Daily Budget (Rp / day)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={dailyDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setDailyDraft(raw);
                const val = Number.parseInt(raw.replace(/\D/g, ''), 10);
                if (Number.isFinite(val) && val > 0) {
                  setWeeklyDraft(String(val * 7));
                  setBudgetDraft(String(val * 30));
                }
              }}
              placeholder="50000"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Weekly Budget (Rp / week)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={weeklyDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setWeeklyDraft(raw);
                const val = Number.parseInt(raw.replace(/\D/g, ''), 10);
                if (Number.isFinite(val) && val > 0) {
                  setDailyDraft(String(Math.round(val / 7)));
                  setBudgetDraft(String(val * 4));
                }
              }}
              placeholder="350000"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Monthly Budget (Rp / month)
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={budgetDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setBudgetDraft(raw);
                const val = Number.parseInt(raw.replace(/\D/g, ''), 10);
                if (Number.isFinite(val) && val > 0) {
                  setDailyDraft(String(Math.round(val / 30)));
                  setWeeklyDraft(String(Math.round(val / 4)));
                }
              }}
              placeholder="1500000"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-transparent px-3 text-sm tabular-nums outline-none"
            />
          </label>

          <Button fullWidth onClick={handleSaveBudget}>
            Save Budget
          </Button>
        </div>
      </BottomSheet>

      {/* Add / Edit Custom Category Sheet */}
      <BottomSheet
        open={isCategorySheetOpen}
        title={editingCategory ? 'Edit Category' : 'Add Custom Category'}
        subtitle="Choose a name, type, 2D icon, and color"
        onClose={() => {
          setIsCategorySheetOpen(false);
          setEditingCategory(null);
        }}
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

          <div className="flex gap-2">
            {editingCategory ? (
              <Button
                variant="secondary"
                onClick={() => void handleDeleteCategory(editingCategory)}
                className="border-red-500/30 bg-red-500/15 px-3.5 text-red-400"
                aria-label="Delete category"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : null}
            <Button fullWidth onClick={() => void handleSaveCategory()}>
              {editingCategory ? 'Save Changes' : 'Save Category'}
            </Button>
          </div>
        </div>
      </BottomSheet>
    </section>
  );
}
