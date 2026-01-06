export { WidgetWrapper } from './WidgetWrapper';
export { AgentWidget } from './AgentWidget';
export { ChartWidget } from './ChartWidget';
export { DataTableWidget } from './DataTableWidget';
export { MetricsWidget } from './MetricsWidget';
export { NewsWidget } from './NewsWidget';
export { ConsensusWidget } from './ConsensusWidget';
export { EstimatesWidget } from './EstimatesWidget';
export { InsiderWidget } from './InsiderWidget';
export { InstitutionalWidget } from './InstitutionalWidget';
export { EarningsCalendarWidget } from './EarningsCalendarWidget';
export { ShortInterestWidget } from './ShortInterestWidget';
export { MoversWidget } from './MoversWidget';
export { OptionsWidget } from './OptionsWidget';
export { EconomicCalendarWidget } from './EconomicCalendarWidget';
export { YieldCurveWidget } from './YieldCurveWidget';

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
  'estimates': {
    label: 'Analyst Estimates',
    icon: '🎯',
    description: 'Price targets and EPS estimates',
    defaultSize: { w: 1, h: 2 },
  },
  'insider': {
    label: 'Insider Trading',
    icon: '👔',
    description: 'Recent insider transactions',
    defaultSize: { w: 2, h: 2 },
  },
  'institutional': {
    label: 'Institutional Holdings',
    icon: '🏛️',
    description: 'Top institutional holders',
    defaultSize: { w: 2, h: 2 },
  },
  'earnings-calendar': {
    label: 'Earnings Calendar',
    icon: '📅',
    description: 'Upcoming earnings releases',
    defaultSize: { w: 2, h: 2 },
  },
  'short-interest': {
    label: 'Short Interest',
    icon: '📉',
    description: 'Short interest metrics',
    defaultSize: { w: 1, h: 2 },
  },
  'movers': {
    label: 'Market Movers',
    icon: '🔥',
    description: 'Top gainers and losers',
    defaultSize: { w: 1, h: 2 },
  },
  'options': {
    label: 'Options Chain',
    icon: '⚡',
    description: 'Options calls and puts',
    defaultSize: { w: 2, h: 2 },
  },
  'economic-calendar': {
    label: 'Economic Calendar',
    icon: '🌐',
    description: 'Economic events schedule',
    defaultSize: { w: 2, h: 2 },
  },
  'yield-curve': {
    label: 'Yield Curve',
    icon: '📊',
    description: 'Treasury yield curve',
    defaultSize: { w: 2, h: 2 },
  },
};
