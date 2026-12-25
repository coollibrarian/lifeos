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
  const mask = (value: number) => (hideNumbers ? 'Rp ••••••' : formatIdr(value));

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
        <>
          {/* 100% offline pure SVG horizontal stacked bar */}
          <svg
            viewBox="0 0 100 6"
            className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]"
            role="img"
            aria-label="Expense breakdown by category"
          >
            {(() => {
              let offset = 0;
              return slices.map((slice) => {
                const width = Math.max(0, (slice.amount / totalExpense) * 100);
                const x = offset;
                offset += width;
                return (
                  <rect
                    key={slice.id}
                    x={x}
                    y={0}
                    width={width}
                    height={6}
                    fill={slice.color}
                  />
                );
              });
            })()}
          </svg>

          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            {slices.map((slice) => (
              <div key={slice.id} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-1.5">
                  <CategoryIcon icon={slice.icon} color={slice.color} className="h-4 w-4 shrink-0" />
                  <span className="truncate text-[var(--text-secondary)]">{slice.name}</span>
                </div>
                <span className="shrink-0 font-semibold text-[var(--text-primary)] tabular-nums">
                  {slice.percent}%
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
