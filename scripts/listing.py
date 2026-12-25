#!/usr/bin/env python3
"""Build the list of every stock to search, from official listing sources.

Japan: JPX 東証上場銘柄一覧 (data_j.xlsx), domestic and foreign stocks on Prime, Standard and Growth.
       Left out: ETF/ETN, REIT and other funds, PRO Market, 出資証券.
US:    Nasdaq Trader symbol directory (nasdaqlisted.txt, otherlisted.txt): common stocks and ADRs on
       Nasdaq, NYSE and NYSE American. Left out: ETFs, test issues, warrants, units, rights, preferreds,
       notes and other debt, and NYSE Arca / Cboe / IEX listings. Sector from the Nasdaq stock screener.
Writes universe_jp.json / universe_us.json. If a source can't be read, the previous file is kept."""
import io, json, os, re, sys, unicodedata, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      "Accept": "application/json, text/plain, */*", "Accept-Language": "en-US,en;q=0.9"}
JPX = "https://www.jpx.co.jp/markets/statistics-equities/misc/tvdivq0000001vg2-att/data_j.xlsx"
NASDAQ = "https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt"
OTHER = "https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt"
SCREEN = "https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true"
US_SECTOR = {"Technology": "テクノロジー", "Health Care": "ヘルスケア", "Finance": "金融", "Consumer Discretionary": "一般消費財",
             "Consumer Staples": "生活必需品", "Industrials": "資本財", "Energy": "エネルギー", "Utilities": "公益",
             "Real Estate": "不動産", "Basic Materials": "素材", "Telecommunications": "通信", "Miscellaneous": "その他"}
# The Nasdaq screener gives no sector for these. Berkshire Hathaway is classed as financials in the usual (GICS) classification.
OVERRIDE = {"BRK.A": "金融", "BRK.B": "金融"}
SKIP = re.compile(r"\b(warrants?|units?|rights?|preferred|pfd|notes?|debentures?|bonds?|subordinated)\b|depositary shares? representing|%|\$", re.I)


def get(url, raw=False):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        b = r.read()
    return b if raw else b.decode("utf-8", "replace")


def japan():
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(get(JPX, raw=True)), read_only=True)
    rows = list(wb.worksheets[0].iter_rows(values_only=True))
    head = [str(x) for x in rows[0]]
    col = {k: head.index(k) for k in ("コード", "銘柄名", "市場・商品区分", "33業種区分")}
    out = []
    for r in rows[1:]:
        mk = str(r[col["市場・商品区分"]] or "")
        if not re.search(r"(プライム|スタンダード|グロース).*(内国株式|外国株式)", mk):
            continue
        code = str(r[col["コード"]]).strip()
        if code.endswith(".0"): code = code[:-2]
        sec = str(r[col["33業種区分"]] or "").strip()
        out.append({"code": code, "name": unicodedata.normalize("NFKC", str(r[col["銘柄名"]])).strip(), "sector": sec if sec and sec != "-" else "その他",
                    "seg": mk.split("（")[0], "yahoo": code + ".T"})
    return out


def usa():
    rows = []
    for line in get(NASDAQ).splitlines()[1:]:
        p = line.split("|")
        if len(p) < 8 or p[0].startswith("File Creation"): continue
        if p[3] == "Y" or p[6] == "Y": continue
        rows.append((p[0], p[1], "Nasdaq"))
    for line in get(OTHER).splitlines()[1:]:
        p = line.split("|")
        if len(p) < 8 or p[0].startswith("File Creation"): continue
        if p[4] == "Y" or p[6] == "Y" or p[2] not in ("N", "A"): continue
        rows.append((p[0], p[1], "NYSE" if p[2] == "N" else "NYSE American"))
    sectors = {}
    try:
        j = json.loads(get(SCREEN))
        for r in j["data"]["rows"]:
            sec = (r.get("sector") or "").strip()
            if sec: sectors[r["symbol"].strip().upper()] = US_SECTOR.get(sec, "その他")
        print("nasdaq screener sectors:", len(sectors), "sample keys with a dot or slash:", [k for k in sectors if not k.isalpha()][:10])
    except Exception as e:
        print("nasdaq screener failed, sectors will be その他:", e)
    out, seen = [], set()
    for sym, name, ex in rows:
        if SKIP.search(name) or not re.fullmatch(r"[A-Z]{1,5}([.\-][A-Z]{1,2})?", sym): continue
        if sym in seen: continue
        seen.add(sym)
        nm = re.sub(r"[\s,\-]*(-\s*)?(Class [A-Z]\s+)?(Common Stock|common stock|Ordinary Shares|Subordinate Voting Shares|Common Shares|Capital Stock|American Depositary (Shares|Receipts)|ADS|Depositary Shares)\b.*$", "", name).strip(" ,-")
        out.append({"code": sym, "name": nm, "sector": OVERRIDE.get(sym) or next((sectors[k] for k in (sym, sym.replace(".", "/"), sym.replace(".", "-"), sym.replace(".", "^"), sym.replace(".", "")) if k in sectors), "その他"),
                    "seg": ex, "yahoo": sym.replace(".", "-")})
    return out


def main(which):
    for mk, fn, least in (("jp", japan, 3000), ("us", usa, 3000)):
        if which not in (mk, "all"): continue
        path = os.path.join(ROOT, f"universe_{mk}.json")
        try:
            lst = fn()
            if len(lst) < least: raise ValueError(f"only {len(lst)} rows")
            json.dump(lst, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
            print(mk, "listing:", len(lst))
        except Exception as e:
            print(mk, "listing failed, keeping the previous list:", e)
            if not os.path.exists(path): sys.exit(1)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "all")
