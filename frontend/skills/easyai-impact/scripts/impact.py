"""Summarize one local agent export. Network access requires an explicit --share URL."""
import argparse
import json
import sys
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


def count(value):
    if type(value) is not int or value < 0:
        raise ValueError("Invalid token count in this export.")
    return value


def receipt(agent, identity, day, inputs, outputs):
    if not isinstance(identity, str) or not identity:
        raise ValueError("Missing usage record ID.")
    if max(inputs, outputs) > 2_000_000_000:
        raise ValueError("Token count exceeds the supported size.")
    key = uuid.uuid5(uuid.NAMESPACE_URL, f"easyai:usage:{agent}:{identity}")
    return dict(id=str(key), agent=agent, day=day, input=inputs, output=outputs)


def read_codex(path, day):
    # One fresh codex exec run has one thread.started and one final turn.completed.
    thread = None
    usage = None
    with path.open(encoding="utf-8") as lines:
        for line in lines:
            if not line.strip():
                continue
            event = json.loads(line)
            if event["type"] == "thread.started":
                if thread is not None:
                    raise ValueError("Choose one fresh Codex run per export.")
                thread = event["thread_id"]
            if event["type"] == "turn.completed":
                if usage is not None:
                    raise ValueError("Choose one completed turn per export.")
                usage = event["usage"]
    if not thread or not usage:
        raise ValueError("This file has no completed Codex usage record.")
    return [receipt("codex", thread, day, count(usage["input_tokens"]), count(usage["output_tokens"]))]


def read_export(agent, path, day):
    if agent == "codex":
        return read_codex(path, day)
    with path.open(encoding="utf-8") as stream:
        data = json.load(stream)
    if agent == "claude-code":
        if data.get("type") != "result":
            raise ValueError("Choose a completed Claude Code JSON result.")
        usage = data["usage"]
        inputs = sum(count(usage.get(key, 0)) for key in ("cache_read_input_tokens", "cache_creation_input_tokens"))
        return [receipt(agent, data["uuid"], day, inputs + count(usage["input_tokens"]), count(usage["output_tokens"]))]

    records = {}
    for message in data["messages"]:
        if message["type"] != "assistant" or not message.get("tokens"):
            continue
        usage = message["tokens"]
        inputs = count(usage["input"]) + count(usage["cache"]["read"]) + count(usage["cache"]["write"])
        outputs = count(usage["output"]) + count(usage["reasoning"])
        # OpenCode v2 exports settled messages. Each has a stable ID across later exports.
        item = receipt(agent, message["id"], day, inputs, outputs)
        records[item["id"]] = item
    if not records:
        raise ValueError("No OpenCode v2 assistant messages with reported usage.")
    return list(records.values())


def resource_estimate(inputs, outputs):
    # EasyAI text-inference-2025-v1. The downloadable helper runs standalone.
    wh = inputs * ((2.4 - 0.3) / 10_000) + outputs * (0.3 / 500)
    kwh = wh / 1000
    return {
        "energy": wh,
        "water": kwh * (0.26 / 0.24),
        "co2_kg": kwh * 0.394,
        "cost": kwh * 0.15,
        "searches_2009": wh / 0.3,
    }


def quantity(value, units):
    if value == 0:
        return f"0 {units[0][1]}"
    factor, label = next((unit for unit in units if value >= unit[0]), units[-1])
    return f"{value / factor:,.3g} {label}"


def print_estimate(inputs, outputs):
    impact = resource_estimate(inputs, outputs)
    print("Estimated text inference (all reported input treated as uncached)")
    print("  Electricity     ", quantity(impact["energy"], [(1000, "kWh"), (1, "Wh"), (0.001, "mWh")]))
    print("  Cooling water   ", quantity(impact["water"], [(1, "L"), (0.001, "mL"), (0.000001, "µL")]))
    print("  Electricity CO₂ ", quantity(impact["co2_kg"], [(1, "kg"), (0.001, "g"), (0.000001, "mg")]))
    euros = Decimal(format(impact["cost"], ".3g"))
    print(f"  Electricity cost  €{euros:f} at €0.15/kWh")
    print(f"  Search equivalent {impact['searches_2009']:,.3g} Google searches at 0.3 Wh/search (2009)")
    print("Model, context length, cache reuse, cooling and electricity mix affect actual use.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("agent", choices=["codex", "claude-code", "opencode"])
    parser.add_argument("export", type=Path)
    parser.add_argument("--day", type=date.fromisoformat, help="UTC reporting day (default: file modification day)")
    parser.add_argument("--share", metavar="API_BASE", help="Send numeric receipts to this EasyAI API")
    args = parser.parse_args()
    if args.share:
        url = urlsplit(args.share)
        local = url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1")
        if not url.hostname or (url.scheme != "https" and not local) or url.username or url.password or url.query or url.fragment:
            parser.error("Use an HTTPS API base, or HTTP on localhost.")
    day = args.day or datetime.fromtimestamp(args.export.stat().st_mtime, timezone.utc).date()
    rows = read_export(args.agent, args.export, day.isoformat())
    inputs = sum(row["input"] for row in rows)
    outputs = sum(row["output"] for row in rows)
    print(f"{args.agent} · {day} UTC · {inputs:,} input + {outputs:,} output = {inputs + outputs:,} reported tokens")
    print_estimate(inputs, outputs)
    if not args.share:
        print("Local preview. Sharing is off.")
        return
    endpoint = args.share.rstrip("/") + "/community/agent-usage"
    for row in rows:
        post = Request(endpoint, data=json.dumps(row).encode(), headers={"Content-Type": "application/json"})
        with urlopen(post, timeout=12) as response:
            if response.status != 204:
                raise ValueError("Unexpected response from the Impact service.")
    print("Included in Community Impact.")


if __name__ == "__main__":
    try:
        main()
    except HTTPError as exc:
        sys.exit(f"Impact returned HTTP {exc.code}. Check the reporting day and API address. You can retry the same export.")
    except URLError:
        sys.exit("Could not reach the Impact service. Check the API address and retry the same export.")
    except OSError:
        sys.exit("Could not open the selected export. Check its location and permissions.")
    except (json.JSONDecodeError, KeyError, TypeError, AttributeError):
        sys.exit("Unsupported export format. Use a completed JSON export from the selected agent.")
    except ValueError as exc:
        sys.exit(str(exc))
