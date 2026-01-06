from __future__ import annotations
import asyncio
import json
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException, Request
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel

from archon.core.config import ArchonConfig
from archon.core.engine import ConsensusEngine
from archon.core.models import AnalysisResult, Stance
from archon.core.llm import LLMClient


router = APIRouter()


class AnalyzeRequest(BaseModel):
    symbol: str
    include_raw_data: bool = False


class AnalyzeResponse(BaseModel):
    symbol: str
    stance: str
    confidence: float
    suggested_action: str
    glass_box_summary: str
    execution_time_seconds: float
    providers_used: list[str]
    risk_approved: bool
    risk_level: str
    position_size_pct: float
    agent_stances: dict[str, dict[str, Any]]


def result_to_response(result: AnalysisResult, include_raw: bool = False) -> AnalyzeResponse:
    consensus = result.consensus
    agent_stances = {}

    for thought in consensus.agent_thoughts:
        agent_stances[thought.agent_type.value] = {
            "stance": thought.stance.value,
            "confidence": thought.confidence,
            "reasoning": thought.reasoning[:500],
            "key_factors": thought.key_factors,
        }
        if include_raw:
            agent_stances[thought.agent_type.value]["raw_data"] = thought.raw_data

    return AnalyzeResponse(
        symbol=result.symbol,
        stance=consensus.overall_stance.value,
        confidence=consensus.overall_confidence,
        suggested_action=consensus.suggested_action,
        glass_box_summary=result.glass_box_summary,
        execution_time_seconds=result.execution_time_seconds,
        providers_used=result.providers_used,
        risk_approved=consensus.risk_assessment.approved,
        risk_level=consensus.risk_assessment.risk_level.value,
        position_size_pct=consensus.risk_assessment.position_size_pct,
        agent_stances=agent_stances,
    )


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_symbol(request: AnalyzeRequest) -> AnalyzeResponse:
    try:
        config = ArchonConfig()
        engine = ConsensusEngine(config)
        result = await engine.analyze(request.symbol.upper())
        return result_to_response(result, request.include_raw_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/analyze/{symbol}", response_model=AnalyzeResponse)
async def analyze_symbol_get(symbol: str, include_raw_data: bool = False) -> AnalyzeResponse:
    try:
        config = ArchonConfig()
        engine = ConsensusEngine(config)
        result = await engine.analyze(symbol.upper())
        return result_to_response(result, include_raw_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.websocket("/ws/analyze/{symbol}")
async def websocket_analyze(websocket: WebSocket, symbol: str):
    await websocket.accept()

    try:
        await websocket.send_json(
            {
                "type": "status",
                "message": f"Starting analysis for {symbol.upper()}",
            }
        )

        config = ArchonConfig()
        engine = ConsensusEngine(config)

        await websocket.send_json(
            {
                "type": "status",
                "message": "Agents analyzing in parallel...",
                "agents": ["ORACLE", "QUANT", "PULSE", "SENTINEL"],
            }
        )

        result = await engine.analyze(symbol.upper())

        for thought in result.consensus.agent_thoughts:
            await websocket.send_json(
                {
                    "type": "agent_thought",
                    "agent": thought.agent_type.value.upper(),
                    "stance": thought.stance.value,
                    "confidence": thought.confidence,
                    "reasoning": thought.reasoning,
                    "key_factors": thought.key_factors,
                }
            )
            await asyncio.sleep(0.1)

        risk = result.consensus.risk_assessment
        await websocket.send_json(
            {
                "type": "risk_assessment",
                "approved": risk.approved,
                "veto_reason": risk.veto_reason,
                "risk_level": risk.risk_level.value,
                "position_size_pct": risk.position_size_pct,
                "stop_loss_pct": risk.stop_loss_pct,
            }
        )

        await websocket.send_json(
            {
                "type": "consensus",
                "symbol": result.symbol,
                "stance": result.consensus.overall_stance.value,
                "confidence": result.consensus.overall_confidence,
                "suggested_action": result.consensus.suggested_action,
                "dissenting_opinions": result.consensus.dissenting_opinions,
            }
        )

        await websocket.send_json(
            {
                "type": "complete",
                "execution_time_seconds": result.execution_time_seconds,
                "providers_used": result.providers_used,
            }
        )

    except WebSocketDisconnect:
        pass
    except Exception as e:
        await websocket.send_json(
            {
                "type": "error",
                "message": str(e),
            }
        )
    finally:
        await websocket.close()


@router.get("/health")
async def health_check():
    return {"status": "healthy", "service": "archon"}


@router.get("/price/{symbol}")
async def get_price_history(symbol: str, period: str = "1M"):
    try:
        from openbb import obb

        period_map = {
            "1D": 1,
            "1W": 7,
            "1M": 30,
            "3M": 90,
            "6M": 180,
            "1Y": 365,
        }
        days = period_map.get(period, 30)

        from datetime import datetime, timedelta

        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)

        result = obb.equity.price.historical(
            symbol=symbol.upper(),
            start_date=start_date.strftime("%Y-%m-%d"),
            end_date=end_date.strftime("%Y-%m-%d"),
            provider="yfinance",
        )

        df = result.to_dataframe()

        if df.empty:
            raise HTTPException(status_code=404, detail=f"No price data found for {symbol}")

        df = df.reset_index()

        price_data = []
        for _, row in df.iterrows():
            date_val = row.get("date", row.get("Date", row.name))
            if hasattr(date_val, "strftime"):
                date_str = date_val.strftime("%Y-%m-%d")
            else:
                date_str = str(date_val)[:10]

            price_data.append(
                {
                    "date": date_str,
                    "close": float(row.get("close", row.get("Close", 0))),
                    "high": float(row.get("high", row.get("High", 0))),
                    "low": float(row.get("low", row.get("Low", 0))),
                    "volume": int(row.get("volume", row.get("Volume", 0))),
                }
            )

        return JSONResponse(content=price_data)

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


AGENT_METADATA = {
    "name": "Archon",
    "description": "Glass-Box Trading Intelligence Platform with multi-agent analysis",
    "version": "1.0.0",
    "capabilities": [
        "stock_analysis",
        "technical_analysis",
        "fundamental_analysis",
        "sentiment_analysis",
        "risk_assessment",
    ],
    "agents": [
        {
            "name": "Oracle",
            "role": "Fundamentals & Macro Analysis",
            "description": "Analyzes company fundamentals, earnings, and macroeconomic factors",
        },
        {
            "name": "Quant",
            "role": "Technical Analysis",
            "description": "Performs technical analysis including indicators, patterns, and price action",
        },
        {
            "name": "Pulse",
            "role": "Sentiment & News Analysis",
            "description": "Monitors market sentiment, news, and social media signals",
        },
        {
            "name": "Sentinel",
            "role": "Risk Management",
            "description": "Evaluates risk and can VETO trades that exceed risk parameters",
        },
    ],
}


@router.get("/agents.json")
async def get_agents():
    return JSONResponse(content=AGENT_METADATA)


class QueryMessage(BaseModel):
    role: str
    content: str


class QueryRequest(BaseModel):
    messages: list[QueryMessage]
    widgets: list[dict[str, Any]] = []
    ticker: str = ""


async def generate_sse_response(request: QueryRequest):
    config = ArchonConfig()
    llm = LLMClient(config)

    system_prompt = _build_system_prompt(request.widgets, request.ticker)

    user_messages = [m for m in request.messages if m.role == "human"]
    last_user_message = user_messages[-1].content if user_messages else ""

    context_parts = []

    assistant_messages = [m for m in request.messages if m.role == "ai"]
    if assistant_messages:
        context_parts.append("Previous conversation:")
        for i, m in enumerate(request.messages[-6:]):
            role = "User" if m.role == "human" else "Assistant"
            context_parts.append(f"{role}: {m.content}")

    yield f"data: {json.dumps({'type': 'reasoning_step', 'step': {'type': 'INFO', 'message': 'Analyzing your request...'}})}\n\n"

    analysis_context = ""
    analysis_artifact = None

    if request.ticker:
        yield f"data: {json.dumps({'type': 'reasoning_step', 'step': {'type': 'INFO', 'message': f'Ticker context: {request.ticker}'}})}\n\n"

        try:
            engine = ConsensusEngine(config)
            analysis = await engine.analyze(request.ticker)

            analysis_context = f"""
Current analysis for {request.ticker}:
- Overall Stance: {analysis.consensus.overall_stance.value}
- Confidence: {analysis.consensus.overall_confidence}%
- Risk Approved: {analysis.consensus.risk_assessment.approved}
- Summary: {analysis.glass_box_summary[:500]}
"""
            yield f"data: {json.dumps({'type': 'reasoning_step', 'step': {'type': 'SUCCESS', 'message': f'Retrieved analysis for {request.ticker}'}})}\n\n"

            analysis_artifact = _build_analysis_artifact(request.ticker, analysis)

        except Exception as e:
            yield f"data: {json.dumps({'type': 'reasoning_step', 'step': {'type': 'WARNING', 'message': f'Could not fetch live analysis: {str(e)[:100]}'}})}\n\n"

    full_user_prompt = ""
    if context_parts:
        full_user_prompt += "\n".join(context_parts) + "\n\n"
    if analysis_context:
        full_user_prompt += f"Latest Analysis Data:\n{analysis_context}\n\n"
    full_user_prompt += f"Current question: {last_user_message}"

    try:
        response = await llm.generate(system_prompt, full_user_prompt)

        words = response.split()
        chunk_size = 3
        for i in range(0, len(words), chunk_size):
            chunk = " ".join(words[i : i + chunk_size])
            if i > 0:
                chunk = " " + chunk
            yield f"data: {json.dumps({'type': 'message_chunk', 'content': chunk})}\n\n"
            await asyncio.sleep(0.02)

        if analysis_artifact:
            yield f"data: {json.dumps({'type': 'artifact', 'artifact': analysis_artifact})}\n\n"

    except Exception as e:
        yield f"data: {json.dumps({'type': 'reasoning_step', 'step': {'type': 'ERROR', 'message': str(e)}})}\n\n"
        yield f"data: {json.dumps({'type': 'message_chunk', 'content': f'Error generating response: {str(e)}'})}\n\n"

    yield "data: [DONE]\n\n"


def _build_analysis_artifact(ticker: str, analysis: AnalysisResult) -> dict[str, Any]:
    agent_data = []
    for thought in analysis.consensus.agent_thoughts:
        agent_data.append(
            {
                "Agent": thought.agent_type.value.upper(),
                "Stance": thought.stance.value.upper(),
                "Confidence": f"{thought.confidence}%",
                "Key Factors": ", ".join(thought.key_factors[:3]) if thought.key_factors else "-",
            }
        )

    return {
        "type": "table",
        "name": f"{ticker} Analysis Summary",
        "description": f"Multi-agent analysis for {ticker}",
        "data": agent_data,
    }


def _build_system_prompt(widgets: list[dict[str, Any]], ticker: str) -> str:
    prompt = """You are Archon AI Copilot, a Glass-Box Trading Intelligence assistant.

CRITICAL: When answering questions about current prices, use the DASHBOARD WIDGET DATA below. 
The widget data shows what the user is currently seeing on their screen.

Key traits:
- Be concise and direct
- ALWAYS use dashboard widget data for price questions
- Explain your reasoning transparently
- Highlight risks and uncertainties

"""

    if ticker:
        prompt += f"Current ticker: {ticker}\n"

    if widgets:
        prompt += "\n" + "=" * 50 + "\n"
        prompt += "DASHBOARD WIDGET DATA (USE THIS FOR PRICES):\n"
        prompt += "=" * 50 + "\n"

        for w in widgets[:5]:
            widget_type = w.get("type", "unknown")
            title = w.get("title", "Untitled")
            data = w.get("data")

            prompt += f"\n### {title} ({widget_type})\n"

            if data:
                if isinstance(data, list) and len(data) > 0:
                    last_item = data[-1]
                    if isinstance(last_item, dict) and "close" in last_item:
                        prompt += f"LATEST PRICE: ${last_item['close']:.2f}\n"
                        prompt += f"Date: {last_item.get('date', 'N/A')}\n"
                        if len(data) >= 2:
                            first_price = data[0].get("close", 0)
                            last_price = last_item.get("close", 0)
                            if first_price > 0:
                                change_pct = ((last_price - first_price) / first_price) * 100
                                prompt += f"Period change: {change_pct:+.2f}%\n"
                    else:
                        data_str = json.dumps(data[-5:], default=str)
                        prompt += f"Recent data: {data_str}\n"
                else:
                    data_str = json.dumps(data, default=str)
                    if len(data_str) > 500:
                        data_str = data_str[:500] + "..."
                    prompt += f"Data: {data_str}\n"

        prompt += "\n" + "=" * 50 + "\n"

    return prompt


@router.post("/query")
async def query_chat(request: QueryRequest):
    print(f"[QUERY] Received {len(request.widgets)} widgets, ticker={request.ticker}")
    for w in request.widgets:
        data = w.get("data")
        print(f"[QUERY] Widget '{w.get('title')}': data={data is not None}, type={type(data)}")
        if data and isinstance(data, list) and len(data) > 0:
            print(f"[QUERY]   Last point: {data[-1]}")

    return StreamingResponse(
        generate_sse_response(request),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
