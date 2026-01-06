import { useEffect, useCallback, useState } from 'react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface ChartWidgetProps {
  widget: WidgetData;
}

interface PriceData {
  date: string;
  close: number;
  high: number;
  low: number;
  volume: number;
}

export function ChartWidget({ widget }: ChartWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [chartData, setChartData] = useState<PriceData[]>([]);
  const ticker = widget.parameters.ticker?.value as string;
  const period = widget.parameters.period?.value as string || '1M';

  const fetchData = useCallback(async () => {
    if (!ticker) return;
    
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/price/${ticker}?period=${period}`);
      if (!res.ok) {
        const mockData = generateMockPriceData(30);
        setChartData(mockData);
        updateWidgetData(widget.id, mockData);
        return;
      }
      const data = await res.json();
      setChartData(data);
      updateWidgetData(widget.id, data);
    } catch {
      const mockData = generateMockPriceData(30);
      setChartData(mockData);
      updateWidgetData(widget.id, mockData);
    } finally {
      updateWidgetLoading(widget.id, false);
    }
  }, [ticker, period, widget.id, updateWidgetData, updateWidgetLoading, updateWidgetError]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const priceChange = chartData.length >= 2 
    ? ((chartData[chartData.length - 1].close - chartData[0].close) / chartData[0].close * 100)
    : 0;
  const isPositive = priceChange >= 0;

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <div>
            <span className="text-lg font-bold text-[var(--text-primary)]">{ticker}</span>
            {chartData.length > 0 && (
              <span className="ml-2 text-sm text-[var(--text-secondary)]">
                ${chartData[chartData.length - 1]?.close.toFixed(2)}
              </span>
            )}
          </div>
          <span className={`text-sm font-medium ${isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
            {isPositive ? '+' : ''}{priceChange.toFixed(2)}%
          </span>
        </div>

        <div className="flex-1 min-h-0">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                <defs>
                  <linearGradient id={`gradient-${widget.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={isPositive ? '#10b981' : '#ef4444'} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={isPositive ? '#10b981' : '#ef4444'} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                />
                <YAxis 
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${v}`}
                  width={50}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(v) => new Date(v).toLocaleDateString()}
                  formatter={(value) => [`$${Number(value).toFixed(2)}`, 'Price']}
                />
                <Area
                  type="monotone"
                  dataKey="close"
                  stroke={isPositive ? '#10b981' : '#ef4444'}
                  strokeWidth={2}
                  fill={`url(#gradient-${widget.id})`}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-[var(--text-muted)]">
              No data available
            </div>
          )}
        </div>
      </div>
    </WidgetWrapper>
  );
}

function generateMockPriceData(days: number): PriceData[] {
  const data: PriceData[] = [];
  let price = 150 + Math.random() * 50;
  const now = new Date();

  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    
    const change = (Math.random() - 0.48) * 5;
    price = Math.max(50, price + change);
    
    data.push({
      date: date.toISOString().split('T')[0],
      close: price,
      high: price + Math.random() * 3,
      low: price - Math.random() * 3,
      volume: Math.floor(Math.random() * 10000000),
    });
  }

  return data;
}
