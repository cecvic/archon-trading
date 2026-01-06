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
      const mockMetrics: MetricData[] = [
        { label: 'Market Cap', value: '2.89T', prefix: '$' },
        { label: 'P/E Ratio', value: 65.4 },
        { label: 'EPS', value: 2.87, prefix: '$', change: 12.5 },
        { label: 'Dividend Yield', value: 0.03, suffix: '%' },
        { label: 'Beta', value: 1.67 },
        { label: '52W High', value: 195.50, prefix: '$' },
        { label: '52W Low', value: 108.13, prefix: '$' },
        { label: 'Avg Volume', value: '186M' },
      ];
      
      setMetrics(mockMetrics);
      updateWidgetData(widget.id, mockMetrics);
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
