import { useEffect, useCallback, useState } from 'react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface YieldCurveWidgetProps {
  widget: WidgetData;
}

interface YieldData {
  maturity: string;
  yield: number;
}

export function YieldCurveWidget({ widget }: YieldCurveWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [yields, setYields] = useState<YieldData[]>([]);

  const fetchData = useCallback(async () => {
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch('http://localhost:8000/api/v1/yield-curve');
      if (!res.ok) {
        throw new Error(`Failed to fetch yield curve: ${res.status}`);
      }
      const data: YieldData[] = await res.json();
      setYields(data);
      updateWidgetData(widget.id, data);
    } catch (err) {
      updateWidgetError(widget.id, err instanceof Error ? err.message : 'Failed to fetch');
    } finally {
      updateWidgetLoading(widget.id, false);
    }
  }, [widget.id, updateWidgetData, updateWidgetLoading, updateWidgetError]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const minYield = Math.min(...yields.map(y => y.yield), 0);
  const maxYield = Math.max(...yields.map(y => y.yield), 5);

  // Check for inverted yield curve (2Y > 10Y)
  const twoYear = yields.find(y => y.maturity === '2Y')?.yield || 0;
  const tenYear = yields.find(y => y.maturity === '10Y')?.yield || 0;
  const isInverted = twoYear > tenYear;

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-xs text-[var(--text-muted)]">US Treasury Yield Curve</span>
          {isInverted && (
            <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-500">
              ⚠️ Inverted
            </span>
          )}
        </div>

        {yields.length > 0 ? (
          <ResponsiveContainer width="100%" height={150}>
            <AreaChart data={yields} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <defs>
                <linearGradient id="yieldGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={isInverted ? '#ef4444' : '#10b981'} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={isInverted ? '#ef4444' : '#10b981'} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="maturity"
                tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                axisLine={{ stroke: 'var(--border-color)' }}
                tickLine={false}
              />
              <YAxis
                domain={[minYield - 0.5, maxYield + 0.5]}
                tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(value) => [value != null ? `${Number(value).toFixed(2)}%` : '', 'Yield']}
              />
              <Area
                type="monotone"
                dataKey="yield"
                stroke={isInverted ? '#ef4444' : '#10b981'}
                strokeWidth={2}
                fill="url(#yieldGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          !widget.loading && (
            <p className="text-sm text-[var(--text-muted)] text-center py-8">No yield curve data available</p>
          )
        )}

        {yields.length > 0 && (
          <div className="grid grid-cols-4 gap-2 text-xs">
            {yields.filter(y => ['2Y', '5Y', '10Y', '30Y'].includes(y.maturity)).map((y, i) => (
              <div key={i} className="text-center p-1 rounded bg-[var(--bg-tertiary)]">
                <p className="text-[var(--text-muted)]">{y.maturity}</p>
                <p className="text-[var(--text-primary)] font-medium">{y.yield.toFixed(2)}%</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </WidgetWrapper>
  );
}
