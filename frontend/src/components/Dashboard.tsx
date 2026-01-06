import { useState, useCallback } from 'react';
import GridLayout, { WidthProvider } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { useDashboardStore } from '../store/dashboardStore';
import {
  AgentWidget,
  ChartWidget,
  DataTableWidget,
  MetricsWidget,
  NewsWidget,
  ConsensusWidget,
  EstimatesWidget,
  InsiderWidget,
  InstitutionalWidget,
  EarningsCalendarWidget,
  ShortInterestWidget,
  MoversWidget,
  OptionsWidget,
  EconomicCalendarWidget,
  YieldCurveWidget,
  widgetRegistry
} from '../widgets';
import type { WidgetData, WidgetType, WidgetLayout } from '../store/types';

const ResponsiveGridLayout = WidthProvider(GridLayout);

export function Dashboard() {
  const { 
    widgets, 
    layouts, 
    globalTicker,
    isEditMode, 
    updateLayouts, 
    addWidget,
    setGlobalTicker,
    toggleEditMode,
  } = useDashboardStore();

  const [showAddMenu, setShowAddMenu] = useState(false);

  const handleLayoutChange = useCallback((newLayouts: WidgetLayout[]) => {
    updateLayouts(newLayouts);
  }, [updateLayouts]);

  const handleAddWidget = (type: WidgetType) => {
    const config = widgetRegistry[type];
    addWidget(type, config.label);
    setShowAddMenu(false);
  };

  const renderWidget = (widget: WidgetData) => {
    switch (widget.type) {
      case 'agent-analysis':
        return <AgentWidget widget={widget} />;
      case 'price-chart':
        return <ChartWidget widget={widget} />;
      case 'data-table':
        return <DataTableWidget widget={widget} />;
      case 'metrics':
        return <MetricsWidget widget={widget} />;
      case 'news-feed':
        return <NewsWidget widget={widget} />;
      case 'consensus':
        return <ConsensusWidget widget={widget} />;
      case 'estimates':
        return <EstimatesWidget widget={widget} />;
      case 'insider':
        return <InsiderWidget widget={widget} />;
      case 'institutional':
        return <InstitutionalWidget widget={widget} />;
      case 'earnings-calendar':
        return <EarningsCalendarWidget widget={widget} />;
      case 'short-interest':
        return <ShortInterestWidget widget={widget} />;
      case 'movers':
        return <MoversWidget widget={widget} />;
      case 'options':
        return <OptionsWidget widget={widget} />;
      case 'economic-calendar':
        return <EconomicCalendarWidget widget={widget} />;
      case 'yield-curve':
        return <YieldCurveWidget widget={widget} />;
      default:
        return <div className="p-4 text-[var(--text-muted)]">Unknown widget type: {widget.type}</div>;
    }
  };

  const widgetList = Object.values(widgets);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-[var(--text-muted)]">Ticker:</label>
            <input
              type="text"
              value={globalTicker}
              onChange={(e) => setGlobalTicker(e.target.value.toUpperCase())}
              className="w-24 px-2 py-1 text-sm font-mono font-bold rounded bg-[var(--bg-tertiary)] border border-[var(--border-color)] text-[var(--text-primary)] uppercase"
              placeholder="NVDA"
            />
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            {widgetList.length} widget{widgetList.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              onClick={() => setShowAddMenu(!showAddMenu)}
              className="flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] hover:opacity-90 transition-opacity"
            >
              <PlusIcon />
              Add Widget
            </button>

            {showAddMenu && (
              <div className="absolute right-0 mt-1 w-56 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] shadow-lg z-50">
                <div className="p-2">
                  <p className="text-xs text-[var(--text-muted)] uppercase mb-2 px-2">Add Widget</p>
                  {(Object.entries(widgetRegistry) as [WidgetType, typeof widgetRegistry[WidgetType]][]).map(([type, config]) => (
                    <button
                      key={type}
                      onClick={() => handleAddWidget(type)}
                      className="w-full flex items-center gap-2 px-2 py-2 rounded hover:bg-[var(--bg-tertiary)] text-left transition-colors"
                    >
                      <span>{config.icon}</span>
                      <div>
                        <p className="text-sm text-[var(--text-primary)]">{config.label}</p>
                        <p className="text-xs text-[var(--text-muted)]">{config.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={toggleEditMode}
            className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
              isEditMode 
                ? 'bg-amber-500/20 text-amber-500 border border-amber-500/50' 
                : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]'
            }`}
          >
            {isEditMode ? '✓ Done Editing' : '✎ Edit Layout'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 bg-[var(--bg-primary)]">
        {widgetList.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <span className="text-6xl mb-4 block">📊</span>
              <h3 className="text-lg font-medium text-[var(--text-primary)] mb-2">
                No widgets yet
              </h3>
              <p className="text-sm text-[var(--text-muted)] mb-4">
                Add widgets to build your trading dashboard
              </p>
              <button
                onClick={() => setShowAddMenu(true)}
                className="px-4 py-2 rounded-lg bg-[var(--button-primary-bg)] text-[var(--button-primary-text)]"
              >
                Add Your First Widget
              </button>
            </div>
          </div>
        ) : (
          <ResponsiveGridLayout
            className="layout"
            layout={layouts}
            cols={3}
            rowHeight={200}
            onLayoutChange={handleLayoutChange}
            isDraggable={isEditMode}
            isResizable={isEditMode}
            draggableHandle=".widget-drag-handle"
            margin={[12, 12]}
          >
            {widgetList.map((widget) => (
              <div key={widget.id} className={isEditMode ? 'ring-2 ring-amber-500/30 rounded-lg' : ''}>
                {renderWidget(widget)}
              </div>
            ))}
          </ResponsiveGridLayout>
        )}
      </div>
    </div>
  );
}

function PlusIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
  );
}
