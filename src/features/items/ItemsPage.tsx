import { useEffect, useMemo, useState } from 'react';
import { convertFileSrc } from '@tauri-apps/api/core';
import {
  ExternalLink,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  Gift,
  PackageOpen,
  Image as ImageIcon,
  Pencil,
  Trash2,
  Ban,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import {
  completeItemWithFinance,
  deletePersonalItem,
  isTauriRuntime,
  listPersonalItems,
  listSavingGoals,
  listWallets,
  openStoreUrl,
  saveItemPhoto,
  upsertPersonalItem,
} from '@/lib/tauri';
import { cn } from '@/lib/cn';
import { clampRatio, formatIdr } from '@/utils/format';
import { getRemainingCoolingOffDays } from '@/utils/coolingOff';
import { compressImageToWebp } from '@/utils/image';
import { isValidStoreUrl } from '@/utils/url';
import type {
  ItemActionType,
  ItemFlowType,
  ItemPriority,
  PersonalItem,
  SavingGoal,
  Wallet,
} from '@/types';

interface ItemsPageProps {
  onDataChanged: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

type WishlistFilter = 'all' | 'high' | 'ready' | 'archive';
type DeclutterFilter = 'all' | 'donate' | 'sell' | 'discard' | 'completed';

const PRIORITY_LABELS: Record<ItemPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const PRIORITY_CLASSES: Record<ItemPriority, string> = {
  high: 'bg-red-500/20 text-red-400',
  medium: 'bg-amber-500/20 text-amber-400',
  low: 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]',
};

const CATEGORY_LABELS: Record<string, string> = {
  desk: 'Desk',
  electronics: 'Electronics',
  home: 'Home',
  fashion: 'Apparel',
  general: 'General',
};

const ACTION_LABELS: Record<ItemActionType, string> = {
  buy: 'Buy',
  donate: 'Donate',
  sell: 'Sell',
  discard: 'Discard',
};

const MOCK_GOALS: SavingGoal[] = [];

const MOCK_ITEMS: PersonalItem[] = [];

function getBestPrice(item: PersonalItem): number | null {
  const linkPrices = item.links
    .map((l) => l.priceIdr)
    .filter((p): p is number => typeof p === 'number' && p > 0);
  if (linkPrices.length > 0) {
    return Math.min(...linkPrices);
  }
  return item.estimatedPrice;
}

export function ItemsPage({ onDataChanged, onToast }: ItemsPageProps) {
  const [activeFlow, setActiveFlow] = useState<ItemFlowType>('wishlist');
  const [wishlistFilter, setWishlistFilter] = useState<WishlistFilter>('all');
  const [declutterFilter, setDeclutterFilter] = useState<DeclutterFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchiveFold, setShowArchiveFold] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [items, setItems] = useState<PersonalItem[]>(MOCK_ITEMS);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [goals, setGoals] = useState<SavingGoal[]>(MOCK_GOALS);

  // Sheets
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PersonalItem | null>(null);
  const [linkTargetItem, setLinkTargetItem] = useState<PersonalItem | null>(null);

  // Item form fields
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('electronics');
  const [formPriority, setFormPriority] = useState<ItemPriority>('medium');
  const [formAction, setFormAction] = useState<ItemActionType>('buy');
  const [formPrice, setFormPrice] = useState('');
  const [formGoalId, setFormGoalId] = useState('');
  const [formCoolingOff, setFormCoolingOff] = useState('');
  const [formStoreName, setFormStoreName] = useState('');
  const [formStoreUrl, setFormStoreUrl] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formPhotoPath, setFormPhotoPath] = useState<string | null>(null);
  const [formPhotoPreview, setFormPhotoPreview] = useState<string | null>(null);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);

  // Quick add store link fields
  const [addLinkStore, setAddLinkStore] = useState('');
  const [addLinkUrl, setAddLinkUrl] = useState('');
  const [addLinkPrice, setAddLinkPrice] = useState('');

  const loadData = async () => {
    if (!isTauriRuntime()) return;
    try {
      const [loadedItems, loadedWallets, loadedGoals] = await Promise.all([
        listPersonalItems(),
        listWallets(),
        listSavingGoals(),
      ]);
      setItems(loadedItems);
      setWallets(loadedWallets);
      setGoals(loadedGoals);
    } catch {
      onToast('Failed to load local items list.', 'error');
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

  const totalBalanceIdr = useMemo(() => {
    if (!isTauriRuntime()) {
      return 0;
    }
    return wallets
      .filter((w) => !w.isArchived)
      .reduce((acc, w) => acc + w.currentBalance, 0);
  }, [wallets]);

  const freeToSpendIdr = useMemo(() => {
    if (!isTauriRuntime()) {
      return 0;
    }
    const totalGoals = goals
      .filter((g) => g.status !== 'cancelled')
      .reduce((acc, g) => acc + g.currentAmount, 0);
    return totalBalanceIdr - totalGoals;
  }, [totalBalanceIdr, goals]);

  const wishlistPending = useMemo(
    () => items.filter((i) => i.flowType === 'wishlist' && i.status === 'pending'),
    [items],
  );
  const declutterPending = useMemo(
    () => items.filter((i) => i.flowType === 'declutter' && i.status === 'pending'),
    [items],
  );

  const wishlistSummary = useMemo(() => {
    const totalEstimate = wishlistPending.reduce((acc, i) => acc + (getBestPrice(i) ?? 0), 0);
    const readyCount = wishlistPending.filter(
      (i) => getRemainingCoolingOffDays(i.coolingOffUntil) === 0,
    ).length;
    const savedCancelled = items
      .filter((i) => i.flowType === 'wishlist' && i.status === 'cancelled')
      .reduce((acc, i) => acc + (i.estimatedPrice ?? 0), 0);
    const shortageVsFreeBalance = Math.max(0, totalEstimate - freeToSpendIdr);
    const isShortForWishlist = totalEstimate > 0 && freeToSpendIdr < totalEstimate;
    return {
      totalEstimate,
      readyCount,
      savedCancelled,
      shortageVsFreeBalance,
      isShortForWishlist,
    };
  }, [items, wishlistPending, freeToSpendIdr]);

  const declutterSummary = useMemo(() => {
    const sellCount = declutterPending.filter((i) => i.actionType === 'sell').length;
    const donateCount = declutterPending.filter((i) => i.actionType === 'donate').length;
    const discardCount = declutterPending.filter((i) => i.actionType === 'discard').length;
    const potentialIncome = declutterPending
      .filter((i) => i.actionType === 'sell')
      .reduce((acc, i) => acc + (i.estimatedPrice ?? 0), 0);
    return { sellCount, donateCount, discardCount, potentialIncome };
  }, [declutterPending]);

  const { activeList, archivedList } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = (item: PersonalItem) => {
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.targetNote ?? '').toLowerCase().includes(q) ||
        (CATEGORY_LABELS[item.category] ?? item.category).toLowerCase().includes(q)
      );
    };

    const flowItems = items.filter((i) => i.flowType === activeFlow && matchesSearch(i));
    const archived = flowItems.filter((i) => i.status !== 'pending');

    const filteredActive = flowItems.filter((item) => {
      if (activeFlow === 'wishlist') {
        if (wishlistFilter === 'archive') return item.status !== 'pending';
        if (item.status !== 'pending') return false;
        if (wishlistFilter === 'high') return item.priority === 'high';
        if (wishlistFilter === 'ready') return getRemainingCoolingOffDays(item.coolingOffUntil) === 0;
        return true;
      }

      if (declutterFilter === 'completed') return item.status !== 'pending';
      if (item.status !== 'pending') return false;
      if (declutterFilter !== 'all') return item.actionType === declutterFilter;
      return true;
    });

    return { activeList: filteredActive, archivedList: archived };
  }, [items, activeFlow, wishlistFilter, declutterFilter, searchQuery]);

  const openAddSheet = () => {
    setEditingItem(null);
    setFormName('');
    setFormCategory(activeFlow === 'wishlist' ? 'electronics' : 'home');
    setFormPriority(activeFlow === 'wishlist' ? 'medium' : 'low');
    setFormAction(activeFlow === 'wishlist' ? 'buy' : 'donate');
    setFormPrice('');
    setFormGoalId('');
    setFormCoolingOff('');
    setFormStoreName('');
    setFormStoreUrl('');
    setFormNote('');
    setFormPhotoPath(null);
    setFormPhotoPreview(null);
    setIsFormOpen(true);
  };

  const openEditSheet = (item: PersonalItem) => {
    setOpenMenuId(null);
    setEditingItem(item);
    setFormName(item.name);
    setFormCategory(item.category);
    setFormPriority(item.priority);
    setFormAction(item.actionType);
    setFormPrice(item.estimatedPrice !== null ? String(item.estimatedPrice) : '');
    setFormGoalId(item.savingGoalId ?? '');
    setFormCoolingOff(item.coolingOffUntil ?? '');
    setFormStoreName('');
    setFormStoreUrl('');
    setFormNote(item.targetNote ?? '');
    setFormPhotoPath(item.photoPath);
    setFormPhotoPreview(
      item.photoPath
        ? isTauriRuntime() && !item.photoPath.startsWith('data:')
          ? convertFileSrc(item.photoPath)
          : item.photoPath
        : null,
    );
    setIsFormOpen(true);
  };

  const handlePhotoSelected = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please choose a valid image file (JPG, PNG, or WebP).', 'error');
      return;
    }
    setIsCompressingPhoto(true);
    try {
      const { bytes, previewDataUrl } = await compressImageToWebp(file);
      if (isTauriRuntime()) {
        const relativePath = await saveItemPhoto(Array.from(bytes));
        setFormPhotoPath(relativePath);
        setFormPhotoPreview(previewDataUrl);
      } else {
        setFormPhotoPath(previewDataUrl);
        setFormPhotoPreview(previewDataUrl);
      }
      onToast('Photo compressed to local WebP.', 'success');
    } catch {
      onToast('Failed to process item photo.', 'error');
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleOpenLink = async (url: string) => {
    try {
      await openStoreUrl(url);
    } catch {
      onToast('Store URL must start with http:// or https://', 'error');
    }
  };

  const handleSaveItem = async () => {
    if (!formName.trim()) {
      onToast('Item name is required.', 'error');
      return;
    }
    if (formStoreUrl.trim() && !isValidStoreUrl(formStoreUrl)) {
      onToast('Store URL must start with http:// or https://', 'error');
      return;
    }

    const price = Number.parseInt(formPrice.replace(/\D/g, ''), 10) || null;
    const existingLinks = editingItem ? editingItem.links : [];
    const mergedLinks = [
      ...existingLinks.map((l) => ({
        storeName: l.storeName,
        url: l.url,
        priceIdr: l.priceIdr,
        isPrimary: l.isPrimary,
      })),
      ...(formStoreUrl.trim()
        ? [
            {
              storeName: formStoreName.trim() || 'Online Store',
              url: formStoreUrl.trim(),
              priceIdr: price,
              isPrimary: existingLinks.length === 0,
            },
          ]
        : []),
    ];

    if (isTauriRuntime()) {
      try {
        await upsertPersonalItem({
          id: editingItem?.id,
          name: formName.trim(),
          category: formCategory,
          flowType: editingItem?.flowType ?? activeFlow,
          actionType: (editingItem?.flowType ?? activeFlow) === 'wishlist' ? 'buy' : formAction,
          status: editingItem?.status ?? 'pending',
          priority: formPriority,
          estimatedPrice: price,
          targetNote: formNote.trim() || null,
          photoPath: formPhotoPath,
          savingGoalId: formGoalId || null,
          coolingOffUntil: formCoolingOff || null,
          links: mergedLinks,
        });
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to save item.', 'error');
        return;
      }
    } else {
      const id = editingItem?.id ?? `item-${Date.now()}`;
      const nextItem: PersonalItem = {
        id,
        name: formName.trim(),
        category: formCategory,
        flowType: editingItem?.flowType ?? activeFlow,
        actionType: (editingItem?.flowType ?? activeFlow) === 'wishlist' ? 'buy' : formAction,
        status: editingItem?.status ?? 'pending',
        priority: formPriority,
        estimatedPrice: price,
        finalPrice: editingItem?.finalPrice ?? null,
        targetNote: formNote.trim() || null,
        photoPath: formPhotoPath,
        savingGoalId: formGoalId || null,
        transactionId: editingItem?.transactionId ?? null,
        coolingOffUntil: formCoolingOff || null,
        links: mergedLinks.map((l, idx) => ({
          id: `lnk-${Date.now()}-${idx}`,
          itemId: id,
          storeName: l.storeName,
          url: l.url,
          priceIdr: l.priceIdr ?? null,
          isPrimary: l.isPrimary,
        })),
        createdAt: editingItem?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        completedAt: editingItem?.completedAt ?? null,
      };
      setItems((prev) =>
        editingItem ? prev.map((r) => (r.id === id ? nextItem : r)) : [nextItem, ...prev],
      );
      onDataChanged();
    }

    setIsFormOpen(false);
    setEditingItem(null);
    onToast(editingItem ? 'Item updated.' : 'Item added.', 'success');
  };

  const handleAddLinkToItem = async () => {
    if (!linkTargetItem) return;
    if (!isValidStoreUrl(addLinkUrl)) {
      onToast('Store URL must start with http:// or https://', 'error');
      return;
    }
    const price = Number.parseInt(addLinkPrice.replace(/\D/g, ''), 10) || null;
    const nextLinks = [
      ...linkTargetItem.links.map((l) => ({
        storeName: l.storeName,
        url: l.url,
        priceIdr: l.priceIdr,
        isPrimary: l.isPrimary,
      })),
      {
        storeName: addLinkStore.trim() || 'Other Store',
        url: addLinkUrl.trim(),
        priceIdr: price,
        isPrimary: linkTargetItem.links.length === 0,
      },
    ];

    if (isTauriRuntime()) {
      try {
        await upsertPersonalItem({
          id: linkTargetItem.id,
          name: linkTargetItem.name,
          category: linkTargetItem.category,
          flowType: linkTargetItem.flowType,
          actionType: linkTargetItem.actionType,
          status: linkTargetItem.status,
          priority: linkTargetItem.priority,
          estimatedPrice: linkTargetItem.estimatedPrice,
          targetNote: linkTargetItem.targetNote,
          photoPath: linkTargetItem.photoPath,
          savingGoalId: linkTargetItem.savingGoalId,
          coolingOffUntil: linkTargetItem.coolingOffUntil,
          links: nextLinks,
        });
        await loadData();
      } catch {
        onToast('Failed to add store link.', 'error');
        return;
      }
    } else {
      setItems((prev) =>
        prev.map((row) =>
          row.id === linkTargetItem.id
            ? {
                ...row,
                links: nextLinks.map((l, idx) => ({
                  id: `lnk-${Date.now()}-${idx}`,
                  itemId: row.id,
                  storeName: l.storeName,
                  url: l.url,
                  priceIdr: l.priceIdr ?? null,
                  isPrimary: l.isPrimary,
                })),
              }
            : row,
        ),
      );
    }

    setAddLinkStore('');
    setAddLinkUrl('');
    setAddLinkPrice('');
    setLinkTargetItem(null);
    onToast('Comparison store link added.', 'success');
  };

  const handleCancelWishlist = async (item: PersonalItem) => {
    if (isTauriRuntime()) {
      try {
        await upsertPersonalItem({
          id: item.id,
          name: item.name,
          category: item.category,
          flowType: item.flowType,
          actionType: item.actionType,
          status: 'cancelled',
          priority: item.priority,
          estimatedPrice: item.estimatedPrice,
          targetNote: item.targetNote,
          photoPath: item.photoPath,
          savingGoalId: item.savingGoalId,
          coolingOffUntil: item.coolingOffUntil,
          links: item.links.map((l) => ({
            storeName: l.storeName,
            url: l.url,
            priceIdr: l.priceIdr,
            isPrimary: l.isPrimary,
          })),
        });
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to cancel wishlist item.', 'error');
        return;
      }
    } else {
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, status: 'cancelled' } : row)),
      );
      onDataChanged();
    }
    onToast(
      item.estimatedPrice
        ? `Skipped purchase — saved ${formatIdr(item.estimatedPrice)}!`
        : 'Item moved to cancelled archive.',
      'success',
    );
  };

  const handleDeleteItem = async (item: PersonalItem) => {
    setOpenMenuId(null);
    if (isTauriRuntime()) {
      try {
        await deletePersonalItem(item.id);
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to delete item.', 'error');
        return;
      }
    } else {
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      onDataChanged();
    }
    onToast('Item deleted.', 'info');
  };

  const handleComplete = async (item: PersonalItem) => {
    const defaultWalletId = wallets[0]?.id ?? null;
    const bestPrice = getBestPrice(item);
    if (isTauriRuntime()) {
      try {
        await completeItemWithFinance({
          itemId: item.id,
          walletId: defaultWalletId,
          finalPriceIdr: bestPrice,
        });
        await loadData();
        onDataChanged();
      } catch {
        onToast('Failed to update item status.', 'error');
        return;
      }
    } else {
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? { ...row, status: 'completed', finalPrice: bestPrice, completedAt: new Date().toISOString() }
            : row,
        ),
      );
      onDataChanged();
    }
    onToast(
      item.flowType === 'wishlist'
        ? 'Wishlist marked purchased & logged to Finance.'
        : item.actionType === 'sell'
          ? 'Item sold & ready to log income.'
          : 'Declutter item marked completed.',
      'success',
    );
  };

  const renderItemCard = (item: PersonalItem) => {
    const coolingDays = getRemainingCoolingOffDays(item.coolingOffUntil);
    const bestPrice = getBestPrice(item);
    const savingsVsEstimate =
      item.estimatedPrice && bestPrice && bestPrice < item.estimatedPrice
        ? item.estimatedPrice - bestPrice
        : 0;
    const linkedGoal = item.savingGoalId ? goalMap.get(item.savingGoalId) : undefined;
    const goalPct = linkedGoal
      ? Math.round(clampRatio(linkedGoal.currentAmount / Math.max(1, linkedGoal.targetAmount)) * 100)
      : 0;
    const budgetDiff = bestPrice !== null ? freeToSpendIdr - bestPrice : null;
    const isInsufficient =
      item.flowType === 'wishlist' && item.status === 'pending' && budgetDiff !== null && budgetDiff < 0;
    const isGoalShort =
      linkedGoal !== undefined && bestPrice !== null && linkedGoal.currentAmount < bestPrice;

    const thumbSrc = item.photoPath
      ? item.photoPath.startsWith('data:')
        ? item.photoPath
        : isTauriRuntime()
          ? convertFileSrc(item.photoPath)
          : null
      : null;

    return (
      <Card key={item.id} className="relative space-y-2.5 p-4">
        <div className="flex items-start gap-3">
          {/* Thumbnail */}
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
            {thumbSrc ? (
              <img src={thumbSrc} alt={item.name} className="h-full w-full object-cover" />
            ) : item.flowType === 'wishlist' ? (
              <Gift className="h-5 w-5 text-[var(--brand-accent)]" />
            ) : (
              <ImageIcon className="h-5 w-5 text-stone-400" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {item.name}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-primary)]">
                    {CATEGORY_LABELS[item.category] ?? item.category}
                  </span>
                  {item.flowType === 'wishlist' ? (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        PRIORITY_CLASSES[item.priority],
                      )}
                    >
                      {PRIORITY_LABELS[item.priority]}
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      {ACTION_LABELS[item.actionType]}
                    </span>
                  )}
                  {item.status !== 'pending' ? (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        item.status === 'cancelled'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-sky-50 text-sky-700',
                      )}
                    >
                      {item.status === 'cancelled' ? 'Skipped' : 'Done'}
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Kebab menu */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Item menu"
                  onClick={() => setOpenMenuId((cur) => (cur === item.id ? null : item.id))}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-stone-100"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
                {openMenuId === item.id ? (
                  <div className="absolute right-0 z-20 mt-1 w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-lg">
                    <button
                      type="button"
                      onClick={() => openEditSheet(item)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-stone-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteItem(item)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--color-danger)] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Price + Savings + Affordability */}
        {bestPrice !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'font-bold tabular-nums',
                  isInsufficient ? 'text-red-600' : 'text-[var(--brand-primary)]',
                )}
              >
                {formatIdr(bestPrice)}
              </span>
              {savingsVsEstimate > 0 ? (
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 tabular-nums">
                  Save {formatIdr(savingsVsEstimate)}
                </span>
              ) : null}
            </div>
            {item.flowType === 'wishlist' && item.status === 'pending' && budgetDiff !== null ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums',
                  isInsufficient
                    ? 'bg-red-500/20 text-red-400'
                    : 'bg-emerald-500/20 text-emerald-400',
                )}
              >
                {budgetDiff >= 0 ? (
                  <>
                    <ShieldCheck className="h-3 w-3" />
                    Enough balance to buy
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3 w-3" />
                    Short {formatIdr(Math.abs(budgetDiff))}
                  </>
                )}
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Prominent Declutter Note / Wishlist Note */}
        {item.targetNote ? (
          <div
            className={cn(
              'rounded-xl px-3 py-2 text-xs',
              item.flowType === 'declutter'
                ? 'bg-amber-500/15 font-medium text-[var(--text-primary)]'
                : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
            )}
          >
            {item.targetNote}
          </div>
        ) : null}

        {/* Cooling-off pill */}
        {item.flowType === 'wishlist' && item.status === 'pending' ? (
          <p className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]">
            <Clock className="h-3 w-3" />
            {coolingDays > 0 ? `${coolingDays}-day cooling-off left` : 'Ready to decide'}
          </p>
        ) : null}

        {/* Linked Saving Goal Mini Progress */}
        {linkedGoal ? (
          <div
            className={cn(
              'space-y-1 rounded-xl p-2.5',
              isGoalShort
                ? 'bg-red-500/12'
                : 'bg-[var(--bg-surface-muted)]',
            )}
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[var(--text-primary)]">
                Saving Goal: {linkedGoal.name}
              </span>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  isGoalShort ? 'text-red-400' : 'text-[var(--brand-text)]',
                )}
              >
                {goalPct}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
              <div
                className={cn(
                  'h-full rounded-full',
                  isGoalShort ? 'bg-red-500' : 'bg-[var(--brand-primary)]',
                )}
                style={{ width: `${goalPct}%` }}
              />
            </div>
            {isGoalShort && bestPrice !== null ? (
              <p className="text-[10px] font-medium text-red-400 tabular-nums">
                Goal balance is short {formatIdr(bestPrice - linkedGoal.currentAmount)}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Multi-store links */}
        {item.flowType === 'wishlist' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {item.links.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => void handleOpenLink(link.url)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[var(--bg-surface-muted)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition hover:opacity-90"
              >
                <ExternalLink className="h-3 w-3 text-[var(--brand-text)]" />
                <span>{link.storeName}</span>
                {link.priceIdr !== null ? (
                  <span className="text-[var(--text-secondary)] tabular-nums">
                    {formatIdr(link.priceIdr)}
                  </span>
                ) : null}
              </button>
            ))}
            {item.status === 'pending' ? (
              <button
                type="button"
                onClick={() => {
                  setAddLinkStore('');
                  setAddLinkUrl('');
                  setAddLinkPrice('');
                  setLinkTargetItem(item);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 text-xs font-semibold text-[var(--text-primary)] transition active:scale-[0.97]"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                Link
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Actions */}
        {item.status === 'pending' ? (
          item.flowType === 'wishlist' ? (
            <div className="grid grid-cols-[1fr_auto] gap-2 pt-0.5">
              <Button variant="secondary" onClick={() => void handleComplete(item)}>
                <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />
                <span className="text-xs">Purchased → Log Expense</span>
              </Button>
              <Button
                variant="ghost"
                onClick={() => void handleCancelWishlist(item)}
                className="border border-[var(--border-subtle)] px-3 text-xs"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>Skip Purchase</span>
              </Button>
            </div>
          ) : (
            <Button variant="secondary" fullWidth onClick={() => void handleComplete(item)}>
              <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />
              <span>
                {item.actionType === 'sell'
                  ? 'Sold → Log Income'
                  : item.actionType === 'donate'
                    ? 'Marked Donated'
                    : 'Marked Discarded'}
              </span>
            </Button>
          )
        ) : null}
      </Card>
    );
  };

  return (
    <section className="space-y-4 px-4 pt-5 pb-24">
      {/* 1. Clean Header (only page title) */}
      <div className="pr-10">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Items</h1>
      </div>

      {/* 2. Segmented Tab with counts */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--bg-surface-muted)] p-1">
        <button
          type="button"
          onClick={() => setActiveFlow('wishlist')}
          className={cn(
            'min-h-[40px] rounded-lg text-xs font-semibold transition',
            activeFlow === 'wishlist'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
              : 'text-[var(--text-primary)]',
          )}
        >
          Wishlist ({wishlistPending.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveFlow('declutter')}
          className={cn(
            'min-h-[40px] rounded-lg text-xs font-semibold transition',
            activeFlow === 'declutter'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
              : 'text-[var(--text-primary)]',
          )}
        >
          Declutter ({declutterPending.length})
        </button>
      </div>

      {/* 3. Dynamic Summary Card */}
      {activeFlow === 'wishlist' ? (
        <div
          className={cn(
            'rounded-2xl p-4 text-white shadow-sm transition-colors',
            wishlistSummary.isShortForWishlist ? 'bg-red-700' : 'bg-[var(--brand-primary)]',
          )}
        >
          <p className="text-[11px] font-medium text-white/80">Total Active Wishlist Estimate</p>
          <p className="mt-0.5 text-xl font-bold tabular-nums">
            {formatIdr(wishlistSummary.totalEstimate)}
          </p>
          {wishlistSummary.isShortForWishlist ? (
            <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-black/20 px-2.5 py-2 text-[11px] font-medium text-red-50">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">
                Warning: safe-to-spend balance ({formatIdr(freeToSpendIdr)}) is short by{' '}
                {formatIdr(wishlistSummary.shortageVsFreeBalance)} for all wishlist items.
              </span>
            </div>
          ) : null}
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-white/10 p-2.5 text-xs">
            <div>
              <p className="text-white/75">Ready to Buy</p>
              <p className="font-semibold tabular-nums">{wishlistSummary.readyCount} items</p>
            </div>
            <div className="border-l border-white/15 pl-2.5">
              <p className="text-white/75">Saved (Skipped)</p>
              <p className="font-semibold text-emerald-200 tabular-nums">
                {formatIdr(wishlistSummary.savedCancelled)}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#f5ede0] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                Estimated Sale Value
              </p>
              <p className="mt-0.5 text-xl font-bold text-[var(--brand-primary)] tabular-nums">
                {formatIdr(declutterSummary.potentialIncome)}
              </p>
            </div>
            <PackageOpen className="h-6 w-6 text-[var(--brand-primary)]" />
          </div>
          <div className="mt-3 flex gap-3 text-xs font-medium text-[var(--text-secondary)]">
            <span>Donate: {declutterSummary.donateCount}</span>
            <span>Sell: {declutterSummary.sellCount}</span>
            <span>Discard: {declutterSummary.discardCount}</span>
          </div>
        </div>
      )}

      {/* 4. Search + Add + Filter Bar */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeFlow === 'wishlist' ? 'Search wishlist...' : 'Search declutter items...'
              }
              className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-9 text-xs outline-none"
            />
          </div>
          <Button onClick={openAddSheet} className="min-h-[42px] shrink-0 px-3.5 text-xs">
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </Button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {activeFlow === 'wishlist'
            ? ([
                { id: 'all', label: 'All' },
                { id: 'high', label: 'High Priority' },
                { id: 'ready', label: 'Ready' },
                { id: 'archive', label: 'Archive' },
              ] as const).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setWishlistFilter(pill.id)}
                  className={cn(
                    'min-h-[34px] shrink-0 rounded-full px-3 text-xs font-medium transition',
                    wishlistFilter === pill.id
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
                  )}
                >
                  {pill.label}
                </button>
              ))
            : ([
                { id: 'all', label: 'All' },
                { id: 'donate', label: 'Donate' },
                { id: 'sell', label: 'Sell' },
                { id: 'discard', label: 'Discard' },
                { id: 'completed', label: 'Completed' },
              ] as const).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDeclutterFilter(pill.id)}
                  className={cn(
                    'min-h-[34px] shrink-0 rounded-full px-3 text-xs font-medium transition',
                    declutterFilter === pill.id
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
                  )}
                >
                  {pill.label}
                </button>
              ))}
        </div>
      </div>

      {/* 5. Active List */}
      <div className="space-y-3">
        {activeList.length === 0 ? (
          <Card className="flex flex-col items-center gap-2.5 p-5 text-center">
            <p className="text-xs text-[var(--text-secondary)]">
              {items.filter((i) => i.flowType === activeFlow).length === 0
                ? activeFlow === 'wishlist'
                  ? 'No wishlist items yet. Add one to track prices and cooling-off time.'
                  : 'No declutter items yet. List items to donate, sell, or discard.'
                : 'No items match this filter.'}
            </p>
            <Button variant="secondary" onClick={openAddSheet} className="min-h-[34px] text-xs">
              <Plus className="h-3.5 w-3.5" />
              {activeFlow === 'wishlist' ? 'Add Wishlist Item' : 'Add Declutter Item'}
            </Button>
          </Card>
        ) : (
          activeList.map(renderItemCard)
        )}
      </div>

      {/* 6. Collapsible History Panel */}
      {archivedList.length > 0 &&
      ((activeFlow === 'wishlist' && wishlistFilter !== 'archive') ||
        (activeFlow === 'declutter' && declutterFilter !== 'completed')) ? (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowArchiveFold((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-semibold text-[var(--text-secondary)]"
          >
            <span>Completed &amp; Skipped ({archivedList.length})</span>
            {showArchiveFold ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          {showArchiveFold ? (
            <div className="mt-2.5 space-y-2.5">{archivedList.map(renderItemCard)}</div>
          ) : null}
        </div>
      ) : null}

      {/* Add / Edit Item Sheet */}
      <BottomSheet
        open={isFormOpen}
        title={
          editingItem
            ? 'Edit Item'
            : activeFlow === 'wishlist'
              ? 'Add Wishlist'
              : 'Add Declutter'
        }
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
      >
        <div className="space-y-3">
          {/* Local WebP Photo Picker */}
          <div className="flex items-center gap-3 rounded-xl bg-[var(--bg-surface-muted)] p-2.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-stone-400">
              {formPhotoPreview ? (
                <img
                  src={formPhotoPreview}
                  alt="Photo preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Item Photo (Local WebP)
              </p>
              <p className="text-[10px] text-[var(--text-secondary)]">
                Stored as a local file on your device, not as a SQLite BLOB.
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--brand-primary)]">
                  <span>{isCompressingPhoto ? 'Processing...' : 'Choose Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      void handlePhotoSelected(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                {formPhotoPreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFormPhotoPath(null);
                      setFormPhotoPreview(null);
                    }}
                    className="inline-flex min-h-[28px] items-center rounded-lg border border-red-500/30 bg-red-500/15 px-2.5 text-[11px] font-semibold text-red-400"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <input
            type="text"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            placeholder="Item name"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm outline-none"
            >
              <option value="electronics">Elektronik</option>
              <option value="desk">Meja Kerja</option>
              <option value="home">Rumah</option>
              <option value="fashion">Pakaian</option>
              <option value="general">Umum</option>
            </select>

            {(editingItem?.flowType ?? activeFlow) === 'wishlist' ? (
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value as ItemPriority)}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm outline-none"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            ) : (
              <select
                value={formAction}
                onChange={(e) => setFormAction(e.target.value as ItemActionType)}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm outline-none"
              >
                <option value="donate">Donate</option>
                <option value="sell">Sell</option>
                <option value="discard">Discard</option>
              </select>
            )}
          </div>

          <input
            type="text"
            inputMode="numeric"
            value={formPrice}
            onChange={(e) => setFormPrice(e.target.value)}
            placeholder="Estimated price (Rp)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm tabular-nums outline-none"
          />

          {(editingItem?.flowType ?? activeFlow) === 'wishlist' ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={formGoalId}
                  onChange={(e) => setFormGoalId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs outline-none"
                >
                  <option value="">No Saving Goal</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={formCoolingOff}
                  onChange={(e) => setFormCoolingOff(e.target.value)}
                  aria-label="Cooling-off until"
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] px-3 text-xs outline-none"
                />
              </div>

              {!editingItem ? (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={formStoreName}
                    onChange={(e) => setFormStoreName(e.target.value)}
                    placeholder="Store name"
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
                  />
                  <input
                    type="url"
                    value={formStoreUrl}
                    onChange={(e) => setFormStoreUrl(e.target.value)}
                    placeholder="https://..."
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
                  />
                </div>
              ) : null}
            </>
          ) : null}

          <input
            type="text"
            value={formNote}
            onChange={(e) => setFormNote(e.target.value)}
            placeholder="Reason to buy / donate recipient / discard location"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
          />

          <Button fullWidth onClick={() => void handleSaveItem()}>
            Save
          </Button>
        </div>
      </BottomSheet>

      {/* Add Comparison Store Link Sheet */}
      <BottomSheet
        open={linkTargetItem !== null}
        title="Add Store Link"
        subtitle={linkTargetItem?.name}
        onClose={() => setLinkTargetItem(null)}
      >
        <div className="space-y-3">
          <input
            type="text"
            value={addLinkStore}
            onChange={(e) => setAddLinkStore(e.target.value)}
            placeholder="Store name (e.g. Shopee)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
          />
          <input
            type="url"
            value={addLinkUrl}
            onChange={(e) => setAddLinkUrl(e.target.value)}
            placeholder="https://..."
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm outline-none"
          />
          <input
            type="text"
            inputMode="numeric"
            value={addLinkPrice}
            onChange={(e) => setAddLinkPrice(e.target.value)}
            placeholder="Price at this store (Rp)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] px-3 text-sm tabular-nums outline-none"
          />
          <Button fullWidth onClick={() => void handleAddLinkToItem()}>
            Save Comparison Link
          </Button>
        </div>
      </BottomSheet>
    </section>
  );
}
