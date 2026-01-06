import { useEffect, useCallback } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import { api } from '../lib/api';
import type { WidgetData } from '../store/types';

interface ConsensusWidgetProps {
  widget: WidgetData;
}

interface ConsensusData {
  symbol: string;
  stance: string;
  confidence: number;
  suggested_action: string;
  glass_box_summary: string;
  risk_approved: boolean;
  risk_level: string;
  position_size_pct: number;
  execution_time_seconds: number;
}

const stanceConfig = {
  bullish: { color: 'text-emerald-500', bg: 'bg-emerald-500', icon: '📈' },
  bearish: { color: 'text-red-500', bg: 'bg-red-500', icon: '📉' },
  neutral: { color: 'text-gray-500', bg: 'bg-gray-500', icon: '➡️' },
};

export function ConsensusWidget({ widget }: ConsensusWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;
    
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const data = await api.analyze(ticker);
      updateWidgetData(widget.id, data);
    } catch (err) {
      updateWidgetError(widget.id, err instanceof Error ? err.message : 'Failed to fetch');
    } finally {
      updateWidgetLoading(widget.id, false);
    }
  }, [ticker, widget.id, updateWidgetData, updateWidgetLoading, updateWidgetError]);

  useEffect(() => {
    if (ticker && !widget.data) {
      fetchData();
    }
  }, [ticker, widget.data, fetchData]);

  const data = widget.data as ConsensusData | null;

  if (!data) {
    return (
      <WidgetWrapper widget={widget} onRefresh={fetchData}>
        <div className="h-full flex items-center justify-center text-[var(--text-muted)]">
          {widget.loading ? 'Building consensus...' : 'Click refresh to analyze'}
        </div>
      </WidgetWrapper>
    );
  }

  const config = stanceConfig[data.stance as keyof typeof stanceConfig] || stanceConfig.neutral;

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{config.icon}</span>
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">{data.symbol}</h2>
              <p className="text-xs text-[var(--text-muted)]">Multi-Agent Consensus</p>
            </div>
          </div>
          <div className="text-right">
            <p className={`text-2xl font-bold uppercase ${config.color}`}>
              {data.stance}
            </p>
            <p className="text-sm text-[var(--text-muted)]">{data.confidence}% confidence</p>
          </div>
        </div>

        <div className="mb-4">
          <div className="h-2 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full ${config.bg} transition-all duration-700`}
              style={{ width: `${data.confidence}%` }}
            />
          </div>
        </div>

        <div className="bg-[var(--bg-tertiary)] rounded-lg p-3 mb-4">
          <p className="text-xs text-[var(--text-muted)] uppercase mb-1">Recommended Action</p>
          <p className="text-sm font-medium text-[var(--text-primary)]">{data.suggested_action}</p>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="text-center p-2 rounded bg-[var(--bg-tertiary)]">
            <p className="text-xs text-[var(--text-muted)]">Risk Level</p>
            <p className="text-sm font-semibold text-[var(--text-primary)] capitalize">{data.risk_level}</p>
          </div>
          <div className="text-center p-2 rounded bg-[var(--bg-tertiary)]">
            <p className="text-xs text-[var(--text-muted)]">Position Size</p>
            <p className="text-sm font-semibold text-[var(--text-primary)]">{data.position_size_pct.toFixed(1)}%</p>
          </div>
          <div className="text-center p-2 rounded bg-[var(--bg-tertiary)]">
            <p className="text-xs text-[var(--text-muted)]">Risk Approved</p>
            <p className={`text-sm font-semibold ${data.risk_approved ? 'text-emerald-500' : 'text-red-500'}`}>
              {data.risk_approved ? '✓ Yes' : '✗ No'}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <p className="text-xs text-[var(--text-muted)] uppercase mb-2">Glass Box Summary</p>
          <div className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap bg-[var(--bg-tertiary)] rounded-lg p-3 max-h-40 overflow-auto">
            {data.glass_box_summary}
          </div>
        </div>

        <p className="text-xs text-[var(--text-muted)] mt-2 text-right">
          Completed in {data.execution_time_seconds.toFixed(1)}s
        </p>
      </div>
    </WidgetWrapper>
  );
}
