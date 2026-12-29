"""Actual Python MCP Server for Farmer Helper using official `mcp` SDK.

Run directly via stdio:
    python backend/server.py
"""

from __future__ import annotations

import json
from mcp.server.fastmcp import FastMCP
import database
import weather_service

database.init_db()
mcp = FastMCP("farmer-helper-mcp")


@mcp.tool()
async def get_weather(place: str) -> str:
    """Get live weather and 7-day forecast for a location via Open-Meteo API."""
    try:
        result = await weather_service.get_live_weather(place, days=7)
        return json.dumps(result, ensure_ascii=False)
    except Exception as exc:
        return json.dumps({"error": str(exc)}, ensure_ascii=False)


@mcp.tool()
def get_crop_info(crop: str) -> str:
    """Retrieve crop season, soil suitability, water requirement, and cultivation notes."""
    rec = database.get_crop(crop)
    if not rec:
        return json.dumps(
            {"found": False, "message": f"No crop found for '{crop}'. Available: Chilli, Cotton, Paddy, Maize, Groundnut, Tomato."},
            ensure_ascii=False,
        )
    return json.dumps({"found": True, "crop": rec}, ensure_ascii=False)


@mcp.tool()
def get_market_price(crop: str, market: str) -> str:
    """Retrieve DEMO market prices (min, max, modal) for a crop and market."""
    rec = database.get_market_price(crop, market)
    if not rec:
        return json.dumps(
            {
                "found": False,
                "data_source": "DEMO DATA – NOT LIVE MARKET PRICES",
                "message": f"No sample price for '{crop}' in '{market}'.",
            },
            ensure_ascii=False,
        )
    return json.dumps({"found": True, **rec}, ensure_ascii=False)


@mcp.tool()
def find_officer(mandal: str) -> str:
    """Find fictional sample agriculture officer contacts by mandal or district."""
    matches = database.find_officers(mandal)
    return json.dumps(
        {
            "found": len(matches) > 0,
            "notice": "Fictional sample officer contacts for demonstration only.",
            "officers": matches,
        },
        ensure_ascii=False,
    )


@mcp.tool()
async def get_rainfall_forecast(place: str, days: int = 3) -> str:
    """Get rainfall probability and precipitation (mm) forecast for 1-7 days."""
    try:
        weather = await weather_service.get_live_weather(place, days=days)
        rain_days = [
            {
                "date": d["date"],
                "rain_probability_pct": d["rain_probability"],
                "precipitation_mm": d["precipitation_sum"],
                "condition": d["condition"],
            }
            for d in weather["forecast"]
        ]
        return json.dumps({"location": weather["location"], "rainfall_forecast": rain_days}, ensure_ascii=False)
    except Exception as exc:
        return json.dumps({"error": str(exc)}, ensure_ascii=False)


@mcp.tool()
def compare_market_prices(crop: str) -> str:
    """Compare DEMO market prices for a crop across Guntur, Vijayawada, and Chilakaluripet."""
    comp = database.compare_prices(crop)
    if not comp:
        return json.dumps(
            {"found": False, "data_source": "DEMO DATA – NOT LIVE MARKET PRICES", "message": f"No data for '{crop}'."},
            ensure_ascii=False,
        )
    return json.dumps({"found": True, **comp}, ensure_ascii=False)


@mcp.tool()
def get_farming_calendar(crop: str, season: str = "") -> str:
    """Return reference farming calendar and growth stages for a crop and season."""
    rec = database.get_crop(crop)
    if not rec:
        return json.dumps({"found": False, "message": f"No calendar found for '{crop}'."}, ensure_ascii=False)
    return json.dumps(
        {
            "found": True,
            "crop": rec["name"],
            "season": season or rec["season"],
            "duration_days": rec["duration_days"],
            "growth_stages": rec["growth_stages"],
        },
        ensure_ascii=False,
    )


@mcp.tool()
async def get_weather_alerts(place: str) -> str:
    """Derive weather-based warnings (rain, wind, heat) from Open-Meteo data. NOT official government alerts."""
    try:
        weather = await weather_service.get_live_weather(place, days=3)
        warnings = weather_service.derive_weather_warnings(weather)
        return json.dumps(
            {
                "location": weather["location"],
                "disclaimer": "Weather-based warnings only — NOT official government-issued alerts.",
                "warnings": warnings,
            },
            ensure_ascii=False,
        )
    except Exception as exc:
        return json.dumps({"error": str(exc)}, ensure_ascii=False)


@mcp.tool()
def save_farm_profile(name: str, place: str, crops: list[str], confirmed: bool = False) -> str:
    """Save a farmer's location and crops in SQLite after explicit user confirmation."""
    if not confirmed:
        return json.dumps(
            {"saved": False, "message": "Ask the farmer to confirm their name, place, and crops before saving."},
            ensure_ascii=False,
        )
    profile = database.save_profile(name=name, village=place, crops=crops)
    return json.dumps({"saved": True, "profile": profile}, ensure_ascii=False)


if __name__ == "__main__":
    mcp.run(transport="stdio")
