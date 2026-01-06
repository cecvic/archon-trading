// Agent types
export type AgentName = 'oracle' | 'quant' | 'pulse' | 'sentinel';
export type Stance = 'bullish' | 'bearish' | 'neutral';
export type RiskLevel = 'low' | 'moderate' | 'high' | 'extreme';

// Agent stance from API
export interface AgentStance {
  stance: Stance;
  confidence: number;
  reasoning: string;
  key_factors: string[];
  raw_data?: Record<string, unknown>;
}

// Full agent analysis (for UI display)
export interface AgentAnalysis {
  agent_name: AgentName;
  stance: Stance;
  confidence: number;
  reasoning: string;
  key_factors: string[];
}

// Sentinel-specific (for UI display)
export interface SentinelAnalysis extends AgentAnalysis {
  verdict: 'approved' | 'caution' | 'veto';
  position_size: number;
  stop_loss: number;
  risk_reward_ratio: number;
  warnings: string[];
}

// API Response from /api/v1/analyze/{symbol}
export interface AnalyzeResponse {
  symbol: string;
  stance: string;
  confidence: number;
  suggested_action: string;
  glass_box_summary: string;
  execution_time_seconds: number;
  providers_used: string[];
  risk_approved: boolean;
  risk_level: string;
  position_size_pct: number;
  agent_stances: Record<string, AgentStance>;
}

// Consensus result (transformed for UI)
export interface ConsensusResult {
  symbol: string;
  consensus_stance: Stance;
  consensus_confidence: number;
  recommended_action: string;
  glass_box_summary: string;
  risk_approved: boolean;
  risk_level: RiskLevel;
  position_size_pct: number;
  execution_time_seconds: number;
  dissenting_agents: Array<{
    agent: AgentName;
    stance: Stance;
    confidence: number;
  }>;
}

// API response types
export interface HealthResponse {
  status: string;
  service: string;
}

// UI state types
export interface AnalysisState {
  status: 'idle' | 'loading' | 'streaming' | 'complete' | 'error';
  symbol: string | null;
  agents: {
    oracle: AgentAnalysis | null;
    quant: AgentAnalysis | null;
    pulse: AgentAnalysis | null;
    sentinel: SentinelAnalysis | null;
  };
  activeAgent: AgentName | null;
  consensus: ConsensusResult | null;
  error: string | null;
}

// Theme
export type Theme = 'light' | 'dark';
