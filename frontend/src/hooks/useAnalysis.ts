import { useState, useCallback } from 'react';
import type { 
  AnalysisState, 
  AgentName, 
  AgentAnalysis, 
  SentinelAnalysis, 
  ConsensusResult,
  AnalyzeResponse,
  Stance,
  RiskLevel
} from '../types';
import { api } from '../lib/api';

const initialState: AnalysisState = {
  status: 'idle',
  symbol: null,
  agents: {
    oracle: null,
    quant: null,
    pulse: null,
    sentinel: null,
  },
  activeAgent: null,
  consensus: null,
  error: null,
};

/**
 * Transform API response to UI-friendly format
 */
function transformResponse(response: AnalyzeResponse): {
  consensus: ConsensusResult;
  agents: AnalysisState['agents'];
} {
  const agentNames: AgentName[] = ['oracle', 'quant', 'pulse', 'sentinel'];
  const overallStance = response.stance as Stance;
  
  // Transform agent stances to AgentAnalysis format
  const agents: AnalysisState['agents'] = {
    oracle: null,
    quant: null,
    pulse: null,
    sentinel: null,
  };

  // Find dissenting agents (those with different stance from consensus)
  const dissenting: ConsensusResult['dissenting_agents'] = [];

  // Process oracle, quant, pulse from agent_stances
  for (const name of ['oracle', 'quant', 'pulse'] as AgentName[]) {
    const stanceData = response.agent_stances[name];
    if (stanceData) {
      const analysis: AgentAnalysis = {
        agent_name: name,
        stance: stanceData.stance as Stance,
        confidence: stanceData.confidence,
        reasoning: stanceData.reasoning,
        key_factors: stanceData.key_factors || [],
      };
      agents[name] = analysis;

      // Check if dissenting
      if (stanceData.stance !== overallStance) {
        dissenting.push({
          agent: name,
          stance: stanceData.stance as Stance,
          confidence: stanceData.confidence,
        });
      }
    }
  }

  // Build sentinel from risk fields (sentinel is not in agent_stances)
  const sentinelStance: Stance = response.risk_approved ? 'bullish' : 'bearish';
  const sentinelAnalysis: SentinelAnalysis = {
    agent_name: 'sentinel',
    stance: sentinelStance,
    confidence: response.risk_approved ? 80 : 40,
    reasoning: response.risk_approved 
      ? `Risk approved. Position size: ${response.position_size_pct.toFixed(1)}%. Risk level: ${response.risk_level}.`
      : `VETO: Risk assessment not approved. Risk level: ${response.risk_level}.`,
    key_factors: response.risk_approved 
      ? [`Position: ${response.position_size_pct.toFixed(1)}%`, `Risk: ${response.risk_level}`]
      : [`Risk level: ${response.risk_level}`, 'Trade not recommended'],
    verdict: response.risk_approved ? 'approved' : 'veto',
    position_size: response.position_size_pct,
    stop_loss: 7.5,
    risk_reward_ratio: 2.0,
    warnings: response.risk_approved ? [] : ['Risk assessment failed'],
  };
  agents.sentinel = sentinelAnalysis;

  const consensus: ConsensusResult = {
    symbol: response.symbol,
    consensus_stance: overallStance,
    consensus_confidence: response.confidence,
    recommended_action: response.suggested_action,
    glass_box_summary: response.glass_box_summary,
    risk_approved: response.risk_approved,
    risk_level: response.risk_level as RiskLevel,
    position_size_pct: response.position_size_pct,
    execution_time_seconds: response.execution_time_seconds,
    dissenting_agents: dissenting,
  };

  return { consensus, agents };
}

/**
 * Hook for managing analysis state
 */
export function useAnalysis() {
  const [state, setState] = useState<AnalysisState>(initialState);

  /**
   * Start full analysis
   */
  const analyze = useCallback(async (symbol: string) => {
    setState({
      ...initialState,
      status: 'loading',
      symbol: symbol.toUpperCase(),
    });

    try {
      const response = await api.analyze(symbol);
      const { consensus, agents } = transformResponse(response);
      
      setState(prev => ({
        ...prev,
        status: 'complete',
        consensus,
        agents,
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        status: 'error',
        error: err instanceof Error ? err.message : 'Analysis failed',
      }));
    }
  }, []);

  /**
   * Reset to initial state
   */
  const reset = useCallback(() => {
    setState(initialState);
  }, []);

  return {
    ...state,
    analyze,
    reset,
  };
}
