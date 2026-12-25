export type ItemFlowType = 'wishlist' | 'declutter';
export type ItemActionType = 'buy' | 'discard' | 'donate' | 'sell';
export type ItemStatus = 'pending' | 'completed' | 'cancelled';
export type ItemPriority = 'low' | 'medium' | 'high';

export interface ItemLink {
  id: string;
  itemId: string;
  storeName: string;
  url: string;
  priceIdr: number | null;
  isPrimary: boolean;
}

export interface ItemLinkInput {
  storeName: string;
  url: string;
  priceIdr?: number | null;
  isPrimary: boolean;
}

export interface PersonalItem {
  id: string;
  name: string;
  category: string;
  flowType: ItemFlowType;
  actionType: ItemActionType;
  status: ItemStatus;
  priority: ItemPriority;
  estimatedPrice: number | null;
  finalPrice: number | null;
  targetNote: string | null;
  photoPath: string | null;
  savingGoalId: string | null;
  transactionId: string | null;
  coolingOffUntil: string | null;
  links: ItemLink[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface UpsertPersonalItemInput {
  id?: string;
  name: string;
  category?: string;
  flowType: ItemFlowType;
  actionType: ItemActionType;
  status?: ItemStatus;
  priority?: ItemPriority;
  estimatedPrice?: number | null;
  targetNote?: string | null;
  photoPath?: string | null;
  savingGoalId?: string | null;
  coolingOffUntil?: string | null;
  links: ItemLinkInput[];
}

export interface CompleteItemWithFinanceInput {
  itemId: string;
  walletId?: string | null;
  finalPriceIdr?: number | null;
  note?: string | null;
}

export interface BackupInfo {
  fileName: string;
  path: string;
  sizeBytes: number;
}
