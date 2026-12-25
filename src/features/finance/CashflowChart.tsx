import { useMemo, useState } from 'react';

import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { formatIdr } from '@/utils/format';
import type { Transaction } from '@/types';

type ChartPeriod = 'weekly' | 'monthly' | 'yearly';

interface CashflowChartProps {
  transactions: Transaction[];
  selectedMonth: string;
  hideNumbers: boolean;
}

interface BarBucket {
  label: string;
  income: number;
  expense: number;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  const date = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function CashflowChart({
  transactions,
  selectedMonth,
  hideNumbers,
}: CashflowChartProps) {
  const [period, setPeriod] = useState<ChartPeriod>('monthly');
  const mask = (value: number) => (hideNumbers ? 'Rp •••' : formatIdr(value));

  const { buckets, totalIncome, totalExpense } = useMemo(() => {
    let data: BarBucket[] = [];

    if (period === 'weekly') {
      // 4 weeks inside the selected month
      data = [
        { label: 'W1', income: 0, expense: 0 },
        { label: 'W2', income: 0, expense: 0 },
        { label: 'W3', income: 0, expense: 0 },
        { label: 'W4', income: 0, expense: 0 },
      ];
      for (const tx of transactions) {
        if (!tx.transactedAt.startsWith(selectedMonth)) continue;
        const day = Number.parseInt(tx.transactedAt.slice(8, 10), 10) || 1;
        const idx = Math.min(3, Math.floor((day - 1) / 7));
        if (tx.type === 'income') data[idx].income += tx.amount;
        if (tx.type === 'expense') data[idx].expense += tx.amount;
      }
    } else if (period === 'monthly') {
      // Last 6 months ending at selectedMonth
      const months: string[] = [];
      for (let i = -5; i <= 0; i += 1) {
        months.push(shiftYearMonth(selectedMonth, i));
      }
      const map = new Map<string, BarBucket>(
        months.map((ym) => {
          const mIdx = (Number.parseInt(ym.slice(5, 7), 10) || 1) - 1;
          return [ym, { label: SHORT_MONTHS[mIdx] ?? ym.slice(5, 7), income: 0, expense: 0 }];
        }),
      );
      for (const tx of transactions) {
        const ym = tx.transactedAt.slice(0, 7);
        const bucket = map.get(ym);
        if (!bucket) continue;
        if (tx.type === 'income') bucket.income += tx.amount;
        if (tx.type === 'expense') bucket.expense += tx.amount;
      }
      data = months.map((ym) => map.get(ym) as BarBucket);
    } else {
      // Yearly: Jan-Dec of selected year
      const selectedYear = selectedMonth.slice(0, 4);
      data = SHORT_MONTHS.map((label) => ({ label, income: 0, expense: 0 }));
      for (const tx of transactions) {
        if (!tx.transactedAt.startsWith(selectedYear)) continue;
        const mIdx = (Number.parseInt(tx.transactedAt.slice(5, 7), 10) || 1) - 1;
        if (mIdx < 0 || mIdx > 11) continue;
        if (tx.type === 'income') data[mIdx].income += tx.amount;
        if (tx.type === 'expense') data[mIdx].expense += tx.amount;
      }
    }

    const inc = data.reduce((sum, b) => sum + b.income, 0);
    const exp = data.reduce((sum, b) => sum + b.expense, 0);
    return { buckets: data, totalIncome: inc, totalExpense: exp };
  }, [transactions, selectedMonth, period]);

  const maxVal = Math.max(
    1,
    ...buckets.flatMap((b) => [b.income, b.expense]),
  );

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Cashflow Trend</h2>
        <div className="flex gap-1 rounded-lg bg-[var(--bg-surface-muted)] p-0.5">
          {([
            { id: 'weekly', label: 'Week' },
            { id: 'monthly', label: 'Month' },
            { id: 'yearly', label: 'Year' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={cn(
                'rounded-md px-2 py-1 text-[10px] font-semibold transition',
                period === item.id
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'text-[var(--text-secondary)]',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Period totals */}
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--bg-surface-muted)] p-2.5 text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#10b981]" />
          <span className="text-[var(--text-secondary)]">In:</span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
            {mask(totalIncome)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#e07a5f]" />
          <span className="text-[var(--text-secondary)]">Out:</span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
            {mask(totalExpense)}
          </span>
        </div>
      </div>

      {/* 100% offline grouped bar chart */}
      <div className="flex h-28 items-end justify-between gap-1 pt-1">
        {buckets.map((bucket) => {
          const inPct = Math.round((bucket.income / maxVal) * 100);
          const outPct = Math.round((bucket.expense / maxVal) * 100);
          return (
            <div key={bucket.label} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-20 w-full items-end justify-center gap-0.5">
                <div
                  className="w-2/5 max-w-[10px] rounded-t-sm bg-[#10b981] transition-all"
                  style={{ height: `${bucket.income > 0 ? Math.max(8, inPct) : 3}%`, opacity: bucket.income > 0 ? 1 : 0.25 }}
                />
                <div
                  className="w-2/5 max-w-[10px] rounded-t-sm bg-[#e07a5f] transition-all"
                  style={{ height: `${bucket.expense > 0 ? Math.max(8, outPct) : 3}%`, opacity: bucket.expense > 0 ? 1 : 0.25 }}
                />
              </div>
              <span className="text-[9px] font-medium text-[var(--text-secondary)]">
                {bucket.label}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
