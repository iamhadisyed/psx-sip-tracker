#!/usr/bin/env python3
"""Fetch PSX quotes and push them to the Apps Script Prices API."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone
from typing import Any

REQUEST_TIMEOUT = 60
CLOSE_COLUMNS = ("close", "Close", "price")
DATE_COLUMNS = ("date", "Date", "datetime", "time")
HISTORY_DAYS = 90
DPS_COMPANY_URL = "https://dps.psx.com.pk/company/{symbol}"
DPS_HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; PSX-SIP-Tracker/1.0)",
    "Accept": "text/html,application/xhtml+xml",
}
QUOTE_CLOSE_RE = re.compile(
    r'<div class="quote__close">\s*(?:Rs\.?)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*</div>',
    re.IGNORECASE,
)
QUOTE_CHANGE_RE = re.compile(
    r'<div class="change__percent">\s*\(\s*([+-]?[0-9]+(?:\.[0-9]+)?)%\s*\)',
    re.IGNORECASE,
)
QUOTE_DATE_RE = re.compile(
    r'<div class="quote__date">[^<]*As of\s+(?:[A-Za-z]{3},\s+)?([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})',
    re.IGNORECASE,
)
MONTHS = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}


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
        number = float(str(value).replace(",", "").strip())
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


def first_text(row: Any, columns: tuple[str, ...]) -> str:
    for column in columns:
        if hasattr(row, "get"):
            raw = row.get(column)
        elif hasattr(row, "__contains__") and column in row:
            raw = row[column]
        else:
            raw = None
        if raw is None:
            continue
        text = str(raw).strip()
        if text and text.lower() != "nan":
            return text
    return ""


def normalize_date(value: Any) -> str:
    if value is None:
        return ""
    if hasattr(value, "strftime"):
        try:
            return value.strftime("%Y-%m-%d")
        except (ValueError, OSError):
            pass
    text = str(value).strip()
    if not text or text.lower() == "nan":
        return ""
    iso = re.match(r"^(\d{4}-\d{2}-\d{2})", text)
    if iso:
        return iso.group(1)
    parsed = QUOTE_DATE_RE.search(f'<div class="quote__date">As of {text}')
    if parsed:
        return quote_date_iso(parsed.group(1), parsed.group(2), parsed.group(3))
    return ""


def quote_date_iso(month: str, day: str, year: str) -> str:
    month_number = MONTHS.get(month[:3].lower())
    if not month_number:
        return ""
    try:
        return datetime(int(year), month_number, int(day)).strftime("%Y-%m-%d")
    except ValueError:
        return ""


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


def company_quote_html(html: str) -> str:
    start = html.find('class="company__quote"')
    if start < 0:
        start = html.find("class='company__quote'")
    if start < 0:
        return html
    end = html.find('class="quote__stats"', start)
    if end < 0:
        end = start + 5000
    return html[start:end]


def quote_from_dps(symbol: str) -> tuple[float, float, str] | None:
    import requests

    response = requests.get(
        DPS_COMPANY_URL.format(symbol=symbol),
        headers=DPS_HEADERS,
        timeout=REQUEST_TIMEOUT,
    )
    response.raise_for_status()
    block = company_quote_html(response.text)
    close_match = QUOTE_CLOSE_RE.search(block)
    if not close_match:
        return None
    price = as_float(close_match.group(1))
    if price is None or price <= 0:
        return None
    change = 0.0
    change_match = QUOTE_CHANGE_RE.search(block)
    if change_match:
        parsed_change = as_float(change_match.group(1))
        if parsed_change is not None:
            change = parsed_change
    price_date = ""
    date_match = QUOTE_DATE_RE.search(block)
    if date_match:
        price_date = quote_date_iso(date_match.group(1), date_match.group(2), date_match.group(3))
    return price, change, price_date


def quote_from_close(symbol: str) -> tuple[float, float, str] | None:
    points = history_points(symbol)
    if not points:
        return None
    price_date, price = points[-1]
    change = 0.0
    if len(points) >= 2:
        previous = points[-2][1]
        if previous > 0:
            change = ((price - previous) / previous) * 100
    return price, change, price_date


def history_points(symbol: str) -> list[tuple[str, float]]:
    import psxdata

    history = psxdata.stocks(symbol, cache=False)
    if history is None or getattr(history, "empty", True):
        return []
    points: list[tuple[str, float]] = []
    for index in range(len(history)):
        row = history.iloc[index]
        price = first_number(row, CLOSE_COLUMNS)
        price_date = normalize_date(first_text(row, DATE_COLUMNS) or getattr(row, "name", ""))
        if price is None or price <= 0:
            continue
        points.append((price_date, price))
    dated = [point for point in points if point[0]]
    if dated:
        dated.sort(key=lambda item: item[0])
        return dated
    points.reverse()
    return points


def closes_for_indicators(symbol: str, price: float, price_date: str) -> list[float]:
    points = history_points(symbol)
    if price_date:
        points = [point for point in points if not point[0] or point[0] <= price_date]
        if points and points[-1][0] == price_date:
            points[-1] = (price_date, price)
        else:
            points.append((price_date, price))
    elif not points or abs(points[-1][1] - price) > 1e-9:
        points.append((price_date, price))
    closes = [close for _, close in points]
    return closes[-HISTORY_DAYS:]


def rsi_14(closes: list[float]) -> float | None:
    if len(closes) < 15:
        return None
    gains = 0.0
    losses = 0.0
    for index in range(1, 15):
        change = closes[index] - closes[index - 1]
        if change >= 0:
            gains += change
        else:
            losses -= change
    avg_gain = gains / 14
    avg_loss = losses / 14
    for index in range(15, len(closes)):
        change = closes[index] - closes[index - 1]
        gain = change if change > 0 else 0.0
        loss = -change if change < 0 else 0.0
        avg_gain = ((avg_gain * 13) + gain) / 14
        avg_loss = ((avg_loss * 13) + loss) / 14
    if avg_loss == 0:
        return 100.0 if avg_gain > 0 else 50.0
    relative = avg_gain / avg_loss
    return round(100 - (100 / (1 + relative)), 1)


def ma_50(closes: list[float]) -> float | None:
    if len(closes) < 50:
        return None
    window = closes[-50:]
    return round(sum(window) / 50, 2)


def tech_signal(price: float, rsi: float | None, ma: float | None) -> str | None:
    if rsi is None:
        return None
    if rsi < 30:
        return "Oversold"
    if rsi < 45 or (ma is not None and price < ma and rsi <= 55):
        return "Dip"
    if rsi > 70:
        return "Overbought"
    return "Neutral"


def attach_indicators(symbol: str, row: dict[str, Any]) -> dict[str, Any]:
    try:
        closes = closes_for_indicators(symbol, float(row["current_price"]), str(row.get("price_date") or ""))
        rsi = rsi_14(closes)
        ma = ma_50(closes)
        signal = tech_signal(float(row["current_price"]), rsi, ma)
        if rsi is not None:
            row["rsi_14"] = rsi
        if ma is not None:
            row["ma_50"] = ma
        if signal:
            row["tech_signal"] = signal
        row["price"] = row["current_price"]
    except Exception as exc:  # noqa: BLE001 - keep the batch alive if history fails
        print(f"WARN: indicators failed for {symbol}: {exc}")
        row["price"] = row["current_price"]
    return row


def build_price_row(symbol: str, price: float, change: float, price_date: str, source: str) -> dict[str, Any]:
    return attach_indicators(symbol, {
        "symbol": symbol,
        "current_price": round(price, 4),
        "price": round(price, 4),
        "day_change_pct": round(change, 4),
        "updated_at": utc_now(),
        "price_date": price_date,
        "source": source,
    })


def fetch_symbol_price(symbol: str) -> dict[str, Any] | None:
    try:
        live = quote_from_dps(symbol)
        if live:
            price, change, price_date = live
            return build_price_row(symbol, price, change, price_date, "dps_quote")
    except Exception as exc:  # noqa: BLE001 - keep the batch alive if one ticker fails
        print(f"WARN: DPS quote failed for {symbol}: {exc}")

    try:
        fallback = quote_from_close(symbol)
        if fallback:
            price, change, price_date = fallback
            print(f"INFO: using latest historical close for {symbol}")
            return build_price_row(symbol, price, change, price_date, "history_close")
    except Exception as exc:  # noqa: BLE001
        print(f"WARN: close fallback failed for {symbol}: {exc}")

    return None


def log_symbol(row: dict[str, Any]) -> None:
    rsi = row.get("rsi_14")
    ma = row.get("ma_50")
    print(
        f"[{row['symbol']}] price={row['current_price']} source={row['source']} "
        f"price_date={row.get('price_date') or ''} rsi_14={'' if rsi is None else rsi} "
        f"ma_50={'' if ma is None else ma}"
    )


def post_prices(apps_script_url: str, sync_token: str, prices: list[dict[str, Any]]) -> Any:
    rows = []
    for item in prices:
        row = {
            "symbol": item["symbol"],
            "current_price": item["current_price"],
            "price": item.get("price", item["current_price"]),
            "day_change_pct": item["day_change_pct"],
            "updated_at": item["updated_at"],
            "price_date": item.get("price_date") or "",
        }
        if item.get("rsi_14") is not None:
            row["rsi_14"] = item["rsi_14"]
        if item.get("ma_50") is not None:
            row["ma_50"] = item["ma_50"]
        if item.get("tech_signal"):
            row["tech_signal"] = item["tech_signal"]
        rows.append(row)
    payload = {
        "action": "update_prices",
        "sync_token": sync_token,
        "prices": rows,
    }
    import requests

    response = requests.post(
        apps_script_url,
        data=json.dumps(payload),
        headers={"Content-Type": "text/plain;charset=utf-8"},
        timeout=REQUEST_TIMEOUT,
    )
    return response


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Fetch PSX quotes and update the Prices sheet.")
    parser.add_argument("--dry-run", action="store_true", help="Fetch quotes and print them without posting.")
    parser.add_argument("--symbol", action="append", default=[], help="Limit the run to one or more symbols.")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    requested = [str(symbol).strip().upper() for symbol in args.symbol if str(symbol).strip()]
    apps_script_url = ""
    sync_token = ""
    if not args.dry_run:
        apps_script_url = require_env("APPS_SCRIPT_URL")
        sync_token = require_env("SYNC_TOKEN")

    try:
        import requests  # noqa: F401
    except ImportError as exc:
        print(f"ERROR: missing dependency ({exc}). Run: pip install -r scripts/requirements.txt", file=sys.stderr)
        return 1

    if not args.dry_run:
        try:
            import psxdata  # noqa: F401
        except ImportError as exc:
            print(f"ERROR: missing dependency ({exc}). Run: pip install -r scripts/requirements.txt", file=sys.stderr)
            return 1

    if requested:
        symbols = requested
    else:
        if args.dry_run:
            print("ERROR: --dry-run requires --symbol, or set APPS_SCRIPT_URL and SYNC_TOKEN.", file=sys.stderr)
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
        log_symbol(row)

    print(f"fetched {len(prices)} / {len(symbols)} symbols")
    if skipped:
        print("skipped symbols: " + ", ".join(skipped))

    if not prices:
        print("ERROR: no prices fetched; skipping Apps Script update.", file=sys.stderr)
        return 1

    if args.dry_run:
        print("dry-run: skipped Apps Script update")
        return 0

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
