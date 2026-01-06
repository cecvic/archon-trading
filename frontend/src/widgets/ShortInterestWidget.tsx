import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface ShortInterestWidgetProps {
  widget: WidgetData;
}

interface ShortData {
  metric: string;
  value: string;
}

export function ShortInterestWidget({ widget }: ShortInterestWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [shortData, setShortData] = useState<ShortData[]>([]);
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;

    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/short-interest/${ticker}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch short interest: ${res.status}`);
      }
      const data: ShortData[] = await res.json();
      setShortData(data);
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
      <div className="grid grid-cols-2 gap-2">
        {shortData.map((item, i) => (
          <div key={i} className="p-3 rounded bg-[var(--bg-tertiary)]">
            <p className="text-xs text-[var(--text-muted)] mb-1">{item.metric}</p>
            <p className="text-lg font-semibold text-[var(--text-primary)]">{item.value}</p>
          </div>
        ))}
        {shortData.length === 0 && !widget.loading && (
          <div className="col-span-2">
            <p className="text-sm text-[var(--text-muted)] text-center py-4">No short interest data available</p>
          </div>
        )}
      </div>
    </WidgetWrapper>
  );
}
