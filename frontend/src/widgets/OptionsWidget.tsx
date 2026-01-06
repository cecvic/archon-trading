import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface OptionsWidgetProps {
  widget: WidgetData;
}

interface OptionData {
  strike: number;
  bid: number;
  ask: number;
  volume: number;
  open_interest: number;
  iv: string;
}

interface OptionsResponse {
  calls: OptionData[];
  puts: OptionData[];
  expiration: string;
}

export function OptionsWidget({ widget }: OptionsWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [options, setOptions] = useState<OptionsResponse>({ calls: [], puts: [], expiration: '' });
  const [activeTab, setActiveTab] = useState<'calls' | 'puts'>('calls');
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;

    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/options/${ticker}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch options: ${res.status}`);
      }
      const data: OptionsResponse = await res.json();
      setOptions(data);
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

  const currentList = activeTab === 'calls' ? options.calls : options.puts;

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="space-y-2">
        <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-2">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('calls')}
              className={`px-3 py-1 text-xs rounded ${
                activeTab === 'calls'
                  ? 'bg-emerald-500/20 text-emerald-500'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)]'
              }`}
            >
              Calls
            </button>
            <button
              onClick={() => setActiveTab('puts')}
              className={`px-3 py-1 text-xs rounded ${
                activeTab === 'puts'
                  ? 'bg-red-500/20 text-red-500'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)]'
              }`}
            >
              Puts
            </button>
          </div>
          {options.expiration && (
            <span className="text-xs text-[var(--text-muted)]">Exp: {options.expiration}</span>
          )}
        </div>

        <div className="space-y-1 max-h-64 overflow-y-auto">
          <div className="grid grid-cols-6 gap-1 text-xs text-[var(--text-muted)] px-2 py-1">
            <span>Strike</span>
            <span className="text-right">Bid</span>
            <span className="text-right">Ask</span>
            <span className="text-right">Vol</span>
            <span className="text-right">OI</span>
            <span className="text-right">IV</span>
          </div>
          {currentList.map((opt, i) => (
            <div
              key={i}
              className="grid grid-cols-6 gap-1 text-xs px-2 py-1.5 rounded hover:bg-[var(--bg-tertiary)]"
            >
              <span className="text-[var(--text-primary)] font-medium">${opt.strike}</span>
              <span className="text-right text-[var(--text-secondary)]">${opt.bid.toFixed(2)}</span>
              <span className="text-right text-[var(--text-secondary)]">${opt.ask.toFixed(2)}</span>
              <span className="text-right text-[var(--text-muted)]">{opt.volume.toLocaleString()}</span>
              <span className="text-right text-[var(--text-muted)]">{opt.open_interest.toLocaleString()}</span>
              <span className="text-right text-[var(--text-muted)]">{opt.iv}</span>
            </div>
          ))}
          {currentList.length === 0 && !widget.loading && (
            <p className="text-sm text-[var(--text-muted)] text-center py-4">No options data available</p>
          )}
        </div>
      </div>
    </WidgetWrapper>
  );
}
