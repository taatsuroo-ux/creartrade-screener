// Score every stock of one market with engine.js (the same code as the page) and write:
//   data/summary_<mk>.js  every stock's figures for the search, the picks and the sector ranking
//   data/widget.json      the small daily result that the iPhone widget reads
// Usage: node scripts/summarize.js jp|us
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
globalThis.window = globalThis; require(ROOT + '/engine.js');
const mk = process.argv[2], B = JSON.parse(fs.readFileSync(`/tmp/bars_${mk}.json`, 'utf8'));
const uni = JSON.parse(fs.readFileSync(`${ROOT}/universe_${mk}.json`, 'utf8'));
const core = JSON.parse(fs.readFileSync(`${ROOT}/universe.json`, 'utf8'));
const JA = Object.fromEntries(core.map(c => [c.yahoo, c.name]));
const D = CT.DEFAULTS, t = mk === 'us' ? Object.assign({}, D, { minPrice: D.minPriceUS, minVol: D.minVolUS, liquidity: D.liqUS, inBig: 20, inMid: 5 }) : D;
const N = t.obsDays, r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const sumPath = `${ROOT}/data/summary_${mk}.js`;
const prev = fs.existsSync(sumPath) ? JSON.parse(fs.readFileSync(sumPath, 'utf8').replace(/^window\.CT_SUM_[A-Z]+=/, '').replace(/;\s*$/, '')) : null;
const prevBy = prev ? Object.fromEntries(prev.stocks.map(s => [s.c, s])) : {};

// index state
const ixSym = mk === 'us' ? 'SPY' : '^N225', ix = B.bars[ixSym];
if (!ix) { console.log('FAILED: no index bars for', ixSym); process.exit(1); }
const ixD = CT.discipline(ix.rows, N), ixC = CT.classify(ixD);

function flags(rows) {
  const f = [], s = rows.slice(-N - 1);
  for (let i = 1; i < s.length; i++) {
    const ch = s[i][4] / s[i - 1][4] - 1;
    if (Math.abs(ch) > 0.4) f.push('jump');
    if (s[i][1] === s[i][2] && s[i][2] === s[i][3] && s[i][3] === s[i][4] && Math.abs(ch) >= 0.1) f.push('limit');
  }
  const c10 = rows.slice(-10).map(r => r[4]);
  if (Math.max(...c10) / Math.min(...c10) < 1.02) f.push('flat');
  return [...new Set(f)];
}
const FLAG = { jump: '株価が大きく飛んだ日がある（株式分割などの可能性）', limit: 'ストップ高・ストップ安の日がある', flat: '値動きがほぼ止まっている（TOBなどの可能性）' };

const items = [], out = [];
for (const u of uni.concat(core.filter(c => c.market === mk && !c.index && !uni.some(x => x.yahoo === c.yahoo)).map(c => ({ code: c.code, name: c.name, sector: 'その他', seg: '', yahoo: c.yahoo })))) {
  const b = B.bars[u.yahoo], base = { c: u.code, n: JA[u.yahoo] || u.name, sec: u.sector, seg: u.seg };
  if (!b) {
    const p = prevBy[u.code];
    out.push(p ? Object.assign({}, p, { old: 1 }) : Object.assign(base, { na: '株価を取得できませんでした' }));
    continue;
  }
  base.en = b.en && b.en !== base.n ? b.en : undefined;
  const rows = b.rows, n = rows.length, last = rows[n - 1];
  Object.assign(base, { dt: last[0], p: r2(last[4]) });
  const zeroV = rows.slice(-N).filter(r => !r[5]).length;
  if (n < 25 || zeroV >= 5) { out.push(Object.assign(base, { na: n < 25 ? `日足が${n}日分しかなく、判定に足りません` : '出来高のない日が多く、判定できません' })); continue; }
  const d = CT.discipline(rows, N), sc = CT.screen(rows, t), a = CT.analyze(rows, t), g = CT.gauges(rows, 10), mv = CT.moves(rows);
  if (!d || !sc) { out.push(Object.assign(base, { na: '判定に足りません' })); continue; }
  const c15 = rows.slice(-N - 1).map(r => r[4]); let pk = c15[0], dd = 0; for (const x of c15) { pk = Math.max(pk, x); dd = Math.max(dd, (1 - x / pk) * 100); }
  const ign = a && a.ig, stop = ign ? a.stop : Math.min(...rows.slice(-5).map(r => r[3]));
  const ex = CT.exposure([ixC.key], d, g, mv);
  const s = Object.assign(base, {
    s: d.score, dir: d.dir, r15: r1(d.ret), d5: r1(sc.d5), v: r1(sc.value), m: d.mess, in: sc.inertia, pl: r1(dd),
    st: a ? a.status : 'none', rr: a && a.rr ? r1(a.rr) : undefined, sp: r2(stop), spp: r1(Math.max(2, (1 - stop / last[4]) * 100)),
    rl: ign ? 1 : 0, ex: ex.pct, ga: g ? g.action : undefined, ok: sc.ok ? 1 : 0, fl: flags(rows)
  });
  if (!s.fl.length) delete s.fl;
  out.push(s);
  if (sc.ok) items.push({ code: u.code, name: s.n, group: u.sector, rows, s });
}
// leaders, packs and visible stocks among the stocks that pass the book's price, volume and value gate
const TH = CT.themes(items, t);
for (const x of TH.all) if (x.visible) x.it.s.vis = 1;
for (const gr of TH.groups) { if (gr.top) gr.top.it.s.ld = 1; if (gr.pack) for (const m of gr.members) m.it.s.pk = 1; }
// picks and sectors
const clean = s => s.ok && s.dir > 0 && !s.fl && !s.old;
const IN = { big: 2, mid: 1, small: 0 };
const picks = out.filter(s => clean(s) && s.s >= 5).sort((a, b) => b.s - a.s || IN[b.in] - IN[a.in] || b.r15 - a.r15).slice(0, 10).map(s => s.c);
const byS = {};
for (const s of out) if (s.ok && !s.old && s.s != null) (byS[s.sec] = byS[s.sec] || []).push(s);
const sectors = Object.entries(byS).filter(([, l]) => l.length >= 3).map(([g, l]) => {
  const best = l.filter(clean).sort((a, b) => b.s - a.s)[0], th = TH.groups.find(x => x.group === g);
  return { g, avg: r1(l.reduce((a, s) => a + s.s * (s.dir > 0 ? 1 : 0.5), 0) / l.length), up: l.filter(s => s.dir > 0).length, n: l.length, best: best ? best.c : null, inflow: th ? r1(th.inflow) : null };
}).sort((a, b) => b.avg - a.avg || b.up - a.up);
const flowRank = [...sectors].sort((a, b) => (b.inflow ?? -99) - (a.inflow ?? -99));
for (const x of sectors) x.fr = flowRank.indexOf(x) + 1;
const failed = Object.keys(B.failed).map(y => (uni.find(u => u.yahoo === y) || { code: y }).code);
const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const sum = { mk, at: now + '（日本時間）', idx: { n: mk === 'us' ? 'S&P500' : '日経平均', s: ixD.score, k: ixC.key, dt: ix.rows[ix.rows.length - 1][0] },
  total: out.length, scored: out.filter(s => s.s != null).length, gate: items.length, failed, picks, sectors: sectors.slice(0, 12), stocks: out };
fs.writeFileSync(sumPath, `window.CT_SUM_${mk.toUpperCase()}=` + JSON.stringify(sum) + ';\n');
// widget file: both markets, each written by its own run
const wPath = `${ROOT}/data/widget.json`, W = fs.existsSync(wPath) ? JSON.parse(fs.readFileSync(wPath, 'utf8')) : {};
const short = n => { let x = String(n || ''); for (let i = 0; i < 3; i++) x = x.replace(/,?\s+(Inc\.?|Corporation|Corp\.?|Co\.|Company|Ltd\.?|Limited|plc|PLC|Holdings|Group|N\.V\.|S\.A\.|AG|SE|L\.P\.)$/, ''); return x.replace(/^株式会社|株式会社$/g, '').trim(); };
const by = Object.fromEntries(out.map(s => [s.c, s])), V = { up: ['up', '規律ある上昇'], mid: ['mid', 'やや規律あり'], rand: ['rand', 'ランダム'], down: ['down', '規律ある下落'], na: ['rand', 'ランダム'] }[ixC.key];
const leadS = sectors[0] && sectors[0].best ? by[sectors[0].best] : null;
W[mk] = { index: sum.idx.n, score: ixD.score, key: V[0], label: V[1], dt: sum.idx.dt, closes: ix.rows.slice(-16).map(r => r[4]),
  exposure: CT.exposure([ixC.key], picks[0] ? { score: by[picks[0]].s, dir: 1 } : null, null, []).pct,
  top: picks.slice(0, 5).map(c => ({ name: short(by[c].n), sector: by[c].sec, score: by[c].s, dt: by[c].dt })),
  flow: { name: sectors[0] ? sectors[0].g : '', lead: leadS ? short(leadS.n) : '' }, count: sum.scored };
W.at = new Date().toISOString();
fs.writeFileSync(wPath, JSON.stringify(W));
console.log(mk, 'no sector', out.filter(s => s.sec === 'その他').length, 'core not in listing', core.filter(c => c.market === mk && !c.index && !uni.some(x => x.yahoo === c.yahoo)).map(c => c.code).join(',') || 'none');
console.log(mk, 'stocks', out.length, 'scored', sum.scored, 'gate', items.length, 'failed', failed.length, 'old', out.filter(s => s.old).length);
console.log('index', sum.idx, 'picks', picks.map(c => by[c].n + ' ' + by[c].s + ' ' + by[c].dt).join(' / '));
console.log('sectors', sectors.slice(0, 5).map(x => x.g + ' ' + x.avg).join(' / '));
const fl = out.filter(s => s.fl && s.ok && s.dir > 0 && s.s >= 7).slice(0, 10).map(s => s.n + ' ' + s.fl.join(','));
console.log('flagged high scores left out of picks:', fl.join(' / ') || 'none');
