#!/usr/bin/env python3
"""Fetch PSX quotes and push them to the Apps Script Prices API."""

from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone
from typing import Any

REQUEST_TIMEOUT = 60
PRICE_COLUMNS = ("price", "current_price", "close", "Close")
CHANGE_COLUMNS = ("change_pct", "day_change_pct", "change_percent", "pct_change")
CLOSE_COLUMNS = ("close", "Close", "price")


def require_env(name: str) -> str:
    value = (os.environ.get(name) or "").strip()
    if not value:
        print(f"ERROR: {name} is missing. Set it in the environment or GitHub Actions secrets.", file=sys.stderr)
        sys.exit(1)
    return value


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def as_float(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if number != number:  # NaN
        return None
    return number


def first_number(row: Any, columns: tuple[str, ...]) -> float | None:
    for column in columns:
        if hasattr(row, "get"):
            raw = row.get(column)
        elif hasattr(row, "__contains__") and column in row:
            raw = row[column]
        else:
            raw = None
        number = as_float(raw)
        if number is not None:
            return number
    return None


def parse_json_response(response: Any) -> dict[str, Any]:
    try:
        payload = response.json()
    except ValueError as exc:
        raise RuntimeError(f"Apps Script did not return JSON (HTTP {response.status_code}).") from exc
    if not isinstance(payload, dict):
        raise RuntimeError("Apps Script returned a non-object JSON payload.")
    return payload


def fetch_symbols(apps_script_url: str, sync_token: str) -> list[str]:
    import requests

    response = requests.get(
        apps_script_url,
        params={"action": "get_symbols", "sync_token": sync_token},
        timeout=REQUEST_TIMEOUT,
    )
    response.raise_for_status()
    payload = parse_json_response(response)
    if payload.get("ok") is False:
        raise RuntimeError(str(payload.get("error") or "get_symbols failed."))
    symbols = payload.get("symbols") or []
    if not isinstance(symbols, list) or not symbols:
        raise RuntimeError("get_symbols returned no active symbols.")
    return [str(symbol).strip().upper() for symbol in symbols if str(symbol).strip()]


def quote_from_live(symbol: str) -> tuple[float, float] | None:
    import psxdata

    quote = psxdata.quote(symbol, cache=False)
    if quote is None or getattr(quote, "empty", True):
        return None
    row = quote.iloc[0]
    price = first_number(row, PRICE_COLUMNS)
    if price is None or price <= 0:
        return None
    change = first_number(row, CHANGE_COLUMNS)
    return price, 0.0 if change is None else change


def quote_from_close(symbol: str) -> tuple[float, float] | None:
    import psxdata

    history = psxdata.stocks(symbol, cache=False)
    if history is None or getattr(history, "empty", True):
        return None
    last = history.iloc[-1]
    price = first_number(last, CLOSE_COLUMNS)
    if price is None or price <= 0:
        return None
    change = 0.0
    if len(history) >= 2:
        previous = first_number(history.iloc[-2], CLOSE_COLUMNS)
        if previous and previous > 0:
            change = ((price - previous) / previous) * 100
    return price, change


def fetch_symbol_price(symbol: str) -> dict[str, Any] | None:
    import psxdata

    try:
        live = quote_from_live(symbol)
        if live:
            price, change = live
            return {
                "symbol": symbol,
                "current_price": round(price, 4),
                "day_change_pct": round(change, 4),
                "updated_at": utc_now(),
                "source": "quote",
            }
    except Exception as exc:  # noqa: BLE001 - keep the batch alive if one ticker fails
        print(f"WARN: live quote failed for {symbol}: {exc}")

    try:
        fallback = quote_from_close(symbol)
        if fallback:
            price, change = fallback
            print(f"INFO: using latest close for {symbol}")
            return {
                "symbol": symbol,
                "current_price": round(price, 4),
                "day_change_pct": round(change, 4),
                "updated_at": utc_now(),
                "source": "close",
            }
    except Exception as exc:  # noqa: BLE001
        print(f"WARN: close fallback failed for {symbol}: {exc}")

    return None


def post_prices(apps_script_url: str, sync_token: str, prices: list[dict[str, Any]]) -> Any:
    payload = {
        "action": "update_prices",
        "sync_token": sync_token,
        "prices": [
            {
                "symbol": item["symbol"],
                "current_price": item["current_price"],
                "day_change_pct": item["day_change_pct"],
                "updated_at": item["updated_at"],
            }
            for item in prices
        ],
    }
    import requests

    response = requests.post(
        apps_script_url,
        data=json.dumps(payload),
        headers={"Content-Type": "text/plain;charset=utf-8"},
        timeout=REQUEST_TIMEOUT,
    )
    return response


def main() -> int:
    apps_script_url = require_env("APPS_SCRIPT_URL")
    sync_token = require_env("SYNC_TOKEN")
    try:
        import psxdata  # noqa: F401
        import requests  # noqa: F401
    except ImportError as exc:
        print(f"ERROR: missing dependency ({exc}). Run: pip install -r scripts/requirements.txt", file=sys.stderr)
        return 1

    symbols = fetch_symbols(apps_script_url, sync_token)
    print(f"Active symbols: {len(symbols)}")

    prices: list[dict[str, Any]] = []
    skipped: list[str] = []
    for symbol in symbols:
        row = fetch_symbol_price(symbol)
        if row is None:
            skipped.append(symbol)
            print(f"SKIP: {symbol}")
            continue
        prices.append(row)
        print(
            f"OK: {symbol} {row['current_price']} "
            f"({row['day_change_pct']}%) via {row['source']}"
        )

    print(f"fetched {len(prices)} / {len(symbols)} symbols")
    if skipped:
        print("skipped symbols: " + ", ".join(skipped))

    if not prices:
        print("ERROR: no prices fetched; skipping Apps Script update.", file=sys.stderr)
        return 1

    response = post_prices(apps_script_url, sync_token, prices)
    print(f"Apps Script HTTP status: {response.status_code}")
    try:
        body = parse_json_response(response)
        print(f"Apps Script response: ok={body.get('ok')} updated={body.get('updated')} error={body.get('error')}")
        if body.get("ok") is False:
            return 1
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    if response.status_code >= 400:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
