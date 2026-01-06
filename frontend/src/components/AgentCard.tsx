import type { AgentAnalysis, SentinelAnalysis, AgentName } from '../types';

interface AgentCardProps {
  agent: AgentName;
  analysis: AgentAnalysis | SentinelAnalysis | null;
  isActive?: boolean;
  isThinking?: boolean;
}

const agentConfig: Record<AgentName, { 
  label: string; 
  icon: string; 
  color: string;
  bgColor: string;
  description: string;
}> = {
  oracle: {
    label: 'ORACLE',
    icon: '🔮',
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
    description: 'Fundamentals & Macro',
  },
  quant: {
    label: 'QUANT',
    icon: '📊',
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
    description: 'Technical Analysis',
  },
  pulse: {
    label: 'PULSE',
    icon: '📰',
    color: 'text-amber-500',
    bgColor: 'bg-amber-500/10',
    description: 'Sentiment & News',
  },
  sentinel: {
    label: 'SENTINEL',
    icon: '🛡️',
    color: 'text-red-500',
    bgColor: 'bg-red-500/10',
    description: 'Risk Management',
  },
};

const stanceColors = {
  bullish: 'text-emerald-500',
  bearish: 'text-red-500',
  neutral: 'text-gray-500',
};

const stanceBgColors = {
  bullish: 'bg-emerald-500',
  bearish: 'bg-red-500',
  neutral: 'bg-gray-500',
};

export function AgentCard({ agent, analysis, isActive, isThinking }: AgentCardProps) {
  const config = agentConfig[agent];
  const isSentinel = agent === 'sentinel';
  const sentinelAnalysis = analysis as SentinelAnalysis | null;

  return (
    <div 
      className={`
        relative rounded-xl border transition-all duration-300
        ${isActive ? 'border-[var(--text-accent)] ring-2 ring-[var(--text-accent)]/20' : 'border-[var(--border-color)]'}
        bg-[var(--bg-secondary)] p-5
        ${isActive ? `agent-glow-${agent}` : ''}
        card-hover
      `}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className={`text-2xl ${isActive ? 'animate-pulse' : ''}`}>
            {config.icon}
          </span>
          <div>
            <h3 className={`font-bold ${config.color}`}>
              {config.label}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {config.description}
            </p>
          </div>
        </div>
        
        {/* Status indicator */}
        {isActive && (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[var(--text-accent)] animate-pulse" />
            <span className="text-xs text-[var(--text-accent)]">
              {isThinking ? 'Thinking' : 'Analyzing'}
              <span className="thinking-dots" />
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      {analysis ? (
        <div className="space-y-4">
          {/* Stance & Confidence */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={`font-semibold uppercase ${stanceColors[analysis.stance]}`}>
                {isSentinel && sentinelAnalysis ? sentinelAnalysis.verdict : analysis.stance}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-[var(--text-tertiary)]">
                {Math.round(analysis.confidence)}%
              </span>
              <div className="w-24 h-2 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-700 ${stanceBgColors[analysis.stance]}`}
                  style={{ width: `${analysis.confidence}%` }}
                />
              </div>
            </div>
          </div>

          {/* Reasoning - Glass Box */}
          <div className={`rounded-lg p-4 ${config.bgColor}`}>
            <p className="text-sm italic text-[var(--text-secondary)] leading-relaxed">
              "{analysis.reasoning}"
            </p>
          </div>

          {/* Key Factors */}
          {analysis.key_factors.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)] mb-2 uppercase tracking-wide">
                Key Factors
              </p>
              <div className="flex flex-wrap gap-2">
                {analysis.key_factors.map((factor, i) => (
                  <span 
                    key={i}
                    className="px-2 py-1 text-xs rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]"
                  >
                    {factor}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Sentinel-specific: Risk metrics */}
          {isSentinel && sentinelAnalysis && (
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[var(--border-color)]">
              <div className="text-center">
                <p className="text-xs text-[var(--text-muted)]">Position</p>
                <p className="font-mono font-semibold text-[var(--text-primary)]">
                  {sentinelAnalysis.position_size.toFixed(1)}%
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-[var(--text-muted)]">Stop Loss</p>
                <p className="font-mono font-semibold text-[var(--text-primary)]">
                  {sentinelAnalysis.stop_loss.toFixed(1)}%
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-[var(--text-muted)]">R/R Ratio</p>
                <p className="font-mono font-semibold text-[var(--text-primary)]">
                  {sentinelAnalysis.risk_reward_ratio.toFixed(1)}x
                </p>
              </div>
            </div>
          )}

          {/* Sentinel warnings */}
          {isSentinel && sentinelAnalysis?.warnings && sentinelAnalysis.warnings.length > 0 && (
            <div className="bg-amber-500/10 rounded-lg p-3">
              <p className="text-xs font-medium text-amber-600 dark:text-amber-400 mb-1">
                ⚠️ Warnings
              </p>
              <ul className="text-xs text-amber-700 dark:text-amber-300 space-y-1">
                {sentinelAnalysis.warnings.map((warning, i) => (
                  <li key={i}>• {warning}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        /* Empty state */
        <div className="h-32 flex items-center justify-center">
          <p className="text-sm text-[var(--text-muted)]">
            {isActive ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-[var(--text-accent)] border-t-transparent rounded-full animate-spin" />
                Analyzing...
              </span>
            ) : (
              'Waiting...'
            )}
          </p>
        </div>
      )}
    </div>
  );
}
