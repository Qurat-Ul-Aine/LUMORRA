import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { cn } from '@/src/lib/utils';

interface StatCardProps {
  title: string;
  value: string;
  changePct: number;
  sparkline: number[];
  comparisonLabel?: string;
  invertTrendColor?: boolean;
}

export function StatCard({
  title,
  value,
  changePct,
  sparkline,
  comparisonLabel = 'vs previous period',
  invertTrendColor = false,
}: StatCardProps) {
  const isPositive = changePct >= 0;
  const goodTrend = invertTrendColor ? !isPositive : isPositive;
  const chartData = sparkline.map((val, idx) => ({ idx, val }));
  const strokeColor = goodTrend ? 'var(--token-forest)' : 'var(--token-error)';

  return (
    <div className="rounded-[24px] border border-line bg-surface p-4 flex flex-col justify-between gap-3 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-text truncate">{title}</p>
          <p className="text-2xl font-semibold text-ink tabular-nums mt-1 tracking-tight">
            {value}
          </p>
        </div>

        <div className="w-20 h-11 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
              <Area
                type="monotone"
                dataKey="val"
                stroke={strokeColor}
                strokeWidth={1.75}
                fill={strokeColor}
                fillOpacity={0.14}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] tabular-nums">
        <span
          className={cn(
            'inline-flex items-center gap-0.5 font-semibold',
            goodTrend ? 'text-success' : 'text-error'
          )}
        >
          {isPositive ? (
            <ArrowUpRight className="h-3.5 w-3.5" />
          ) : (
            <ArrowDownRight className="h-3.5 w-3.5" />
          )}
          {Math.abs(changePct).toFixed(1)}%
        </span>
        <span className="text-muted-text">{comparisonLabel}</span>
      </div>
    </div>
  );
}
