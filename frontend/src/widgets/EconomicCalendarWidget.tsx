import { useEffect, useCallback, useState } from 'react';
import { WidgetWrapper } from './WidgetWrapper';
import { useDashboardStore } from '../store/dashboardStore';
import type { WidgetData } from '../store/types';

interface EconomicCalendarWidgetProps {
  widget: WidgetData;
}

interface EconomicEvent {
  event: string;
  country: string;
  date: string;
  actual: string;
  forecast: string;
  previous: string;
  impact: 'high' | 'medium' | 'low';
}

export function EconomicCalendarWidget({ widget }: EconomicCalendarWidgetProps) {
  const { updateWidgetData, updateWidgetLoading, updateWidgetError } = useDashboardStore();
  const [events, setEvents] = useState<EconomicEvent[]>([]);

  const fetchData = useCallback(async () => {
    updateWidgetLoading(widget.id, true);
    updateWidgetError(widget.id, null);

    try {
      const res = await fetch('http://localhost:8000/api/v1/economic-calendar');
      if (!res.ok) {
        throw new Error(`Failed to fetch economic calendar: ${res.status}`);
      }
      const data: EconomicEvent[] = await res.json();
      setEvents(data);
      updateWidgetData(widget.id, data);
    } catch (err) {
      updateWidgetError(widget.id, err instanceof Error ? err.message : 'Failed to fetch');
    } finally {
      updateWidgetLoading(widget.id, false);
    }
  }, [widget.id, updateWidgetData, updateWidgetLoading, updateWidgetError]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high':
        return 'bg-red-500';
      case 'medium':
        return 'bg-amber-500';
      default:
        return 'bg-gray-500';
    }
  };

  return (
    <WidgetWrapper widget={widget} onRefresh={fetchData}>
      <div className="space-y-2 max-h-80 overflow-y-auto">
        {events.map((event, i) => (
          <div
            key={i}
            className="p-2 rounded bg-[var(--bg-tertiary)] border-l-2"
            style={{ borderLeftColor: event.impact === 'high' ? '#ef4444' : event.impact === 'medium' ? '#f59e0b' : '#6b7280' }}
          >
            <div className="flex justify-between items-start mb-1">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--text-primary)] truncate">{event.event}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-[var(--text-muted)]">{event.country}</span>
                  <span className={`w-2 h-2 rounded-full ${getImpactColor(event.impact)}`} title={`${event.impact} impact`} />
                </div>
              </div>
              <span className="text-xs text-[var(--text-muted)] ml-2 whitespace-nowrap">{event.date}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs mt-2">
              <div>
                <span className="text-[var(--text-muted)]">Actual: </span>
                <span className="text-[var(--text-primary)]">{event.actual}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Forecast: </span>
                <span className="text-[var(--text-secondary)]">{event.forecast}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Previous: </span>
                <span className="text-[var(--text-secondary)]">{event.previous}</span>
              </div>
            </div>
          </div>
        ))}
        {events.length === 0 && !widget.loading && (
          <p className="text-sm text-[var(--text-muted)] text-center py-4">No upcoming economic events</p>
        )}
      </div>
    </WidgetWrapper>
  );
}
