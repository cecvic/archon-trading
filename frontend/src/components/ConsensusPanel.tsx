import type { ConsensusResult } from '../types';

interface ConsensusPanelProps {
  result: ConsensusResult | null;
  isLoading?: boolean;
}

const stanceConfig = {
  bullish: {
    color: 'text-emerald-500',
    bgColor: 'bg-emerald-500',
    bgLight: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    icon: '📈',
  },
  bearish: {
    color: 'text-red-500',
    bgColor: 'bg-red-500',
    bgLight: 'bg-red-500/10',
    border: 'border-red-500/30',
    icon: '📉',
  },
  neutral: {
    color: 'text-gray-500',
    bgColor: 'bg-gray-500',
    bgLight: 'bg-gray-500/10',
    border: 'border-gray-500/30',
    icon: '➡️',
  },
};

export function ConsensusPanel({ result, isLoading }: ConsensusPanelProps) {
  if (isLoading) {
    return (
      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-8">
        <div className="flex flex-col items-center justify-center gap-4">
          <div className="w-12 h-12 border-4 border-[var(--text-accent)] border-t-transparent rounded-full animate-spin" />
          <p className="text-[var(--text-tertiary)]">
            Building consensus<span className="thinking-dots" />
          </p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-secondary)] p-8">
        <div className="text-center">
          <p className="text-5xl mb-4">🎯</p>
          <p className="text-[var(--text-tertiary)]">
            Enter a stock symbol to begin analysis
          </p>
        </div>
      </div>
    );
  }

  const config = stanceConfig[result.consensus_stance];

  return (
    <div className={`rounded-xl border ${config.border} ${config.bgLight} p-6 animate-fade-in`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <span className="text-4xl">{config.icon}</span>
          <div>
            <h2 className="text-2xl font-bold text-[var(--text-primary)]">
              {result.symbol}
            </h2>
            <p className="text-sm text-[var(--text-tertiary)]">
              Consensus Analysis
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className={`text-3xl font-bold uppercase ${config.color}`}>
            {result.consensus_stance}
          </p>
          <p className="text-sm text-[var(--text-tertiary)]">
            {Math.round(result.consensus_confidence)}% confidence
          </p>
        </div>
      </div>

      {/* Confidence Bar */}
      <div className="mb-6">
        <div className="h-3 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
          <div 
            className={`h-full rounded-full ${config.bgColor} transition-all duration-1000 ease-out`}
            style={{ width: `${result.consensus_confidence}%` }}
          />
        </div>
      </div>

      {/* Recommended Action */}
      <div className="bg-[var(--bg-primary)] rounded-lg p-4 mb-6">
        <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide mb-2">
          Recommended Action
        </p>
        <p className="text-lg font-semibold text-[var(--text-primary)]">
          {result.recommended_action}
        </p>
      </div>

      {/* Dissent */}
      {result.dissenting_agents.length > 0 && (
        <div className="border-t border-[var(--border-color)] pt-4">
          <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide mb-3">
            Dissenting Views
          </p>
          <div className="flex flex-wrap gap-3">
            {result.dissenting_agents.map((dissent) => (
              <div 
                key={dissent.agent}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--bg-tertiary)]"
              >
                <span className="text-sm font-medium text-[var(--text-secondary)] uppercase">
                  {dissent.agent}
                </span>
                <span className={`text-sm ${stanceConfig[dissent.stance].color}`}>
                  {dissent.stance}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  ({Math.round(dissent.confidence)}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Glass Box Summary */}
      <div className="mt-6 pt-6 border-t border-[var(--border-color)]">
        <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide mb-3">
          🔍 Glass Box Summary
        </p>
        <div className="bg-[var(--bg-primary)] rounded-lg p-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
            {result.glass_box_summary}
          </p>
        </div>
      </div>

      {/* Execution time */}
      <p className="text-xs text-[var(--text-muted)] mt-4 text-right">
        Analysis completed in {result.execution_time_seconds.toFixed(1)}s
      </p>
    </div>
  );
}
