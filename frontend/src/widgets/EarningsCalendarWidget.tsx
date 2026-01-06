import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface EarningsCalendarWidgetProps {
  widget: WidgetData;
}

interface EarningsData {
  symbol: string;
  date: string;
  time: string;
  eps_estimate: string;
  revenue_estimate: string;
}

export function EarningsCalendarWidget({ widget }: EarningsCalendarWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [earnings, setEarnings] = useState<EarningsData[]>([]);

  const fetchData = useCallback(async () => {
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch('http://localhost:8000/api/v1/earnings-calendar');
      if (!res.ok) {
        throw new Error(`Failed to fetch earnings calendar: ${res.status}`);
      }
      const data: EarningsData[] = await res.json();
      setEarnings(data);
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

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="space-y-1 max-h-80 overflow-y-auto">
        <div className="grid grid-cols-12 gap-2 text-xs text-[var(--text-muted)] px-2 py-1 border-b border-[var(--border-color)]">
          <span className="col-span-2">Symbol</span>
          <span className="col-span-3">Date</span>
          <span className="col-span-2">Time</span>
          <span className="col-span-2 text-right">EPS Est</span>
          <span className="col-span-3 text-right">Rev Est</span>
        </div>
        {earnings.map((e, i) => (
          <div
            key={i}
            className="grid grid-cols-12 gap-2 text-xs px-2 py-1.5 rounded hover:bg-[var(--bg-tertiary)]"
          >
            <span className="col-span-2 text-[var(--text-primary)] font-medium">{e.symbol}</span>
            <span className="col-span-3 text-[var(--text-secondary)]">{e.date}</span>
            <span className="col-span-2 text-[var(--text-muted)]">{e.time || '-'}</span>
            <span className="col-span-2 text-right text-[var(--text-secondary)]">{e.eps_estimate}</span>
            <span className="col-span-3 text-right text-[var(--text-muted)]">{e.revenue_estimate}</span>
          </div>
        ))}
        {earnings.length === 0 && !widget.loading && (
          <p className="text-sm text-[var(--text-muted)] text-center py-4">No upcoming earnings</p>
        )}
      </div>
    </WidgetWrapper>
  );
}
