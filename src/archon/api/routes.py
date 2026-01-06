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


@router.get("/metrics/{symbol}")
async def get_metrics(symbol: str):
    """Get key metrics for a symbol using OpenBB."""
    try:
        from openbb import obb  # type: ignore

        metrics_data = []

        # Try to get fundamental metrics/profile data
        try:
            # Use yfinance for profile data (market cap, beta, etc.)
            profile = obb.equity.profile(symbol=symbol.upper(), provider="yfinance")
            profile_df = profile.to_dataframe()

            if not profile_df.empty:
                row = profile_df.iloc[0]

                # Market Cap
                market_cap = row.get("market_cap")
                if market_cap:
                    if market_cap >= 1e12:
                        cap_str = f"{market_cap / 1e12:.2f}T"
                    elif market_cap >= 1e9:
                        cap_str = f"{market_cap / 1e9:.2f}B"
                    else:
                        cap_str = f"{market_cap / 1e6:.2f}M"
                    metrics_data.append({"label": "Market Cap", "value": cap_str, "prefix": "$"})

                # Beta
                beta = row.get("beta")
                if beta is not None:
                    metrics_data.append({"label": "Beta", "value": round(float(beta), 2)})

                # 52W High/Low
                high_52w = row.get("fifty_two_week_high")
                low_52w = row.get("fifty_two_week_low")
                if high_52w:
                    metrics_data.append(
                        {"label": "52W High", "value": round(float(high_52w), 2), "prefix": "$"}
                    )
                if low_52w:
                    metrics_data.append(
                        {"label": "52W Low", "value": round(float(low_52w), 2), "prefix": "$"}
                    )

                # Average Volume
                avg_vol = row.get("average_volume")
                if avg_vol:
                    if avg_vol >= 1e9:
                        vol_str = f"{avg_vol / 1e9:.1f}B"
                    elif avg_vol >= 1e6:
                        vol_str = f"{avg_vol / 1e6:.0f}M"
                    else:
                        vol_str = f"{avg_vol / 1e3:.0f}K"
                    metrics_data.append({"label": "Avg Volume", "value": vol_str})

        except Exception:
            pass  # Profile data not available, continue

        # Try to get P/E, EPS from ratios or metrics
        try:
            ratios = obb.equity.fundamental.ratios(symbol=symbol.upper(), provider="yfinance")
            ratios_df = ratios.to_dataframe()

            if not ratios_df.empty:
                row = ratios_df.iloc[0]

                pe = row.get("pe_ratio") or row.get("price_to_earnings")
                if pe is not None and pe > 0:
                    metrics_data.append({"label": "P/E Ratio", "value": round(float(pe), 1)})

                eps = row.get("eps") or row.get("earnings_per_share")
                if eps is not None:
                    metrics_data.append(
                        {"label": "EPS", "value": round(float(eps), 2), "prefix": "$"}
                    )

                div_yield = row.get("dividend_yield")
                if div_yield is not None:
                    metrics_data.append(
                        {
                            "label": "Dividend Yield",
                            "value": round(float(div_yield) * 100, 2),
                            "suffix": "%",
                        }
                    )

        except Exception:
            pass  # Ratios not available

        # If we got some metrics, return them
        if metrics_data:
            return JSONResponse(content=metrics_data)

        # Fallback: return error if no data
        raise HTTPException(status_code=404, detail=f"No metrics data found for {symbol}")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


POSITIVE_SENTIMENT_WORDS = [
    "surge",
    "soar",
    "jump",
    "beat",
    "gain",
    "rise",
    "up",
    "bull",
    "positive",
    "growth",
    "record",
    "high",
    "profit",
    "success",
    "win",
    "upgrade",
    "boost",
    "strong",
    "rally",
    "breakout",
    "outperform",
]
NEGATIVE_SENTIMENT_WORDS = [
    "fall",
    "drop",
    "sink",
    "miss",
    "lose",
    "down",
    "bear",
    "negative",
    "decline",
    "crash",
    "low",
    "loss",
    "fail",
    "cut",
    "downgrade",
    "weak",
    "plunge",
    "tumble",
    "underperform",
    "risk",
    "concern",
]


def _analyze_news_sentiment(title: str) -> str:
    title_lower = title.lower()
    if any(w in title_lower for w in POSITIVE_SENTIMENT_WORDS):
        return "positive"
    elif any(w in title_lower for w in NEGATIVE_SENTIMENT_WORDS):
        return "negative"
    return "neutral"


def _format_news_date(date) -> str:
    if date is None:
        return ""
    if hasattr(date, "isoformat"):
        return date.isoformat()
    return str(date)


def _is_api_key_error(error_msg: str) -> bool:
    msg_lower = error_msg.lower()
    return (
        ("api" in msg_lower and "key" in msg_lower)
        or "unauthorized" in msg_lower
        or "401" in error_msg
    )


@router.get("/news/{symbol}")
async def get_news(symbol: str, limit: int = 10):
    import logging

    logger = logging.getLogger(__name__)

    try:
        from openbb import obb  # type: ignore

        news_items = []
        errors = []
        openbb_providers = ["benzinga", "fmp", "intrinio", "polygon", "tiingo"]

        for provider in openbb_providers:
            if news_items:
                break
            try:
                logger.info(f"Trying news provider: {provider}")
                result = obb.news.company(symbol=symbol.upper(), limit=limit, provider=provider)
                df = result.to_dataframe()

                if not df.empty:
                    for _, row in df.iterrows():
                        title = row.get("title", "")
                        source = (
                            row.get("source")
                            or row.get("author")
                            or row.get("site")
                            or provider.title()
                        )
                        date = row.get("date") or row.get("published") or row.get("published_utc")
                        url = row.get("url", "")

                        news_items.append(
                            {
                                "id": str(len(news_items) + 1),
                                "title": title,
                                "source": source,
                                "timestamp": _format_news_date(date),
                                "sentiment": _analyze_news_sentiment(title),
                                "url": url,
                            }
                        )
                    logger.info(f"Got {len(news_items)} news items from {provider}")
                    break
            except Exception as e:
                error_msg = str(e)
                if _is_api_key_error(error_msg):
                    errors.append(f"{provider}: API key required")
                else:
                    errors.append(f"{provider}: {error_msg[:100]}")
                logger.debug(f"Provider {provider} failed: {error_msg}")
                continue

        if not news_items:
            try:
                logger.info("Trying yfinance direct fallback for news")
                import yfinance as yf

                ticker = yf.Ticker(symbol.upper())
                yf_news = ticker.news

                if yf_news:
                    for item in yf_news[:limit]:
                        content = item.get("content", {})
                        title = content.get("title", "") or item.get("title", "")

                        provider = content.get("provider", {})
                        source = (
                            provider.get("displayName", "Yahoo Finance")
                            if isinstance(provider, dict)
                            else "Yahoo Finance"
                        )

                        pub_date = content.get("pubDate", "") or item.get("providerPublishTime", "")
                        if isinstance(pub_date, (int, float)):
                            from datetime import datetime

                            date_str = datetime.fromtimestamp(pub_date).isoformat()
                        else:
                            date_str = str(pub_date) if pub_date else ""

                        canonical_url = content.get("canonicalUrl", {})
                        url = (
                            canonical_url.get("url", "")
                            if isinstance(canonical_url, dict)
                            else item.get("link", "")
                        )

                        if title:
                            news_items.append(
                                {
                                    "id": str(len(news_items) + 1),
                                    "title": title,
                                    "source": source,
                                    "timestamp": date_str,
                                    "sentiment": _analyze_news_sentiment(title),
                                    "url": url,
                                }
                            )
                    logger.info(f"Got {len(news_items)} news items from yfinance")
            except Exception as e:
                errors.append(f"yfinance: {str(e)[:100]}")
                logger.debug(f"yfinance fallback failed: {e}")

        if news_items:
            return JSONResponse(content=news_items[:limit])

        error_detail = f"No news found for {symbol}. "
        if errors:
            error_detail += "Tried providers: " + "; ".join(errors[:3])
            if len(errors) > 3:
                error_detail += f" (+{len(errors) - 3} more)"
        raise HTTPException(status_code=404, detail=error_detail)

    except ImportError as e:
        raise HTTPException(status_code=503, detail=f"Required library not available: {e}")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/financials/{symbol}")
async def get_financials(symbol: str):
    """Get financial statement data for a symbol using OpenBB."""
    try:
        from openbb import obb  # type: ignore

        financial_data = []

        # Get income statement data
        try:
            income = obb.equity.fundamental.income(
                symbol=symbol.upper(), provider="yfinance", period="annual", limit=2
            )
            income_df = income.to_dataframe()

            if not income_df.empty:
                current = income_df.iloc[0]
                prev = income_df.iloc[1] if len(income_df) > 1 else None

                # Revenue
                revenue = current.get("revenue") or current.get("total_revenue")
                if revenue:
                    change = None
                    if prev is not None:
                        prev_rev = prev.get("revenue") or prev.get("total_revenue")
                        if prev_rev and prev_rev > 0:
                            change = f"{((revenue - prev_rev) / prev_rev * 100):+.1f}%"
                    financial_data.append(
                        {"metric": "Revenue (TTM)", "value": float(revenue), "change": change}
                    )

                # Net Income
                net_income = current.get("net_income")
                if net_income:
                    change = None
                    if prev is not None:
                        prev_ni = prev.get("net_income")
                        if prev_ni and prev_ni != 0:
                            change = f"{((net_income - prev_ni) / abs(prev_ni) * 100):+.1f}%"
                    financial_data.append(
                        {"metric": "Net Income (TTM)", "value": float(net_income), "change": change}
                    )

                # Gross Profit / Margin
                gross_profit = current.get("gross_profit")
                if gross_profit and revenue:
                    margin = (gross_profit / revenue) * 100
                    financial_data.append({"metric": "Gross Margin", "value": f"{margin:.1f}%"})

                # Operating Income / Margin
                op_income = current.get("operating_income")
                if op_income and revenue:
                    margin = (op_income / revenue) * 100
                    financial_data.append({"metric": "Operating Margin", "value": f"{margin:.1f}%"})

                # EPS
                eps = current.get("eps") or current.get("basic_eps")
                if eps:
                    change = None
                    if prev is not None:
                        prev_eps = prev.get("eps") or prev.get("basic_eps")
                        if prev_eps and prev_eps != 0:
                            change = f"{((eps - prev_eps) / abs(prev_eps) * 100):+.1f}%"
                    financial_data.append(
                        {"metric": "EPS (TTM)", "value": f"{eps:.2f}", "change": change}
                    )

        except Exception:
            pass

        # Get ratios/metrics for additional data
        try:
            ratios = obb.equity.fundamental.ratios(symbol=symbol.upper(), provider="yfinance")
            ratios_df = ratios.to_dataframe()

            if not ratios_df.empty:
                row = ratios_df.iloc[0]

                # P/E Ratio
                pe = row.get("pe_ratio") or row.get("price_to_earnings")
                if pe is not None and pe > 0:
                    financial_data.append({"metric": "P/E Ratio", "value": f"{pe:.1f}"})

                # P/S Ratio
                ps = row.get("price_to_sales") or row.get("ps_ratio")
                if ps is not None and ps > 0:
                    financial_data.append({"metric": "P/S Ratio", "value": f"{ps:.1f}"})

                # ROE
                roe = row.get("return_on_equity") or row.get("roe")
                if roe is not None:
                    financial_data.append({"metric": "ROE", "value": f"{roe * 100:.1f}%"})

                # Debt/Equity
                de = row.get("debt_to_equity") or row.get("total_debt_to_equity")
                if de is not None:
                    financial_data.append({"metric": "Debt/Equity", "value": f"{de:.2f}"})

        except Exception:
            pass

        # Get market cap from profile
        try:
            profile = obb.equity.profile(symbol=symbol.upper(), provider="yfinance")
            profile_df = profile.to_dataframe()

            if not profile_df.empty:
                market_cap = profile_df.iloc[0].get("market_cap")
                if market_cap:
                    # Insert market cap at the beginning
                    financial_data.insert(0, {"metric": "Market Cap", "value": float(market_cap)})

        except Exception:
            pass

        if financial_data:
            return JSONResponse(content=financial_data)

        raise HTTPException(status_code=404, detail=f"No financial data found for {symbol}")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/estimates/{symbol}")
async def get_estimates(symbol: str):
    """Get analyst estimates and price targets for a symbol."""
    try:
        from openbb import obb

        estimates_data = []

        # Get price targets
        try:
            targets = obb.equity.estimates.price_target(symbol=symbol.upper(), provider="fmp")
            targets_df = targets.to_dataframe()

            if not targets_df.empty:
                row = targets_df.iloc[0]
                estimates_data.append({
                    "metric": "Avg Price Target",
                    "value": f"${row.get('price_target_average', row.get('avg_price_target', 0)):.2f}",
                    "detail": f"High: ${row.get('price_target_high', row.get('high', 0)):.2f} / Low: ${row.get('price_target_low', row.get('low', 0)):.2f}",
                })
                estimates_data.append({
                    "metric": "# Analysts",
                    "value": str(int(row.get('number_of_analysts', row.get('num_analysts', 0)))),
                })
        except Exception:
            pass

        # Get consensus estimates - try yfinance (free) first, then fmp
        consensus_df = None
        for provider in ["yfinance", "fmp"]:
            try:
                consensus = obb.equity.estimates.consensus(symbol=symbol.upper(), provider=provider)
                consensus_df = consensus.to_dataframe()
                if not consensus_df.empty:
                    break
            except Exception:
                continue

        try:
            if consensus_df is not None and not consensus_df.empty:
                row = consensus_df.iloc[0]
                if row.get("estimated_eps_avg"):
                    estimates_data.append({
                        "metric": "Est. EPS (Avg)",
                        "value": f"${row.get('estimated_eps_avg', 0):.2f}",
                        "detail": f"High: ${row.get('estimated_eps_high', 0):.2f} / Low: ${row.get('estimated_eps_low', 0):.2f}",
                    })
                if row.get("estimated_revenue_avg"):
                    rev = row.get("estimated_revenue_avg", 0)
                    if rev >= 1e9:
                        rev_str = f"${rev / 1e9:.2f}B"
                    elif rev >= 1e6:
                        rev_str = f"${rev / 1e6:.2f}M"
                    else:
                        rev_str = f"${rev:.2f}"
                    estimates_data.append({
                        "metric": "Est. Revenue (Avg)",
                        "value": rev_str,
                    })
        except Exception:
            pass

        if estimates_data:
            return JSONResponse(content=estimates_data)

        raise HTTPException(status_code=404, detail=f"No estimates data found for {symbol}")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/insider/{symbol}")
async def get_insider_trading(symbol: str, limit: int = 20):
    """Get insider trading activity for a symbol. Uses SEC (free) first, FMP as fallback."""
    try:
        from openbb import obb

        insider_data = []

        # Try SEC first (free), then FMP as fallback
        providers = ["sec", "fmp"]
        insider_df = None

        for provider in providers:
            try:
                insider = obb.equity.ownership.insider_trading(symbol=symbol.upper(), provider=provider, limit=limit)
                insider_df = insider.to_dataframe()
                if not insider_df.empty:
                    break
            except Exception:
                continue

        try:
            if insider_df is not None and not insider_df.empty:
                for _, row in insider_df.head(limit).iterrows():
                    transaction_type = row.get("transaction_type", row.get("acquisition_or_disposition", ""))
                    if transaction_type in ["P", "A", "Purchase"]:
                        action = "Buy"
                        sentiment = "positive"
                    elif transaction_type in ["S", "D", "Sale"]:
                        action = "Sell"
                        sentiment = "negative"
                    else:
                        action = transaction_type
                        sentiment = "neutral"

                    import math
                    import pandas as pd

                    def safe_float(val, default=0):
                        """Convert value to float, handling NaN and None."""
                        if val is None or (isinstance(val, float) and math.isnan(val)):
                            return default
                        if pd.isna(val):
                            return default
                        try:
                            return float(val)
                        except (ValueError, TypeError):
                            return default

                    def safe_int(val, default=0):
                        """Convert value to int, handling NaN and None."""
                        return int(safe_float(val, default))

                    shares = safe_float(row.get("securities_transacted", row.get("shares", 0)))
                    price = safe_float(row.get("price", row.get("price_per_share", 0)))
                    value = shares * price if shares and price else safe_float(row.get("value", 0))

                    date_val = row.get("filing_date", row.get("transaction_date", ""))
                    if hasattr(date_val, "strftime"):
                        date_str = date_val.strftime("%Y-%m-%d")
                    else:
                        date_str = str(date_val)[:10] if date_val else ""

                    def safe_str(val, default=""):
                        """Convert value to string, handling NaN and None."""
                        if val is None or (isinstance(val, float) and math.isnan(val)):
                            return default
                        if pd.isna(val):
                            return default
                        s = str(val)
                        return default if s.lower() == "nan" else s

                    insider_data.append({
                        "name": safe_str(row.get("owner_name", row.get("reporting_name", "")), "Unknown") or "Unknown",
                        "title": safe_str(row.get("owner_title", row.get("type_of_owner", "")), ""),
                        "action": action,
                        "shares": safe_int(shares),
                        "price": safe_float(price),
                        "value": safe_float(value),
                        "date": date_str,
                        "sentiment": sentiment,
                    })
        except Exception:
            pass

        if insider_data:
            return JSONResponse(content=insider_data)

        raise HTTPException(status_code=404, detail=f"No insider trading data found for {symbol}")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/institutional/{symbol}")
async def get_institutional_holdings(symbol: str):
    """Get institutional ownership data for a symbol."""
    try:
        from openbb import obb

        holdings_data = []

        try:
            holders = obb.equity.ownership.institutional(symbol=symbol.upper(), provider="fmp")
            holders_df = holders.to_dataframe()

            if not holders_df.empty:
                for _, row in holders_df.head(15).iterrows():
                    shares = row.get("shares", row.get("shares_held", 0))
                    value = row.get("value", row.get("market_value", 0))
                    weight = row.get("weight", row.get("percent_of_portfolio", 0))

                    date_val = row.get("date", row.get("filing_date", ""))
                    if hasattr(date_val, "strftime"):
                        date_str = date_val.strftime("%Y-%m-%d")
                    else:
                        date_str = str(date_val)[:10] if date_val else ""

                    if value >= 1e9:
                        value_str = f"${value / 1e9:.2f}B"
                    elif value >= 1e6:
                        value_str = f"${value / 1e6:.2f}M"
                    else:
                        value_str = f"${value:,.0f}"

                    holdings_data.append({
                        "holder": row.get("investor_name", row.get("holder", "Unknown")),
                        "shares": int(shares) if shares else 0,
                        "value": value_str,
                        "weight": f"{weight * 100:.2f}%" if weight and weight < 1 else f"{weight:.2f}%",
                        "date": date_str,
                    })
        except Exception:
            pass

        if holdings_data:
            return JSONResponse(content=holdings_data)

        raise HTTPException(status_code=404, detail=f"No institutional holdings data found for {symbol}")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/earnings-calendar")
async def get_earnings_calendar(limit: int = 20):
    """Get upcoming earnings releases."""
    try:
        from openbb import obb
        from datetime import datetime, timedelta

        earnings_data = []

        try:
            start_date = datetime.now().strftime("%Y-%m-%d")
            end_date = (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d")

            earnings = obb.equity.calendar.earnings(
                start_date=start_date,
                end_date=end_date,
                provider="fmp"
            )
            earnings_df = earnings.to_dataframe()

            if not earnings_df.empty:
                for _, row in earnings_df.head(limit).iterrows():
                    date_val = row.get("date", row.get("report_date", ""))
                    if hasattr(date_val, "strftime"):
                        date_str = date_val.strftime("%Y-%m-%d")
                    else:
                        date_str = str(date_val)[:10]

                    eps_est = row.get("eps_estimated", row.get("eps_estimate", None))
                    rev_est = row.get("revenue_estimated", row.get("revenue_estimate", None))

                    earnings_data.append({
                        "symbol": row.get("symbol", ""),
                        "date": date_str,
                        "time": row.get("time", row.get("reporting_time", "")).replace("bmo", "Before Open").replace("amc", "After Close"),
                        "eps_estimate": f"${eps_est:.2f}" if eps_est else "-",
                        "revenue_estimate": f"${rev_est / 1e9:.2f}B" if rev_est and rev_est >= 1e9 else (f"${rev_est / 1e6:.2f}M" if rev_est else "-"),
                    })
        except Exception:
            pass

        if earnings_data:
            return JSONResponse(content=earnings_data)

        raise HTTPException(status_code=404, detail="No earnings calendar data found")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/short-interest/{symbol}")
async def get_short_interest(symbol: str):
    """Get short interest data for a symbol."""
    try:
        from openbb import obb

        short_data = []

        try:
            short_info = obb.equity.shorts.short_interest(symbol=symbol.upper(), provider="finra")
            short_df = short_info.to_dataframe()

            if not short_df.empty:
                row = short_df.iloc[0]
                short_data.append({
                    "metric": "Short Interest",
                    "value": f"{int(row.get('short_interest', row.get('short_volume', 0))):,}",
                })
                if row.get("days_to_cover"):
                    short_data.append({
                        "metric": "Days to Cover",
                        "value": f"{row.get('days_to_cover', 0):.1f}",
                    })
                if row.get("short_percent_of_float"):
                    short_data.append({
                        "metric": "Short % of Float",
                        "value": f"{row.get('short_percent_of_float', 0) * 100:.2f}%",
                    })
        except Exception:
            pass

        # Try short volume as fallback
        if not short_data:
            try:
                short_vol = obb.equity.shorts.short_volume(symbol=symbol.upper(), provider="stockgrid")
                short_vol_df = short_vol.to_dataframe()

                if not short_vol_df.empty:
                    row = short_vol_df.iloc[0]
                    short_data.append({
                        "metric": "Short Volume",
                        "value": f"{int(row.get('short_volume', 0)):,}",
                    })
                    if row.get("short_volume_percent"):
                        short_data.append({
                            "metric": "Short Volume %",
                            "value": f"{row.get('short_volume_percent', 0):.2f}%",
                        })
            except Exception:
                pass

        if short_data:
            return JSONResponse(content=short_data)

        raise HTTPException(status_code=404, detail=f"No short interest data found for {symbol}")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/movers")
async def get_top_movers():
    """Get top gainers and losers."""
    try:
        from openbb import obb

        movers_data = {"gainers": [], "losers": []}

        # Get gainers
        try:
            gainers = obb.equity.discovery.gainers(provider="yfinance")
            gainers_df = gainers.to_dataframe()

            if not gainers_df.empty:
                for _, row in gainers_df.head(10).iterrows():
                    movers_data["gainers"].append({
                        "symbol": row.get("symbol", ""),
                        "name": row.get("name", "")[:30],
                        "price": f"${row.get('price', row.get('last_price', 0)):.2f}",
                        "change": f"{row.get('percent_change', row.get('change_percent', 0)):.2f}%",
                        "volume": f"{int(row.get('volume', 0)):,}",
                    })
        except Exception:
            pass

        # Get losers
        try:
            losers = obb.equity.discovery.losers(provider="yfinance")
            losers_df = losers.to_dataframe()

            if not losers_df.empty:
                for _, row in losers_df.head(10).iterrows():
                    movers_data["losers"].append({
                        "symbol": row.get("symbol", ""),
                        "name": row.get("name", "")[:30],
                        "price": f"${row.get('price', row.get('last_price', 0)):.2f}",
                        "change": f"{row.get('percent_change', row.get('change_percent', 0)):.2f}%",
                        "volume": f"{int(row.get('volume', 0)):,}",
                    })
        except Exception:
            pass

        if movers_data["gainers"] or movers_data["losers"]:
            return JSONResponse(content=movers_data)

        raise HTTPException(status_code=404, detail="No movers data found")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/options/{symbol}")
async def get_options_chain(symbol: str):
    """Get options chain data for a symbol. Uses yfinance (free) first, cboe as fallback."""
    try:
        from openbb import obb

        options_data = {"calls": [], "puts": [], "expiration": ""}

        # Try yfinance first (free), then cboe as fallback
        providers = ["yfinance", "cboe"]
        chains_df = None

        for provider in providers:
            try:
                chains = obb.derivatives.options.chains(symbol=symbol.upper(), provider=provider)
                chains_df = chains.to_dataframe()
                if not chains_df.empty:
                    break
            except Exception:
                continue

        try:
            if chains_df is not None and not chains_df.empty:
                # Get nearest expiration
                expirations = chains_df["expiration"].unique()
                nearest_exp = sorted(expirations)[0] if len(expirations) > 0 else None

                if nearest_exp:
                    if hasattr(nearest_exp, "strftime"):
                        options_data["expiration"] = nearest_exp.strftime("%Y-%m-%d")
                    else:
                        options_data["expiration"] = str(nearest_exp)[:10]

                    exp_df = chains_df[chains_df["expiration"] == nearest_exp]

                    calls_df = exp_df[exp_df["option_type"] == "call"].head(10)
                    puts_df = exp_df[exp_df["option_type"] == "put"].head(10)

                    for _, row in calls_df.iterrows():
                        options_data["calls"].append({
                            "strike": float(row.get("strike", 0)),
                            "bid": float(row.get("bid", 0)),
                            "ask": float(row.get("ask", 0)),
                            "volume": int(row.get("volume", 0)),
                            "open_interest": int(row.get("open_interest", 0)),
                            "iv": f"{row.get('implied_volatility', 0) * 100:.1f}%" if row.get("implied_volatility") else "-",
                        })

                    for _, row in puts_df.iterrows():
                        options_data["puts"].append({
                            "strike": float(row.get("strike", 0)),
                            "bid": float(row.get("bid", 0)),
                            "ask": float(row.get("ask", 0)),
                            "volume": int(row.get("volume", 0)),
                            "open_interest": int(row.get("open_interest", 0)),
                            "iv": f"{row.get('implied_volatility', 0) * 100:.1f}%" if row.get("implied_volatility") else "-",
                        })
        except Exception:
            pass

        if options_data["calls"] or options_data["puts"]:
            return JSONResponse(content=options_data)

        raise HTTPException(status_code=404, detail=f"No options data found for {symbol}")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/economic-calendar")
async def get_economic_calendar(limit: int = 20):
    """Get upcoming economic events."""
    try:
        from openbb import obb
        from datetime import datetime, timedelta

        events_data = []

        try:
            start_date = datetime.now().strftime("%Y-%m-%d")
            end_date = (datetime.now() + timedelta(days=14)).strftime("%Y-%m-%d")

            calendar = obb.economy.calendar(
                start_date=start_date,
                end_date=end_date,
                provider="fmp"
            )
            calendar_df = calendar.to_dataframe()

            if not calendar_df.empty:
                for _, row in calendar_df.head(limit).iterrows():
                    date_val = row.get("date", "")
                    if hasattr(date_val, "strftime"):
                        date_str = date_val.strftime("%Y-%m-%d %H:%M")
                    else:
                        date_str = str(date_val)[:16]

                    impact = row.get("impact", row.get("importance", "")).lower()
                    if impact in ["high", "3"]:
                        impact_level = "high"
                    elif impact in ["medium", "2"]:
                        impact_level = "medium"
                    else:
                        impact_level = "low"

                    events_data.append({
                        "event": row.get("event", row.get("name", "")),
                        "country": row.get("country", ""),
                        "date": date_str,
                        "actual": str(row.get("actual", "-")),
                        "forecast": str(row.get("forecast", row.get("consensus", "-"))),
                        "previous": str(row.get("previous", "-")),
                        "impact": impact_level,
                    })
        except Exception:
            pass

        if events_data:
            return JSONResponse(content=events_data)

        raise HTTPException(status_code=404, detail="No economic calendar data found")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/yield-curve")
async def get_yield_curve():
    """Get treasury yield curve data."""
    try:
        from openbb import obb

        yield_data = []

        try:
            curve = obb.fixedincome.government.yield_curve(provider="fred")
            curve_df = curve.to_dataframe()

            if not curve_df.empty:
                # Get latest yields for each maturity
                maturities = ["1M", "3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"]

                for mat in maturities:
                    col_name = f"rate_{mat.lower()}" if f"rate_{mat.lower()}" in curve_df.columns else mat.lower()
                    if col_name in curve_df.columns:
                        rate = curve_df[col_name].iloc[-1]
                        yield_data.append({
                            "maturity": mat,
                            "yield": float(rate) if rate else 0,
                        })
        except Exception:
            pass

        # Fallback to treasury rates
        if not yield_data:
            try:
                rates = obb.fixedincome.government.treasury_rates(provider="fred")
                rates_df = rates.to_dataframe()

                if not rates_df.empty:
                    row = rates_df.iloc[-1]
                    for col in rates_df.columns:
                        if col != "date":
                            yield_data.append({
                                "maturity": col.replace("month", "M").replace("year", "Y").upper(),
                                "yield": float(row[col]) if row[col] else 0,
                            })
            except Exception:
                pass

        if yield_data:
            return JSONResponse(content=yield_data)

        raise HTTPException(status_code=404, detail="No yield curve data found")

    except ImportError:
        raise HTTPException(status_code=503, detail="OpenBB not available")
    except HTTPException:
        raise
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
