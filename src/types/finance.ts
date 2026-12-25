export type WalletType = 'cash' | 'bank' | 'ewallet' | 'investment';
export type TransactionType = 'income' | 'expense' | 'transfer';
export type SavingGoalStatus = 'active' | 'completed' | 'cancelled';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  currentBalance: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceCategory {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
}

export interface UpsertFinanceCategoryInput {
  id?: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
}

export interface UpsertWalletInput {
  id?: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  isArchived: boolean;
}

export interface Transaction {
  id: string;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  type: TransactionType;
  amount: number;
  note: string | null;
  transactedAt: string;
  createdAt: string;
}

export interface CreateTransactionInput {
  walletId: string;
  toWalletId?: string | null;
  categoryId?: string | null;
  type: TransactionType;
  amount: number;
  note?: string | null;
  transactedAt?: string | null;
}

export interface UpdateTransactionInput {
  id: string;
  walletId: string;
  toWalletId?: string | null;
  categoryId?: string | null;
  type: TransactionType;
  amount: number;
  note?: string | null;
}

export interface SavingGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  walletId: string | null;
  deadlineDate: string | null;
  status: SavingGoalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertSavingGoalInput {
  id?: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  walletId?: string | null;
  deadlineDate?: string | null;
  status?: SavingGoalStatus;
}
