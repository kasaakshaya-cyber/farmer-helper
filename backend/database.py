"""SQLite database helper for Farmer Helper (Python standalone backend).
Tables: farmers, fields, diagnoses, crops, market_prices, officers.
"""

from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "data" / "sample_data.json"
DB_PATH = Path(os.getenv("DATABASE_PATH", str(BASE_DIR / "data" / "farmer_helper.db")))


def get_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS farmers (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                village TEXT NOT NULL,
                language TEXT NOT NULL DEFAULT 'te',
                crops_json TEXT NOT NULL DEFAULT '[]',
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS fields (
                id TEXT PRIMARY KEY,
                farmer_id TEXT NOT NULL,
                crop TEXT NOT NULL,
                soil_type TEXT NOT NULL,
                sowing_date TEXT NOT NULL,
                FOREIGN KEY (farmer_id) REFERENCES farmers(id)
            );
            CREATE TABLE IF NOT EXISTS diagnoses (
                id TEXT PRIMARY KEY,
                field_id TEXT,
                image_url TEXT,
                result_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS crops (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                telugu_name TEXT,
                season TEXT,
                suitable_soil TEXT,
                water_requirement TEXT,
                payload_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS market_prices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                crop TEXT NOT NULL,
                market TEXT NOT NULL,
                min_price INTEGER NOT NULL,
                max_price INTEGER NOT NULL,
                modal_price INTEGER NOT NULL,
                unit TEXT NOT NULL,
                data_source TEXT NOT NULL,
                data_date TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS officers (
                id TEXT PRIMARY KEY,
                district TEXT NOT NULL,
                mandal TEXT NOT NULL,
                officer_name TEXT NOT NULL,
                designation TEXT,
                office_address TEXT NOT NULL,
                contact_number TEXT NOT NULL,
                is_demo INTEGER NOT NULL DEFAULT 1
            );
            """
        )

        # Seed only if crops table is empty
        count = conn.execute("SELECT COUNT(*) FROM crops").fetchone()[0]
        if count == 0 and DATA_FILE.exists():
            seed = json.loads(DATA_FILE.read_text(encoding="utf-8"))
            for c in seed.get("crops", []):
                conn.execute(
                    "INSERT INTO crops (id, name, telugu_name, season, suitable_soil, water_requirement, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (
                        c["id"],
                        c["name"],
                        c.get("telugu_name", ""),
                        c.get("season", ""),
                        c.get("suitable_soil", ""),
                        c.get("water_requirement", ""),
                        json.dumps(c, ensure_ascii=False),
                    ),
                )
            for mp in seed.get("market_prices", []):
                conn.execute(
                    "INSERT INTO market_prices (crop, market, min_price, max_price, modal_price, unit, data_source, data_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        mp["crop"],
                        mp["market"],
                        mp["min_price"],
                        mp["max_price"],
                        mp["modal_price"],
                        mp["unit"],
                        mp["data_source"],
                        mp["data_date"],
                    ),
                )
            for off in seed.get("officers", []):
                conn.execute(
                    "INSERT INTO officers (id, district, mandal, officer_name, designation, office_address, contact_number, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        off["id"],
                        off["district"],
                        off["mandal"],
                        off["officer_name"],
                        off.get("designation", "Mandal Agriculture Officer"),
                        off["office_address"],
                        off["contact_number"],
                        1 if off.get("is_demo", True) else 0,
                    ),
                )
            for f in seed.get("farmers", []):
                conn.execute(
                    "INSERT OR IGNORE INTO farmers (id, name, village, language, crops_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (
                        f["id"],
                        f["name"],
                        f["village"],
                        f.get("language", "te"),
                        json.dumps(f.get("crops", []), ensure_ascii=False),
                        f.get("updated_at", datetime.now(timezone.utc).isoformat()),
                    ),
                )
            for fld in seed.get("fields", []):
                conn.execute(
                    "INSERT OR IGNORE INTO fields (id, farmer_id, crop, soil_type, sowing_date) VALUES (?, ?, ?, ?, ?)",
                    (fld["id"], fld["farmer_id"], fld["crop"], fld["soil_type"], fld["sowing_date"]),
                )
        conn.commit()


def get_crop(crop_query: str) -> dict[str, Any] | None:
    aliases = {
        "మిర్చి": "chilli", "mirchi": "chilli",
        "పత్తి": "cotton", "patti": "cotton",
        "వరి": "paddy", "rice": "paddy",
        "మొక్కజొన్న": "maize", "corn": "maize",
        "వేరుశనగ": "groundnut", "peanut": "groundnut",
        "టమాట": "tomato", "టొమాటో": "tomato",
    }
    q = crop_query.strip().lower()
    mapped = aliases.get(q, q)
    with get_conn() as conn:
        row = conn.execute(
            "SELECT payload_json FROM crops WHERE lower(id)=? OR lower(name)=? OR lower(name) LIKE ? OR lower(telugu_name)=?",
            (mapped, mapped, f"%{mapped}%", q),
        ).fetchone()
    return json.loads(row["payload_json"]) if row else None


def get_market_price(crop: str, market: str) -> dict[str, Any] | None:
    crop_rec = get_crop(crop)
    if not crop_rec:
        return None
    market_aliases = {"గుంటూరు": "guntur", "విజయవాడ": "vijayawada", "చిలకలూరిపేట": "chilakaluripet"}
    m_norm = market_aliases.get(market.strip().lower(), market.strip().lower())
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM market_prices WHERE lower(crop)=? AND lower(market)=?",
            (crop_rec["name"].lower(), m_norm),
        ).fetchone()
    return dict(row) if row else None


def compare_prices(crop: str) -> dict[str, Any] | None:
    crop_rec = get_crop(crop)
    if not crop_rec:
        return None
    with get_conn() as conn:
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM market_prices WHERE lower(crop)=? ORDER BY modal_price DESC",
                (crop_rec["name"].lower(),),
            ).fetchall()
        ]
    if not rows:
        return None
    return {
        "crop": crop_rec["name"],
        "data_source": "DEMO DATA – NOT LIVE MARKET PRICES",
        "markets": rows,
        "highest": rows[0],
        "lowest": rows[-1],
    }


def find_officers(mandal: str) -> list[dict[str, Any]]:
    aliases = {
        "నరసరావుపేట": "narasaraopet",
        "చిలకలూరిపేట": "chilakaluripet",
        "గుంటూరు": "guntur",
        "తెనాలి": "tenali",
        "విజయవాడ": "vijayawada",
        "మైలవరం": "mylavaram",
    }
    q = aliases.get(mandal.strip(), mandal.strip()).lower()
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM officers WHERE lower(mandal) LIKE ? OR lower(district) LIKE ?",
            (f"%{q}%", f"%{q}%"),
        ).fetchall()
    return [dict(r) for r in rows]


def save_profile(name: str, village: str, crops: list[str], language: str = "te") -> dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO farmers (id, name, village, language, crops_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            ("farmer-1", name, village, language, json.dumps(crops, ensure_ascii=False), now),
        )
        conn.commit()
    return {"id": "farmer-1", "name": name, "village": village, "language": language, "crops": crops, "updated_at": now}
