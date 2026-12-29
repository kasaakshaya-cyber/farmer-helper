"""Live Open-Meteo geocoding and weather forecast service."""

from __future__ import annotations

from typing import Any
import httpx

WMO_CODES = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    51: "Light drizzle",
    53: "Moderate drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Heavy rain showers",
    95: "Thunderstorm",
}

PLACE_ALIASES = {
    "నరసరావుపేట": "Narasaraopet",
    "గుంటూరు": "Guntur",
    "విజయవాడ": "Vijayawada",
    "చిలకలూరిపేట": "Chilakaluripet",
    "తెనాలి": "Tenali",
    "హైదరాబాద్": "Hyderabad",
}


def _normalize_place(place: str) -> str:
    cleaned = place.strip()
    for te, en in PLACE_ALIASES.items():
        if te in cleaned:
            return en
    return cleaned


async def get_live_weather(place: str, days: int = 7) -> dict[str, Any]:
    target = _normalize_place(place)
    safe_days = max(1, min(int(days), 7))

    async with httpx.AsyncClient(timeout=10.0) as client:
        geo_resp = await client.get(
            "https://geocoding-api.open-meteo.com/v1/search",
            params={"name": target, "count": 5, "language": "en", "format": "json"},
        )
        geo_resp.raise_for_status()
        results = geo_resp.json().get("results") or []
        if not results:
            raise ValueError(f"Location '{place}' not found in Open-Meteo geocoding.")
        best = next((r for r in results if r.get("country_code") == "IN"), results[0])

        wx_resp = await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": best["latitude"],
                "longitude": best["longitude"],
                "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
                "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max",
                "timezone": best.get("timezone") or "Asia/Kolkata",
                "forecast_days": safe_days,
            },
        )
        wx_resp.raise_for_status()
        data = wx_resp.json()

    daily = data.get("daily", {})
    forecast = [
        {
            "date": date,
            "temp_max": daily["temperature_2m_max"][i],
            "temp_min": daily["temperature_2m_min"][i],
            "rain_probability": daily["precipitation_probability_max"][i],
            "precipitation_sum": daily["precipitation_sum"][i],
            "wind_speed_max": daily["wind_speed_10m_max"][i],
            "condition": WMO_CODES.get(daily["weather_code"][i], f"Code {daily['weather_code'][i]}"),
        }
        for i, date in enumerate(daily.get("time", []))
    ]
    current = data.get("current", {})
    return {
        "location": best["name"],
        "admin1": best.get("admin1"),
        "country": best.get("country"),
        "source": "Open-Meteo Live Weather API",
        "current": {
            "temperature": current.get("temperature_2m"),
            "humidity": current.get("relative_humidity_2m"),
            "wind_speed": current.get("wind_speed_10m"),
            "precipitation": current.get("precipitation"),
            "condition": WMO_CODES.get(current.get("weather_code", 0), "Clear"),
        },
        "forecast": forecast,
    }


def derive_weather_warnings(weather: dict[str, Any]) -> list[dict[str, Any]]:
    warnings: list[dict[str, Any]] = []
    for day in weather.get("forecast", [])[:3]:
        if day["precipitation_sum"] >= 20 or day["rain_probability"] >= 70:
            warnings.append(
                {
                    "type": "rain",
                    "date": day["date"],
                    "message": f"High rain chance ({day['rain_probability']}%, {day['precipitation_sum']} mm). Ensure clear drainage.",
                    "is_official_government_alert": False,
                }
            )
        if day["wind_speed_max"] >= 30:
            warnings.append(
                {
                    "type": "wind",
                    "date": day["date"],
                    "message": f"Strong winds up to {day['wind_speed_max']} km/h expected.",
                    "is_official_government_alert": False,
                }
            )
        if day["temp_max"] >= 38:
            warnings.append(
                {
                    "type": "heat",
                    "date": day["date"],
                    "message": f"High daytime temperature up to {day['temp_max']}°C expected.",
                    "is_official_government_alert": False,
                }
            )
    return warnings
