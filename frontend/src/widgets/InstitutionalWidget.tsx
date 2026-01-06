import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface InstitutionalWidgetProps {
  widget: WidgetData;
}

interface HolderData {
  holder: string;
  shares: number;
  value: string;
  weight: string;
  date: string;
}

export function InstitutionalWidget({ widget }: InstitutionalWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [holders, setHolders] = useState<HolderData[]>([]);
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;

    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/institutional/${ticker}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch institutional data: ${res.status}`);
      }
      const data: HolderData[] = await res.json();
      setHolders(data);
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

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="space-y-1 max-h-80 overflow-y-auto">
        <div className="grid grid-cols-12 gap-2 text-xs text-[var(--text-muted)] px-2 py-1 border-b border-[var(--border-color)]">
          <span className="col-span-5">Holder</span>
          <span className="col-span-3 text-right">Value</span>
          <span className="col-span-2 text-right">Weight</span>
          <span className="col-span-2 text-right">Date</span>
        </div>
        {holders.map((holder, i) => (
          <div
            key={i}
            className="grid grid-cols-12 gap-2 text-xs px-2 py-1.5 rounded hover:bg-[var(--bg-tertiary)]"
          >
            <span className="col-span-5 text-[var(--text-primary)] truncate" title={holder.holder}>
              {holder.holder}
            </span>
            <span className="col-span-3 text-right text-[var(--text-secondary)]">{holder.value}</span>
            <span className="col-span-2 text-right text-[var(--text-muted)]">{holder.weight}</span>
            <span className="col-span-2 text-right text-[var(--text-muted)]">{holder.date.slice(5)}</span>
          </div>
        ))}
        {holders.length === 0 && !widget.loading && (
          <p className="text-sm text-[var(--text-muted)] text-center py-4">No institutional holders found</p>
        )}
      </div>
    </WidgetWrapper>
  );
}
