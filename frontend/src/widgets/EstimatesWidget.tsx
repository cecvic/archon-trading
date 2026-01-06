import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface EstimatesWidgetProps {
  widget: WidgetData;
}

interface EstimateData {
  metric: string;
  value: string;
  detail?: string;
}

export function EstimatesWidget({ widget }: EstimatesWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [estimates, setEstimates] = useState<EstimateData[]>([]);
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;

    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/estimates/${ticker}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch estimates: ${res.status}`);
      }
      const data: EstimateData[] = await res.json();
      setEstimates(data);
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
      <div className="space-y-2">
        {estimates.map((est, i) => (
          <div key={i} className="p-2 rounded bg-[var(--bg-tertiary)]">
            <p className="text-xs text-[var(--text-muted)] mb-1">{est.metric}</p>
            <p className="text-sm font-semibold text-[var(--text-primary)]">{est.value}</p>
            {est.detail && (
              <p className="text-xs text-[var(--text-muted)] mt-1">{est.detail}</p>
            )}
          </div>
        ))}
        {estimates.length === 0 && !widget.loading && (
          <p className="text-sm text-[var(--text-muted)] text-center py-4">No estimates available</p>
        )}
      </div>
    </WidgetWrapper>
  );
}
