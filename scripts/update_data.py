#!/usr/bin/env python3
"""Refetch daily bars for every code in universe.json and write data/stocks.json and data/data.js.

Source: Yahoo Finance chart API (no key). Backup: Stooq daily CSV. A code that fails on both keeps its
previous rows. The run fails (exit 1) when more than a fifth of the codes fail, so a broken source never
replaces good data with an empty page."""
import csv, datetime, io, json, os, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (compatible; cleartrade-screener)"}
KEEP = 60


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8")


def from_yahoo(sym, market):
    tz = datetime.timezone(datetime.timedelta(hours=9 if market == "jp" else -5))
    for host in ("query1", "query2"):
        try:
            j = json.loads(get(f"https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.request.quote(sym)}?range=3mo&interval=1d"))
            res = j["chart"]["result"][0]; q = res["indicators"]["quote"][0]
            rows = []
            for i, ts in enumerate(res["timestamp"]):
                o, h, l, c, v = (q[k][i] for k in ("open", "high", "low", "close", "volume"))
                if None in (o, h, l, c): continue
                d = datetime.datetime.fromtimestamp(ts, tz).date().isoformat()
                rows.append([d, round(o, 4), round(max(h, o, c), 4), round(min(l, o, c), 4), round(c, 4), int(v or 0)])
            if len(rows) >= 25: return rows, "Yahoo"
        except Exception as e:
            print(f"  yahoo {host} {sym}: {e}")
    return None, None


def from_stooq(sym):
    try:
        text = get(f"https://stooq.com/q/d/l/?s={urllib.request.quote(sym)}&i=d")
        rows = []
        for r in csv.DictReader(io.StringIO(text)):
            try:
                o, h, l, c = (float(r[k]) for k in ("Open", "High", "Low", "Close"))
                rows.append([r["Date"], o, max(h, o, c), min(l, o, c), c, int(float(r.get("Volume") or 0))])
            except (KeyError, ValueError):
                continue
        rows = rows[-KEEP:]
        if len(rows) >= 25: return rows, "Stooq"
    except Exception as e:
        print(f"  stooq {sym}: {e}")
    return None, None


def main():
    uni = json.load(open(os.path.join(ROOT, "universe.json")))
    old = {}
    p = os.path.join(ROOT, "data", "stocks.json")
    if os.path.exists(p):
        old = {s["code"]: s for s in json.load(open(p))["stocks"]}
    out, failed, used = [], [], set()
    for u in uni:
        rows, src = from_yahoo(u["yahoo"], u["market"])
        if not rows:
            rows, src = from_stooq(u["stooq"])
        if not rows:
            failed.append(u["code"])
            rows = old.get(u["code"], {}).get("rows", [])
        else:
            used.add(src)
        rows = sorted({r[0]: r for r in rows}.values())[-KEEP:]
        it = {"code": u["code"], "name": u["name"], "market": u["market"], "rows": rows}
        if u.get("index"): it["index"] = True
        out.append(it)
        time.sleep(0.4)
        print(u["code"], len(rows), rows[-1][0] if rows else "-", src or "kept old")
    if len(failed) > len(uni) / 5:
        print("FAILED: too many codes could not be fetched:", ", ".join(failed)); sys.exit(1)
    if any(len(s["rows"]) < 25 for s in out):
        print("FAILED: a code has fewer than 25 days:", [s["code"] for s in out if len(s["rows"]) < 25]); sys.exit(1)
    now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
    data = {"source": "・".join(sorted(used)) + "の日足" if used else "前回の日足", "fetched": now + "（日本時間）", "stocks": out}
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    open(p, "w").write(js)
    open(os.path.join(ROOT, "data", "data.js"), "w").write("window.CT_DATA=" + js + ";\n")
    print("wrote", len(out), "codes; failed:", failed or "none")


if __name__ == "__main__":
    main()
