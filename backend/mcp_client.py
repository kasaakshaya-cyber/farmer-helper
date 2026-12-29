"""Official Python MCP Client connecting over stdio to backend/server.py."""

from __future__ import annotations

import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

SERVER_SCRIPT = os.getenv("MCP_SERVER_SCRIPT", str(Path(__file__).resolve().parent / "server.py"))


@asynccontextmanager
async def connect_mcp():
    params = StdioServerParameters(
        command=sys.executable,
        args=[SERVER_SCRIPT],
    )
    async with stdio_client(params) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            await session.initialize()
            yield session


async def list_mcp_tools() -> list[dict[str, Any]]:
    async with connect_mcp() as session:
        result = await session.list_tools()
        return [
            {
                "name": tool.name,
                "description": tool.description,
                "inputSchema": tool.inputSchema,
            }
            for tool in result.tools
        ]


async def call_mcp_tool(name: str, arguments: dict[str, Any]) -> str:
    async with connect_mcp() as session:
        result = await session.call_tool(name, arguments)
        parts = [c.text for c in result.content if hasattr(c, "text")]
        return "\n".join(parts)
