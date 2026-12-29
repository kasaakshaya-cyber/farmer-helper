"""FastAPI backend exposing Farmer Helper REST endpoints and MCP Agent."""

from __future__ import annotations

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import agent
import database
import mcp_client
import weather_service

load_dotenv()
database.init_db()

app = FastAPI(title="Farmer Helper API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str
    language: str = "en"


@app.get("/api/mcp/tools")
async def get_tools():
    return {"server": "farmer-helper-mcp", "tools": await mcp_client.list_mcp_tools()}


@app.get("/api/weather")
async def weather(place: str = "Narasaraopet", days: int = 7):
    try:
        data = await weather_service.get_live_weather(place, days=days)
        data["warnings"] = weather_service.derive_weather_warnings(data)
        return data
    except Exception as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.get("/api/markets")
def markets(crop: str = "Chilli"):
    comp = database.compare_prices(crop)
    if not comp:
        raise HTTPException(status_code=404, detail=f"No sample prices for '{crop}'.")
    return comp


@app.get("/api/officers")
def officers(mandal: str = "Narasaraopet"):
    return {"notice": "Fictional sample contacts only.", "officers": database.find_officers(mandal)}


@app.post("/api/assistant/chat")
async def chat(req: ChatRequest):
    try:
        return await agent.run_agent(req.message, language=req.language)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
