import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface MetricsWidgetProps {
  widget: WidgetData;
}

interface MetricData {
  label: string;
  value: string | number;
  change?: number;
  prefix?: string;
  suffix?: string;
}

export function MetricsWidget({ widget }: MetricsWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [metrics, setMetrics] = useState<MetricData[]>([]);
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;
    
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/metrics/${ticker}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch metrics: ${res.status}`);
      }
      const data: MetricData[] = await res.json();
      setMetrics(data);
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
        {metrics.map((metric, i) => (
          <div key={i} className="p-2 rounded bg-[var(--bg-tertiary)]">
            <p className="text-xs text-[var(--text-muted)] mb-1">{metric.label}</p>
            <div className="flex items-baseline gap-1">
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {metric.prefix}{metric.value}{metric.suffix}
              </span>
              {metric.change !== undefined && (
                <span className={`text-xs ${metric.change >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                  {metric.change >= 0 ? '+' : ''}{metric.change}%
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </WidgetWrapper>
  );
}
