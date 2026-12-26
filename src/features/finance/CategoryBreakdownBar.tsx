import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

import { Card } from '@/components/ui/Card';
import { formatIdr } from '@/utils/format';
import { CategoryIcon } from './CategoryIcon';

export interface CategorySlice {
  id: string;
  name: string;
  icon: string;
  amount: number;
  color: string;
  percent: number;
}

interface CategoryBreakdownBarProps {
  slices: CategorySlice[];
  totalExpense: number;
  hideNumbers: boolean;
}

export function CategoryBreakdownBar({
  slices,
  totalExpense,
  hideNumbers,
}: CategoryBreakdownBarProps) {
  const mask = (value: number): string => (hideNumbers ? 'Rp ••••••' : formatIdr(value));

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Spending by Category
        </h2>
        <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
          {totalExpense > 0 ? mask(totalExpense) : 'None yet'}
        </span>
      </div>

      {totalExpense <= 0 || slices.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          No expenses recorded for this month yet.
        </p>
      ) : (
        <div className="grid grid-cols-[120px_1fr] items-center gap-3">
          <div className="h-[116px] w-[120px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="amount"
                  nameKey="name"
                  innerRadius={34}
                  outerRadius={52}
                  paddingAngle={2}
                  stroke="none"
                  animationDuration={650}
                >
                  {slices.map((slice) => (
                    <Cell key={slice.id} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown) => mask(typeof value === 'number' ? value : 0)}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '10px',
                    fontSize: '11px',
                    color: 'var(--text-primary)',
                  }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5">
            {slices.map((slice) => (
              <div key={slice.id} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-1.5">
                  <CategoryIcon
                    icon={slice.icon}
                    color={slice.color}
                    className="h-4 w-4 shrink-0"
                  />
                  <span className="truncate text-[var(--text-secondary)]">{slice.name}</span>
                </div>
                <span className="shrink-0 font-semibold text-[var(--text-primary)] tabular-nums">
                  {slice.percent}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
