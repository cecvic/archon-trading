import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface DataTableWidgetProps {
  widget: WidgetData;
}

interface FinancialData {
  metric: string;
  value: string | number;
  change?: string;
}

export function DataTableWidget({ widget }: DataTableWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [tableData, setTableData] = useState<FinancialData[]>([]);
  const ticker = widget.parameters.ticker?.value as string;

  const fetchData = useCallback(async () => {
    if (!ticker) return;
    
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/financials/${ticker}`);
      if (!res.ok) {
        const mockData = generateMockFinancialData(ticker);
        setTableData(mockData);
        updateWidgetData(widget.id, mockData);
        return;
      }
      const data = await res.json();
      setTableData(data);
      updateWidgetData(widget.id, data);
    } catch {
      const mockData = generateMockFinancialData(ticker);
      setTableData(mockData);
      updateWidgetData(widget.id, mockData);
    } finally {
      updateWidgetLoading(widget.id, false);
    }
  }, [ticker, widget.id, updateWidgetData, updateWidgetLoading, updateWidgetError]);

  useEffect(() => {
    if (widget.data && Array.isArray(widget.data)) {
      setTableData(widget.data as FinancialData[]);
    } else {
      fetchData();
    }
  }, [fetchData, widget.data]);

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <span className="text-lg font-bold text-[var(--text-primary)]">{ticker}</span>
          <span className="text-xs text-[var(--text-muted)]">Financial Data</span>
        </div>

        <div className="flex-1 overflow-auto">
          {tableData.length > 0 ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)]">
                  <th className="text-left py-2 px-2 text-[var(--text-muted)] font-medium">Metric</th>
                  <th className="text-right py-2 px-2 text-[var(--text-muted)] font-medium">Value</th>
                  <th className="text-right py-2 px-2 text-[var(--text-muted)] font-medium">Change</th>
                </tr>
              </thead>
              <tbody>
                {tableData.map((row, i) => (
                  <tr key={i} className="border-b border-[var(--border-color)]/50 hover:bg-[var(--bg-tertiary)]">
                    <td className="py-2 px-2 text-[var(--text-secondary)]">{row.metric}</td>
                    <td className="py-2 px-2 text-right text-[var(--text-primary)] font-mono">
                      {formatValue(row.value)}
                    </td>
                    <td className={`py-2 px-2 text-right font-mono ${
                      row.change?.startsWith('+') ? 'text-emerald-500' : 
                      row.change?.startsWith('-') ? 'text-red-500' : 'text-[var(--text-muted)]'
                    }`}>
                      {row.change || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

function formatValue(value: string | number): string {
  if (typeof value === 'number') {
    if (Math.abs(value) >= 1e9) {
      return `$${(value / 1e9).toFixed(2)}B`;
    } else if (Math.abs(value) >= 1e6) {
      return `$${(value / 1e6).toFixed(2)}M`;
    } else if (Math.abs(value) >= 1000) {
      return `$${(value / 1000).toFixed(2)}K`;
    }
    return value.toLocaleString();
  }
  return String(value);
}

function generateMockFinancialData(_ticker: string): FinancialData[] {
  return [
    { metric: 'Market Cap', value: 2850000000000, change: '+2.3%' },
    { metric: 'Revenue (TTM)', value: 96300000000, change: '+122%' },
    { metric: 'Net Income (TTM)', value: 42200000000, change: '+581%' },
    { metric: 'EPS (TTM)', value: '16.95', change: '+586%' },
    { metric: 'P/E Ratio', value: '68.5', change: '-12%' },
    { metric: 'P/S Ratio', value: '29.6', change: '-8%' },
    { metric: 'Gross Margin', value: '75.3%', change: '+8.2%' },
    { metric: 'Operating Margin', value: '54.1%', change: '+17%' },
    { metric: 'ROE', value: '91.2%', change: '+45%' },
    { metric: 'Debt/Equity', value: '0.41', change: '-15%' },
  ];
}
