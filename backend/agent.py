"""Gemini AI Agent connected dynamically to Farmer Helper MCP Server."""

from __future__ import annotations

import os
from typing import Any
from google import genai
from google.genai import types
import mcp_client

SYSTEM_INSTRUCTION = """You are Farmer Helper AI, an intelligent agriculture assistant designed to help Indian farmers.
1. Understand Telugu script, Romanized Telugu, and English.
2. Autonomously discover and call relevant MCP tools (multiple tools per turn when helpful).
3. Respond in the same language as the user in short, practical sentences.
4. Never invent weather, market prices, crop details, or officer contacts.
5. Never recommend pesticide names, quantities, or doses. Refer chemical questions to the local agriculture officer.
6. Always label sample market prices as DEMO DATA – NOT LIVE MARKET PRICES.
"""


async def run_agent(message: str, language: str = "en") -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    client = genai.Client(api_key=api_key)
    discovered = await mcp_client.list_mcp_tools()
    tool_logs: list[dict[str, Any]] = []

    declarations = [
        types.FunctionDeclaration(
            name=t["name"],
            description=t["description"],
            parameters=t["inputSchema"],
        )
        for t in discovered
    ]

    contents: list[Any] = [message]
    config = types.GenerateContentConfig(
        system_instruction=f"{SYSTEM_INSTRUCTION}\nPreferred UI language: {language}",
        tools=[types.Tool(function_declarations=declarations)],
    )

    final_text = ""
    for _ in range(4):
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=contents,
            config=config,
        )
        calls = response.function_calls or []
        if not calls:
            final_text = response.text or ""
            break

        contents.append(response.candidates[0].content)
        fn_responses = []
        for fc in calls:
            args = dict(fc.args or {})
            output = await mcp_client.call_mcp_tool(fc.name, args)
            tool_logs.append({"tool": fc.name, "arguments": args})
            fn_responses.append(
                types.Part.from_function_response(name=fc.name, response={"result": output})
            )
        contents.append(types.Content(role="user", parts=fn_responses))

    return {"reply": final_text, "tool_calls": tool_logs, "discovered_tool_count": len(discovered)}
