#!/usr/bin/env python3
"""Refetch daily bars for every stock of one market (jp, us or all) from the Yahoo Finance chart API.

- Every stock in universe_<market>.json, plus the core codes in universe.json (indices and the 52 stocks
  that the page's detailed sections use).
- Writes /tmp/bars_<market>.json for summarize.js, and updates the core codes in data/stocks.json and data/data.js.
- A stock that can't be fetched keeps its previous summary (summarize.js marks it as old).
- Exits 1 without writing when more than a fifth of a market fails, so a broken source never empties the page."""
import concurrent.futures as cf, datetime, json, os, random, sys, threading, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (compatible; cleartrade-screener)"}
KEEP = 60
WORKERS = int(os.environ.get("WORKERS", "6"))
lock = threading.Lock()
pause_until = [0.0]


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8")


def bars(sym, market):
    tz = datetime.timezone(datetime.timedelta(hours=9 if market == "jp" else -5))
    path = f"/v8/finance/chart/{urllib.parse.quote(sym)}?range=3mo&interval=1d"
    last = None
    for attempt in range(6):
        w = pause_until[0] - time.time()
        if w > 0: time.sleep(w)
        host = "query1" if attempt % 2 == 0 else "query2"
        try:
            j = json.loads(get(f"https://{host}.finance.yahoo.com{path}"))
            res = (j.get("chart") or {}).get("result") or []
            if not res: return None, "no data"
            res = res[0]; q = ((res.get("indicators") or {}).get("quote") or [{}])[0]; ts = res.get("timestamp") or []
            rows = []
            for i, t in enumerate(ts):
                o, h, l, c, v = ((q.get(k) or [None] * len(ts))[i] for k in ("open", "high", "low", "close", "volume"))
                if None in (o, h, l, c) or c <= 0: continue
                d = datetime.datetime.fromtimestamp(t, tz).date().isoformat()
                rows.append([d, round(o, 4), round(max(h, o, c), 4), round(min(l, o, c), 4), round(c, 4), int(v or 0)])
            rows = sorted({r[0]: r for r in rows}.values())[-KEEP:]
            meta = res.get("meta") or {}
            return {"rows": rows, "en": meta.get("longName") or meta.get("shortName") or ""}, None
        except urllib.error.HTTPError as e:
            last = f"HTTP {e.code}"
            if e.code == 404: return None, last
            if e.code == 429:
                with lock: pause_until[0] = max(pause_until[0], time.time() + 5 * (attempt + 1))
        except Exception as e:
            last = type(e).__name__
        time.sleep(1 + attempt * 2 + random.random())
    return None, last


def main(which):
    core = json.load(open(os.path.join(ROOT, "universe.json")))
    for mk in (["jp", "us"] if which == "all" else [which]):
        uni = json.load(open(os.path.join(ROOT, f"universe_{mk}.json")))
        todo = {u["yahoo"]: u for u in uni}
        # more indexes for the book's first step; they are read only for the index check
        for y in {"jp": ["2516.T"], "us": ["^NDX", "^SOX", "^RUT"]}[mk]:
            todo.setdefault(y, {"code": y, "name": y, "yahoo": y})
        for c in core:
            if c["market"] == mk: todo.setdefault(c["yahoo"], {"code": c["code"], "name": c["name"], "yahoo": c["yahoo"]})
        t0 = time.time(); got, failed = {}, {}
        with cf.ThreadPoolExecutor(WORKERS) as ex:
            futs = {ex.submit(bars, y, mk): y for y in todo}
            for i, f in enumerate(cf.as_completed(futs)):
                y = futs[f]; b, err = f.result()
                if b and b["rows"]: got[y] = b
                else: failed[y] = err or "no rows"
                if i % 500 == 0: print(mk, i, "done", round(time.time() - t0), "s", len(failed), "failed", flush=True)
        print(mk, "fetched", len(got), "failed", len(failed), "in", round(time.time() - t0), "s")
        if len(failed) > len(todo) / 5:
            print("FAILED: too many stocks could not be fetched; nothing was written. Sample:", list(failed.items())[:10]); sys.exit(1)
        json.dump({"market": mk, "bars": got, "failed": failed, "seconds": round(time.time() - t0)}, open(f"/tmp/bars_{mk}.json", "w"))
        p = os.path.join(ROOT, "data", "stocks.json")
        data = json.load(open(p))
        by = {s["code"]: s for s in data["stocks"]}
        for c in core:
            if c["market"] != mk or c["yahoo"] not in got: continue
            old = {r[0]: r for r in by.get(c["code"], {}).get("rows", [])}
            old.update({r[0]: r for r in got[c["yahoo"]]["rows"]})
            it = {"code": c["code"], "name": c["name"], "market": mk, "rows": [old[d] for d in sorted(old)][-KEEP:]}
            if c.get("index"): it["index"] = True
            by[c["code"]] = it
        data["stocks"] = [by[c["code"]] for c in core if c["code"] in by]
        data["source"] = "Yahoo Financeの日足"
        data["fetched"] = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime("%Y-%m-%d %H:%M") + "（日本時間）"
        js = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        open(p, "w").write(js)
        open(os.path.join(ROOT, "data", "data.js"), "w").write("window.CT_DATA=" + js + ";\n")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "all")
