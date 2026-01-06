# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Archon is a multi-agent AI trading intelligence platform built on OpenBB. It provides transparent, "glass-box" analysis through four specialized agents that reach consensus on trading decisions.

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
# CLI analysis
archon NVDA

# Start API server (default port 8000)
archon-serve
archon serve --port 8080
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

## Configuration

Environment variables (or `.env` file):
- `ARCHON_LLM_PROVIDER`: "anthropic" or "openai"
- `ARCHON_ANTHROPIC_API_KEY` / `ARCHON_OPENAI_API_KEY`
- `ARCHON_OPENBB_PAT`: OpenBB Personal Access Token for premium data

## Code Style

- Line length: 100 characters
- Ruff for linting with rules: E, F, I, W (ignores E501)
- Python 3.10+ required
- Async/await patterns throughout
- Pydantic models for all data structures
