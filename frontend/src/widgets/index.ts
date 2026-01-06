export { WidgetWrapper } from './WidgetWrapper';
export { AgentWidget } from './AgentWidget';
export { ChartWidget } from './ChartWidget';
export { DataTableWidget } from './DataTableWidget';
export { MetricsWidget } from './MetricsWidget';
export { NewsWidget } from './NewsWidget';
export { ConsensusWidget } from './ConsensusWidget';

import type { WidgetType } from '../store/types';

export const widgetRegistry: Record<WidgetType, {
  label: string;
  icon: string;
  description: string;
  defaultSize: { w: number; h: number };
}> = {
  'agent-analysis': {
    label: 'Agent Analysis',
    icon: '🤖',
    description: 'Individual AI agent analysis',
    defaultSize: { w: 1, h: 2 },
  },
  'price-chart': {
    label: 'Price Chart',
    icon: '📈',
    description: 'Historical price chart',
    defaultSize: { w: 2, h: 2 },
  },
  'data-table': {
    label: 'Data Table',
    icon: '📊',
    description: 'Financial data table',
    defaultSize: { w: 2, h: 2 },
  },
  'news-feed': {
    label: 'News Feed',
    icon: '📰',
    description: 'Latest news and sentiment',
    defaultSize: { w: 1, h: 2 },
  },
  'metrics': {
    label: 'Key Metrics',
    icon: '📋',
    description: 'Financial metrics overview',
    defaultSize: { w: 1, h: 2 },
  },
  'consensus': {
    label: 'Consensus',
    icon: '🎯',
    description: 'Multi-agent consensus view',
    defaultSize: { w: 3, h: 2 },
  },
};
