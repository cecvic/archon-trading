from __future__ import annotations
from abc import ABC, abstractmethod
from typing import Any

from archon.core.config import ArchonConfig
from archon.core.llm import LLMClient
from archon.core.models import AgentThought, AgentType


class BaseAgent(ABC):
    agent_type: AgentType
    system_prompt: str

    def __init__(self, config: ArchonConfig | None = None):
        self.config = config or ArchonConfig()
        self.llm = LLMClient(self.config)
        self._obb = None

    @property
    def obb(self):
        if self._obb is None:
            from openbb import obb

            self._obb = obb
        return self._obb

    @abstractmethod
    async def analyze(self, symbol: str) -> AgentThought:
        pass

    @abstractmethod
    def get_data_requirements(self) -> list[str]:
        pass

    async def fetch_data(self, symbol: str) -> dict[str, Any]:
        data = {}
        for requirement in self.get_data_requirements():
            try:
                result = await self._fetch_single(symbol, requirement)
                data[requirement] = result
            except Exception as e:
                data[requirement] = {"error": str(e)}
        return data

    async def _fetch_single(self, symbol: str, data_type: str) -> dict[str, Any]:
        handlers = {
            "price_history": self._fetch_price_history,
            "quote": self._fetch_quote,
            "fundamentals": self._fetch_fundamentals,
            "news": self._fetch_news,
            "technicals": self._fetch_technicals,
            "earnings": self._fetch_earnings,
            "analyst_estimates": self._fetch_analyst_estimates,
            "insider_trading": self._fetch_insider_trading,
            "economic_calendar": self._fetch_economic_calendar,
            "profile": self._fetch_profile,
        }
        handler = handlers.get(data_type)
        if handler:
            return await handler(symbol)
        return {}

    async def _fetch_price_history(self, symbol: str) -> dict[str, Any]:
        result = self.obb.equity.price.historical(symbol=symbol, provider="yfinance")
        if not result.results:
            return {"error": "No price history available"}

        df = result.to_df()
        prices = df["close"].tolist()

        volatility = None
        if len(prices) >= 20:
            returns = df["close"].pct_change().dropna().tolist()
            if returns:
                import statistics

                volatility = statistics.stdev(returns) * (252**0.5) * 100

        return {
            "records": len(prices),
            "latest_close": round(prices[-1], 2) if prices else None,
            "high_52w": round(max(prices[-252:]), 2)
            if len(prices) >= 252
            else round(max(prices), 2)
            if prices
            else None,
            "low_52w": round(min(prices[-252:]), 2)
            if len(prices) >= 252
            else round(min(prices), 2)
            if prices
            else None,
            "annualized_volatility_pct": round(volatility, 2) if volatility else None,
            "avg_volume": int(df["volume"].mean()) if "volume" in df.columns else None,
        }

    async def _fetch_quote(self, symbol: str) -> dict[str, Any]:
        result = self.obb.equity.price.quote(symbol=symbol, provider="yfinance")
        if not result.results:
            return {"error": "No quote available"}

        q = result.results[0]
        return {
            "last_price": getattr(q, "last_price", None),
            "open": getattr(q, "open", None),
            "high": getattr(q, "high", None),
            "low": getattr(q, "low", None),
            "volume": getattr(q, "volume", None),
            "prev_close": getattr(q, "prev_close", None),
            "change_pct": getattr(q, "change_percent", None),
            "year_high": getattr(q, "year_high", None),
            "year_low": getattr(q, "year_low", None),
            "ma_50": getattr(q, "ma_50", None),
            "ma_200": getattr(q, "ma_200", None),
        }

    async def _fetch_profile(self, symbol: str) -> dict[str, Any]:
        try:
            result = self.obb.equity.profile(symbol=symbol, provider="yfinance")
            if not result.results:
                return {}

            p = result.results[0]
            return {
                "name": getattr(p, "name", None),
                "sector": getattr(p, "sector", None),
                "industry": getattr(p, "industry", None),
                "market_cap": getattr(p, "market_cap", None),
                "employees": getattr(p, "employees", None),
                "beta": getattr(p, "beta", None),
                "description": getattr(p, "long_description", "")[:500]
                if getattr(p, "long_description", None)
                else None,
            }
        except Exception:
            return {}

    async def _fetch_fundamentals(self, symbol: str) -> dict[str, Any]:
        try:
            result = self.obb.equity.profile(symbol=symbol, provider="yfinance")
            if not result.results:
                return {"note": "Limited fundamental data available (free tier)"}

            p = result.results[0]
            return {
                "market_cap": getattr(p, "market_cap", None),
                "sector": getattr(p, "sector", None),
                "industry": getattr(p, "industry", None),
                "beta": getattr(p, "beta", None),
                "note": "Full financials require FMP API key",
            }
        except Exception:
            return {"note": "Fundamental data unavailable"}

    async def _fetch_news(self, symbol: str) -> dict[str, Any]:
        providers = ["intrinio", "tiingo", "benzinga"]
        for provider in providers:
            try:
                result = self.obb.news.company(symbol=symbol, provider=provider, limit=10)
                if result.results:
                    articles = []
                    for article in result.results[:10]:
                        articles.append(
                            {
                                "title": getattr(article, "title", None),
                                "date": str(getattr(article, "date", "")),
                                "source": getattr(article, "source", provider),
                            }
                        )
                    return {"articles": articles, "provider": provider}
            except Exception:
                continue

        return {"articles": [], "note": "News requires API key (Benzinga, Intrinio, or Tiingo)"}

    async def _fetch_technicals(self, symbol: str) -> dict[str, Any]:
        try:
            hist = self.obb.equity.price.historical(symbol=symbol, provider="yfinance")
            if not hist.results or len(hist.results) < 20:
                return {"error": "Insufficient price history for technical analysis"}

            rsi = self.obb.technical.rsi(data=hist.results, length=14)
            macd = self.obb.technical.macd(data=hist.results)
            bbands = self.obb.technical.bbands(data=hist.results, length=20)
            sma_50 = self.obb.technical.sma(data=hist.results, length=50)
            sma_200 = self.obb.technical.sma(data=hist.results, length=200)

            df = hist.to_df()
            latest_price = df["close"].iloc[-1] if len(df) > 0 else None

            latest_rsi = rsi.results[-1] if rsi.results else None
            latest_macd = macd.results[-1] if macd.results else None
            latest_bbands = bbands.results[-1] if bbands.results else None
            latest_sma50 = sma_50.results[-1] if sma_50.results else None
            latest_sma200 = sma_200.results[-1] if sma_200.results else None

            rsi_value = getattr(latest_rsi, "close_RSI_14", None) if latest_rsi else None
            sma50_value = getattr(latest_sma50, "close_SMA_50", None) if latest_sma50 else None
            sma200_value = getattr(latest_sma200, "close_SMA_200", None) if latest_sma200 else None

            return {
                "current_price": round(latest_price, 2) if latest_price else None,
                "rsi_14": round(rsi_value, 2) if rsi_value else None,
                "rsi_signal": "oversold"
                if rsi_value and rsi_value < 30
                else "overbought"
                if rsi_value and rsi_value > 70
                else "neutral",
                "macd": round(getattr(latest_macd, "close_MACD_12_26_9", 0), 4)
                if latest_macd
                else None,
                "macd_signal": round(getattr(latest_macd, "close_MACDs_12_26_9", 0), 4)
                if latest_macd
                else None,
                "macd_histogram": round(getattr(latest_macd, "close_MACDh_12_26_9", 0), 4)
                if latest_macd
                else None,
                "bb_upper": round(getattr(latest_bbands, "close_BBU_20_2.0", 0), 2)
                if latest_bbands
                else None,
                "bb_middle": round(getattr(latest_bbands, "close_BBM_20_2.0", 0), 2)
                if latest_bbands
                else None,
                "bb_lower": round(getattr(latest_bbands, "close_BBL_20_2.0", 0), 2)
                if latest_bbands
                else None,
                "sma_50": round(sma50_value, 2) if sma50_value else None,
                "sma_200": round(sma200_value, 2) if sma200_value else None,
                "price_vs_sma50": "above"
                if latest_price and sma50_value and latest_price > sma50_value
                else "below",
                "price_vs_sma200": "above"
                if latest_price and sma200_value and latest_price > sma200_value
                else "below",
            }
        except Exception as e:
            return {"error": str(e)}

    async def _fetch_earnings(self, symbol: str) -> dict[str, Any]:
        try:
            result = self.obb.equity.calendar.earnings(symbol=symbol, provider="yfinance")
            if result.results:
                return {
                    "upcoming_earnings": [
                        {"date": str(getattr(r, "report_date", ""))} for r in result.results[:5]
                    ]
                }
        except Exception:
            pass
        return {"note": "Earnings data requires FMP API key for full history"}

    async def _fetch_analyst_estimates(self, symbol: str) -> dict[str, Any]:
        try:
            result = self.obb.equity.estimates.consensus(symbol=symbol, provider="yfinance")
            if result.results:
                est = result.results[0]
                return {
                    "target_high": getattr(est, "target_high", None),
                    "target_low": getattr(est, "target_low", None),
                    "target_mean": getattr(est, "target_mean", None),
                    "target_median": getattr(est, "target_median", None),
                    "recommendation": getattr(est, "recommendation", None),
                }
        except Exception:
            pass
        return {"note": "Analyst estimates limited on free tier"}

    async def _fetch_insider_trading(self, symbol: str) -> dict[str, Any]:
        try:
            result = self.obb.equity.ownership.insider_trading(symbol=symbol, provider="yfinance")
            if result.results:
                trades = []
                for t in result.results[:10]:
                    trades.append(
                        {
                            "owner": getattr(t, "owner_name", None),
                            "transaction": getattr(t, "transaction_type", None),
                            "shares": getattr(t, "securities_transacted", None),
                            "date": str(getattr(t, "filing_date", "")),
                        }
                    )
                return {"trades": trades}
        except Exception:
            pass
        return {"trades": [], "note": "Insider trading data requires FMP API key"}

    async def _fetch_economic_calendar(self, symbol: str) -> dict[str, Any]:
        try:
            result = self.obb.economy.calendar(provider="nasdaq")
            if result.results:
                return {
                    "events": [{"date": str(getattr(r, "date", ""))} for r in result.results[:10]]
                }
        except Exception:
            pass
        return {"note": "Economic calendar requires API key"}

    def format_data_for_prompt(self, data: dict[str, Any]) -> str:
        import json

        return json.dumps(data, indent=2, default=str)[:15000]
