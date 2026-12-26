import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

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

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatAxisIdr(value: number): string {
  if (value <= 0) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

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
  const mask = (value: number): string => (hideNumbers ? 'Rp •••' : formatIdr(value));

  const { buckets, totalIncome, totalExpense } = useMemo(() => {
    let data: BarBucket[] = [];

    if (period === 'weekly') {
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

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={buckets} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--text-secondary)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: 'var(--text-secondary)', fontSize: 9 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value: number) => (hideNumbers ? '•' : formatAxisIdr(value))}
            />
            <Tooltip
              cursor={{ fill: 'var(--bg-surface-muted)', opacity: 0.45 }}
              formatter={(value: unknown, name: unknown) => [
                mask(typeof value === 'number' ? value : 0),
                name === 'income' ? 'Income' : 'Expense',
              ]}
              contentStyle={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                borderRadius: '12px',
                fontSize: '11px',
                color: 'var(--text-primary)',
              }}
              itemStyle={{ color: 'var(--text-primary)' }}
              labelStyle={{ color: 'var(--text-secondary)', fontWeight: 600 }}
            />
            <Bar
              dataKey="income"
              fill="#10b981"
              radius={[4, 4, 0, 0]}
              maxBarSize={18}
              animationDuration={600}
            />
            <Bar
              dataKey="expense"
              fill="#e07a5f"
              radius={[4, 4, 0, 0]}
              maxBarSize={18}
              animationDuration={600}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
