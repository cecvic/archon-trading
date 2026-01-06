import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface NewsWidgetProps {
  widget: WidgetData;
}

interface NewsItem {
  id: string;
  title: string;
  source: string;
  timestamp: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  url?: string;
}

const sentimentConfig = {
  positive: { color: 'text-emerald-500', bg: 'bg-emerald-500/10', icon: '📈' },
  negative: { color: 'text-red-500', bg: 'bg-red-500/10', icon: '📉' },
  neutral: { color: 'text-gray-500', bg: 'bg-gray-500/10', icon: '➡️' },
};

export function NewsWidget({ widget }: NewsWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [news, setNews] = useState<NewsItem[]>([]);
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;
    
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const mockNews: NewsItem[] = [
        {
          id: '1',
          title: `${ticker} Reports Strong Q4 Earnings, Beats Expectations`,
          source: 'Reuters',
          timestamp: new Date(Date.now() - 3600000).toISOString(),
          sentiment: 'positive',
        },
        {
          id: '2',
          title: `Analysts Upgrade ${ticker} Price Target Amid AI Boom`,
          source: 'Bloomberg',
          timestamp: new Date(Date.now() - 7200000).toISOString(),
          sentiment: 'positive',
        },
        {
          id: '3',
          title: `${ticker} Faces Regulatory Scrutiny in EU Markets`,
          source: 'Financial Times',
          timestamp: new Date(Date.now() - 10800000).toISOString(),
          sentiment: 'negative',
        },
        {
          id: '4',
          title: `Market Watch: ${ticker} Trading Sideways Ahead of Fed Decision`,
          source: 'CNBC',
          timestamp: new Date(Date.now() - 14400000).toISOString(),
          sentiment: 'neutral',
        },
      ];
      
      setNews(mockNews);
      updateWidgetData(widget.id, mockNews);
    } catch (err) {
      updateWidgetError(widget.id, err instanceof Error ? err.message : 'Failed to fetch');
    } finally {
      updateWidgetLoading(widget.id, false);
    }
  }, [ticker, widget.id, updateWidgetData, updateWidgetLoading, updateWidgetError]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const formatTime = (timestamp: string) => {
    const diff = Date.now() - new Date(timestamp).getTime();
    const hours = Math.floor(diff / 3600000);
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="space-y-2">
        {news.map((item) => {
          const config = sentimentConfig[item.sentiment];
          return (
            <div 
              key={item.id} 
              className="p-2 rounded-lg bg-[var(--bg-tertiary)] hover:bg-[var(--bg-primary)] transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-2">
                <span className={`text-xs px-1.5 py-0.5 rounded ${config.bg} ${config.color}`}>
                  {config.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[var(--text-primary)] line-clamp-2 leading-tight">
                    {item.title}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-[var(--text-muted)]">{item.source}</span>
                    <span className="text-xs text-[var(--text-muted)]">•</span>
                    <span className="text-xs text-[var(--text-muted)]">{formatTime(item.timestamp)}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </WidgetWrapper>
  );
}
