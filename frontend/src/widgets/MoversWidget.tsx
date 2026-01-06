import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface MoversWidgetProps {
  widget: WidgetData;
}

interface MoverData {
  symbol: string;
  name: string;
  price: string;
  change: string;
  volume: string;
}

interface MoversResponse {
  gainers: MoverData[];
  losers: MoverData[];
}

export function MoversWidget({ widget }: MoversWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [movers, setMovers] = useState<MoversResponse>({ gainers: [], losers: [] });
  const [activeTab, setActiveTab] = useState<'gainers' | 'losers'>('gainers');

  const fetchData = useCallback(async () => {
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch('http://localhost:8000/api/v1/movers');
      if (!res.ok) {
        throw new Error(`Failed to fetch movers: ${res.status}`);
      }
      const data: MoversResponse = await res.json();
      setMovers(data);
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

  const currentList = activeTab === 'gainers' ? movers.gainers : movers.losers;

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="space-y-2">
        <div className="flex gap-2 border-b border-[var(--border-color)] pb-2">
          <button
            onClick={() => setActiveTab('gainers')}
            className={`px-3 py-1 text-xs rounded ${
              activeTab === 'gainers'
                ? 'bg-emerald-500/20 text-emerald-500'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)]'
            }`}
          >
            📈 Gainers
          </button>
          <button
            onClick={() => setActiveTab('losers')}
            className={`px-3 py-1 text-xs rounded ${
              activeTab === 'losers'
                ? 'bg-red-500/20 text-red-500'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)]'
            }`}
          >
            📉 Losers
          </button>
        </div>

        <div className="space-y-1 max-h-64 overflow-y-auto">
          {currentList.map((mover, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-2 rounded bg-[var(--bg-tertiary)]"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--text-primary)]">{mover.symbol}</p>
                <p className="text-xs text-[var(--text-muted)] truncate">{mover.name}</p>
              </div>
              <div className="text-right ml-2">
                <p className="text-sm text-[var(--text-primary)]">{mover.price}</p>
                <p
                  className={`text-xs ${
                    activeTab === 'gainers' ? 'text-emerald-500' : 'text-red-500'
                  }`}
                >
                  {mover.change}
                </p>
              </div>
            </div>
          ))}
          {currentList.length === 0 && !widget.loading && (
            <p className="text-sm text-[var(--text-muted)] text-center py-4">No data available</p>
          )}
        </div>
      </div>
    </WidgetWrapper>
  );
}
