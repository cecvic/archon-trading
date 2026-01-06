import type { Layout } from 'react-grid-layout';

export type WidgetType =
  | 'agent-analysis'
  | 'price-chart'
  | 'data-table'
  | 'news-feed'
  | 'metrics'
  | 'consensus'
  | 'estimates'
  | 'insider'
  | 'institutional'
  | 'earnings-calendar'
  | 'short-interest'
  | 'movers'
  | 'options'
  | 'economic-calendar'
  | 'yield-curve';

export interface WidgetParameter {
  name: string;
  type: 'string' | 'number' | 'date' | 'select';
  value: string | number;
  options?: string[];
  linked?: boolean;
}

export interface WidgetData {
  id: string;
  type: WidgetType;
  title: string;
  description?: string;
  parameters: Record<string, WidgetParameter>;
  data: unknown;
  loading: boolean;
  error: string | null;
  lastUpdated: string | null;
}

export interface WidgetLayout extends Layout {
  i: string;
}

export interface DashboardState {
  widgets: Record<string, WidgetData>;
  layouts: WidgetLayout[];
  globalTicker: string;
  isEditMode: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  artifacts?: ChatArtifact[];
  reasoning?: ReasoningStep[];
  citations?: Citation[];
  isStreaming?: boolean;
}

export interface ReasoningStep {
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  message: string;
  details?: Record<string, unknown>;
}

export interface Citation {
  widgetId: string;
  widgetTitle: string;
  parameters: Record<string, unknown>;
}

export interface ChatArtifact {
  id: string;
  type: 'table' | 'chart' | 'text';
  name: string;
  description?: string;
  data: unknown;
  pinned?: boolean;
}

export interface ChatState {
  messages: ChatMessage[];
  isOpen: boolean;
  isLoading: boolean;
  activeWidgetIds: string[];
}

export type StoreState = DashboardState & ChatState;
