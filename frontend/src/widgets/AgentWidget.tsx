import { useEffect, useCallback } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import { api } from '../lib/api';
import type { WidgetData } from '../store/types';

interface AgentWidgetProps {
  widget: WidgetData;
}

interface AgentData {
  agent_stances: Record<string, {
    stance: string;
    confidence: number;
    reasoning: string;
    key_factors: string[];
  }>;
  stance: string;
  confidence: number;
  suggested_action: string;
}

const agentConfig = {
  oracle: { icon: '🔮', color: 'text-purple-500', label: 'ORACLE' },
  quant: { icon: '📊', color: 'text-blue-500', label: 'QUANT' },
  pulse: { icon: '📰', color: 'text-amber-500', label: 'PULSE' },
  sentinel: { icon: '🛡️', color: 'text-red-500', label: 'SENTINEL' },
};

const stanceColors = {
  bullish: 'text-emerald-500 bg-emerald-500/10',
  bearish: 'text-red-500 bg-red-500/10',
  neutral: 'text-gray-500 bg-gray-500/10',
};

export function AgentWidget({ widget }: AgentWidgetProps) {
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

  const data = widget.data as AgentData | null;

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      {!data ? (
        <div className="h-full flex items-center justify-center text-[var(--text-muted)]">
          {widget.loading ? 'Analyzing...' : 'Click refresh to analyze'}
        </div>
      ) : (
        <div className="space-y-3">
          {Object.entries(data.agent_stances || {}).map(([agent, stance]) => {
            const config = agentConfig[agent as keyof typeof agentConfig];
            if (!config) return null;
            
            return (
              <div key={agent} className="p-2 rounded-lg bg-[var(--bg-tertiary)]">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span>{config.icon}</span>
                    <span className={`text-xs font-bold ${config.color}`}>{config.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded ${stanceColors[stance.stance as keyof typeof stanceColors] || ''}`}>
                      {stance.stance.toUpperCase()}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{stance.confidence}%</span>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                  {stance.reasoning}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </WidgetWrapper>
  );
}
