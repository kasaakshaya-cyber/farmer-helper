# Farmer Helper — Smart Agriculture Companion

AI-powered smart agriculture assistant designed for Indian farmers, featuring live Open-Meteo weather forecasts, leaf disease detection from photos, crop & soil recommendations, sample market price comparison, bilingual **Telugu (`te-IN`) & English (`en-IN`)** voice interaction, and **genuine Model Context Protocol (MCP)** integration.

## Architecture

This repository includes both:
1. **Live Full-Stack Web App (Node.js + Express + React + Vite + `@modelcontextprotocol/sdk`)**:
   - Runs directly on port `3000` (`npm run dev`).
   - Uses a genuine MCP Server + MCP Client (`server/mcpServer.ts`) over `InMemoryTransport` (JSON-RPC) with dynamic tool discovery (`listTools()`) and execution (`callTool()`).
   - Connects autonomously to `gemini-helium` via `@google/genai` Interactions API for multi-tool reasoning and multimodal leaf disease diagnosis.
   - Integrates live Open-Meteo Geocoding & 7-day Forecast API (`server/weatherService.ts`).

2. **Standalone Python FastAPI + FastMCP Backend (`/backend/`)**:
   - `backend/server.py` — Official Python `mcp` SDK (`FastMCP`) server exposing all 9 mandatory tools.
   - `backend/mcp_client.py` — Official Python MCP Client over `stdio`.
   - `backend/agent.py` — Autonomous Gemini AI Agent with dynamic MCP tool discovery.
   - `backend/main.py` — FastAPI REST server.
   - `backend/database.py` — SQLite schema (`farmers`, `fields`, `diagnoses`, `crops`, `market_prices`, `officers`).
   - `backend/weather_service.py` — Open-Meteo live weather & threshold warnings.

## Registered MCP Tools

1. `get_weather(place)` — Live weather & 7-day forecast via Open-Meteo.
2. `get_crop_info(crop)` — Growing season, soil, water needs, and cultivation summary.
3. `get_market_price(crop, market)` — Sample demo prices (always labeled DEMO DATA).
4. `find_officer(mandal)` — Fictional sample agriculture officer contacts.
5. `get_rainfall_forecast(place, days)` — Focused daily rainfall probabilities.
6. `compare_market_prices(crop)` — Cross-market comparison across Guntur, Vijayawada, and Chilakaluripet.
7. `get_farming_calendar(crop, season)` — Growth stages and irrigation planning.
8. `get_weather_alerts(place)` — Weather-based threshold warnings (NOT official government alerts).
9. `save_farm_profile(name, place, crops, confirmed)` — Saves farmer details after explicit confirmation.
10. `recommend_crops(soil_type, season)` — Soil + season crop advisor (active on the live server).

## Running the Live Web App

```bash
npm install
npm run dev
```

Set `GEMINI_API_KEY` in `.env` (or in AI Studio **Settings > Secrets**).

## Running the Standalone Python Backend & MCP Server

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env       # Add your GEMINI_API_KEY

# Run FastAPI (automatically launches backend/server.py via MCP stdio client)
uvicorn main:app --reload --port 8000

# Or inspect the MCP Server directly:
python server.py
```

## Safety & Honesty Guarantees

- **No Pesticide Names or Dosages**: The AI agent and leaf disease analyzer never recommend chemical pesticide names or quantities; they refer farmers to the official product label or a local agriculture officer.
- **Low-Confidence Warnings**: Leaf diagnoses below 65% confidence display a clear warning and advise manual inspection.
- **Demo Data Labels**: Sample market prices are always clearly marked `DEMO DATA – NOT LIVE MARKET PRICES` (ready for AGMARKNET/Government API integration). Sample officer contacts are clearly marked as fictional demonstration records.
- **Weather Warnings Disclaimer**: Forecast warnings are clearly distinguished from official government-issued alerts.
