# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Archon is a multi-agent AI trading intelligence platform built on OpenBB. It provides transparent, "glass-box" analysis through four specialized agents that reach consensus on trading decisions.

**Key Features:**
- Multi-agent analysis (Oracle, Quant, Pulse, Sentinel)
- React dashboard with draggable widgets
- AI Copilot chat sidebar with SSE streaming
- Artifact generation and pinning to dashboard

## Development Commands

```bash
# Install dependencies (uses Poetry)
pip install -e .

# Run linting
ruff check src/

# Run tests
pytest

# Run single test file
pytest tests/test_specific.py

# Run specific test
pytest tests/test_specific.py::test_function_name

# Format code
ruff format src/
```

## Running the Application

```bash
# Backend - CLI analysis
archon NVDA

# Backend - Start API server (default port 8000)
cd archon && source .venv/bin/activate && python -m archon.cli serve

# Frontend - Start dev server (port 5173)
cd archon/frontend && npm run dev

# Frontend - Build for production
cd archon/frontend && npm run build
```

## Architecture

### Multi-Agent System

Four specialized agents analyze in parallel, orchestrated by `ConsensusEngine`:

- **SENTINEL** (`agents/sentinel.py`): Risk management with VETO power. Can block trades deemed too risky.
- **ORACLE** (`agents/oracle.py`): Fundamentals & macro analysis (earnings, valuation, financial health)
- **QUANT** (`agents/quant.py`): Technical analysis (RSI, MACD, Bollinger Bands, price patterns)
- **PULSE** (`agents/pulse.py`): Sentiment & news analysis (news sentiment, insider trading, catalysts)

### Core Components

```
src/archon/
├── core/
│   ├── engine.py      # ConsensusEngine - orchestrates agents, builds weighted consensus
│   ├── models.py      # Pydantic models: AgentThought, RiskAssessment, Consensus, AnalysisResult
│   ├── config.py      # Settings via env vars (ARCHON_LLM_PROVIDER, ARCHON_*_API_KEY)
│   └── llm.py         # LLM client abstraction (Anthropic/OpenAI)
├── agents/
│   └── base.py        # BaseAgent abstract class with OpenBB data fetching
├── api/
│   ├── app.py         # FastAPI application factory
│   └── routes.py      # REST and WebSocket endpoints
└── cli.py             # CLI entry point using Rich for output
```

### Key Abstractions

**BaseAgent** (`agents/base.py`):
- All agents inherit from this class
- Defines `get_data_requirements()` for OpenBB data types needed
- Provides `fetch_data()` and `format_data_for_prompt()` utilities
- Subclasses implement `analyze(symbol)` returning `AgentThought`

**ConsensusEngine** (`core/engine.py`):
- Runs all agents in parallel via `asyncio.gather()`
- SENTINEL veto overrides all other agents if risk is extreme
- Weighted voting: agent stances weighted by confidence scores
- Generates human-readable "glass box" summary

**Data Models** (`core/models.py`):
- `AgentThought`: Agent output with stance (BULLISH/BEARISH/NEUTRAL), confidence (0-100), reasoning
- `RiskAssessment`: SENTINEL's verdict with position_size_pct, stop_loss_pct, risk_level
- `Consensus`: Final decision with all agent thoughts, dissenting opinions, suggested_action

### Data Flow

```
User Request → ConsensusEngine.analyze(symbol)
  ├─ [Parallel] Each agent:
  │     OpenBB data fetch → LLM analysis → AgentThought
  ├─ Extract RiskAssessment from SENTINEL
  ├─ Build weighted consensus (check veto first)
  ├─ Generate suggested action based on stance/confidence/risk
  └─ Return AnalysisResult with glass_box_summary
```

### API Endpoints

- `POST /api/v1/analyze` - REST analysis
- `GET /api/v1/analyze/{symbol}` - GET variant
- `WebSocket /api/v1/ws/analyze/{symbol}` - Streaming with real-time agent updates
- `GET /api/v1/health` - Health check
- `GET /api/v1/agents.json` - Agent metadata for AI protocol
- `POST /api/v1/query` - SSE streaming chat with widget context

### Frontend Architecture

```
frontend/src/
├── components/
│   ├── Dashboard.tsx      # Main grid layout with react-grid-layout
│   └── ChatSidebar.tsx    # AI Copilot chat with SSE streaming
├── store/
│   ├── dashboardStore.ts  # Zustand store for widgets, layouts, global ticker
│   ├── chatStore.ts       # Zustand store for chat messages, artifacts
│   └── types.ts           # TypeScript types for widgets, chat, artifacts
├── widgets/
│   ├── WidgetWrapper.tsx  # Base wrapper with drag handle, settings
│   ├── AgentWidget.tsx    # Individual agent analysis display
│   ├── ChartWidget.tsx    # Price chart using Recharts
│   ├── MetricsWidget.tsx  # Key financial metrics grid
│   ├── NewsWidget.tsx     # News feed with sentiment
│   ├── ConsensusWidget.tsx# Multi-agent consensus display
│   └── index.ts           # Widget registry with metadata
├── hooks/
│   ├── useTheme.ts        # Dark/light theme toggle
│   └── useAnalysis.ts     # Analysis state management
├── lib/
│   └── api.ts             # API client (health, analyze)
└── App.tsx                # Main app with header, dashboard, chat sidebar
```

### Key Frontend Patterns

**Widget System:**
- Widgets are stored in `dashboardStore` with `WidgetData` type
- Each widget has parameters (some linked to global ticker), data, loading/error states
- `addWidgetFromArtifact()` creates widgets from AI-generated artifacts
- Layouts managed by react-grid-layout with edit mode toggle

**AI Copilot Chat:**
- SSE streaming via `POST /api/v1/query`
- Widget data is sent as context so AI can reference dashboard data
- Artifacts (tables, charts) can be pinned to dashboard
- Reasoning steps shown inline during response generation

**State Management:**
- Zustand stores for dashboard and chat state
- `getContextForAI()` collects widget data for AI context
- Global ticker syncs across all linked widgets

## Configuration

Environment variables (or `.env` file):
- `ARCHON_LLM_PROVIDER`: "anthropic" or "openai"
- `ARCHON_ANTHROPIC_API_KEY` / `ARCHON_OPENAI_API_KEY`
- `ARCHON_OPENBB_PAT`: OpenBB Personal Access Token for premium data

## Code Style

**Backend (Python):**
- Line length: 100 characters
- Ruff for linting with rules: E, F, I, W (ignores E501)
- Python 3.10+ required
- Async/await patterns throughout
- Pydantic models for all data structures

**Frontend (TypeScript/React):**
- React 18 with TypeScript
- Vite for bundling
- Tailwind CSS v4 (`@import "tailwindcss"` syntax)
- Zustand for state management
- react-grid-layout v1.4.4 for draggable widgets
- Recharts for charts
- CSS variables for theming (see `index.css`)

## Important Implementation Notes

**AI Copilot Widget Context:**
- The `/api/v1/query` endpoint receives widget data from frontend
- System prompt explicitly tells LLM to use DASHBOARD WIDGET DATA for price questions
- Widget data is formatted with `LATEST PRICE: $X.XX` for clarity
- Analysis data from agents is secondary context

**Price Chart Widget:**
- Uses mock data via `generateMockPriceData()` when API unavailable
- Data stored in dashboardStore via `updateWidgetData()`
- Last data point used for current price display

**Artifacts:**
- Generated by backend when analysis runs successfully
- Types: table, chart, text
- Can be pinned to dashboard via `addWidgetFromArtifact()`
- Expandable preview in chat with actual data rendering
