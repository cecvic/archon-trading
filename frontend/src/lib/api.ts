import type { AnalyzeResponse, HealthResponse } from '../types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * Archon API Client
 */
export const api = {
  /**
   * Health check
   */
  async health(): Promise<HealthResponse> {
    const res = await fetch(`${API_BASE}/api/v1/health`);
    if (!res.ok) throw new Error('API not available');
    return res.json();
  },

  /**
   * Full analysis
   */
  async analyze(symbol: string): Promise<AnalyzeResponse> {
    const res = await fetch(`${API_BASE}/api/v1/analyze/${symbol.toUpperCase()}`);
    if (!res.ok) {
      const error = await res.json().catch(() => ({ detail: 'Analysis failed' }));
      throw new Error(error.detail || 'Analysis failed');
    }
    return res.json();
  },
};
