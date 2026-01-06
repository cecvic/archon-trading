import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface InsiderWidgetProps {
  widget: WidgetData;
}

interface InsiderTrade {
  name: string;
  title: string;
  action: string;
  shares: number;
  price: number;
  value: number;
  date: string;
  sentiment: 'positive' | 'negative' | 'neutral';
}

export function InsiderWidget({ widget }: InsiderWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [trades, setTrades] = useState<InsiderTrade[]>([]);
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;

    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/insider/${ticker}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch insider data: ${res.status}`);
      }
      const data: InsiderTrade[] = await res.json();
      setTrades(data);
      updateWidgetData(widget.id, data);
    } catch (err) {
      updateWidgetError(widget.id, err instanceof Error ? err.message : 'Failed to fetch');
    } finally {
      updateWidgetLoading(widget.id, false);
    }
  }, [ticker, widget.id, updateWidgetData, updateWidgetLoading, updateWidgetError]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const formatValue = (value: number) => {
    if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
    if (value >= 1e3) return `$${(value / 1e3).toFixed(0)}K`;
    return `$${value.toFixed(0)}`;
  };

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="space-y-2 max-h-80 overflow-y-auto">
        {trades.map((trade, i) => (
          <div
            key={i}
            className="p-2 rounded bg-[var(--bg-tertiary)] border-l-2"
            style={{
              borderLeftColor: trade.sentiment === 'positive' ? '#10b981' : trade.sentiment === 'negative' ? '#ef4444' : '#6b7280',
            }}
          >
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">{trade.name}</p>
                <p className="text-xs text-[var(--text-muted)]">{trade.title}</p>
              </div>
              <span
                className={`text-xs px-2 py-0.5 rounded ${
                  trade.action === 'Buy' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'
                }`}
              >
                {trade.action}
              </span>
            </div>
            <div className="flex justify-between mt-2 text-xs">
              <span className="text-[var(--text-muted)]">{trade.shares.toLocaleString()} shares</span>
              <span className="text-[var(--text-primary)]">{formatValue(trade.value)}</span>
              <span className="text-[var(--text-muted)]">{trade.date}</span>
            </div>
          </div>
        ))}
        {trades.length === 0 && !widget.loading && (
          <p className="text-sm text-[var(--text-muted)] text-center py-4">No insider trades found</p>
        )}
      </div>
    </WidgetWrapper>
  );
}
