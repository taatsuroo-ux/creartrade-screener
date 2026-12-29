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
// step 1 of the book's screening: look at the main indexes, not one alone
const IXS = (mk === 'us' ? [['SPY', 'S&P500'], ['^NDX', 'ナスダック100'], ['^SOX', '半導体（SOX）'], ['^RUT', 'ラッセル2000']] : [['^N225', '日経平均'], ['1306.T', 'TOPIX'], ['2516.T', 'グロース250']])
  .map(([y, n]) => { const b = B.bars[y]; if (!b || b.rows.length < N + 2) return { n, na: 1 };
    const r = b.rows, d = CT.discipline(r, N), c = r.length;
    return { n, s: d.score, k: CT.classify(d).key, d5: r1((r[c - 1][4] / r[c - 6][4] - 1) * 100), dt: r[c - 1][0] }; });
// the book looks at about 3 months of daily bars when it picks the cleanest chart
const N3 = 60;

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

const items = [], out = [], bad = [], stale = [], split = [];
for (const u of uni.concat(core.filter(c => c.market === mk && !c.index && !uni.some(x => x.yahoo === c.yahoo)).map(c => ({ code: c.code, name: c.name, sector: 'その他', seg: '', yahoo: c.yahoo })))) {
  const b = B.bars[u.yahoo], base = { c: u.code, n: JA[u.yahoo] || u.name, sec: u.sector, seg: u.seg };
  if (!b) {
    const p = prevBy[u.code];
    out.push(p ? Object.assign({}, p, { old: 1 }) : Object.assign(base, { na: '株価を取得できませんでした' }));
    continue;
  }
  base.en = b.en && b.en !== base.n ? b.en : undefined;
  // A bar with no volume at 3 times or a third of the day before is no real trade: Yahoo leaves one when a stock is delisted (after a takeover, for example).
  const rows = b.rows.filter((r, i, a) => !(i > 0 && !r[5] && Math.abs(Math.log(r[4] / a[i - 1][4])) > Math.log(3))), n = rows.length, last = rows[n - 1];
  if (rows.length < b.rows.length) bad.push(u.code + ' ' + (b.rows.length - rows.length) + ' bar');
  Object.assign(base, { dt: last[0], p: r2(last[4]) });
  const missed = ix.rows.filter(r => r[0] > last[0]).length;
  if (missed >= 3) { stale.push(u.code + ' ' + last[0]); out.push(Object.assign(base, { na: `最後の取引が${last[0].slice(5).replace('-', '/')}で止まっています（上場廃止や売買停止の可能性）` })); continue; }
  const gap = rows.findIndex((r, i) => i > 0 && r[1] > 0 && Math.abs(Math.log(r[1] / rows[i - 1][4])) > Math.log(3));
  if (gap > 0) { split.push(u.code + ' ' + rows[gap][0]); out.push(Object.assign(base, { na: `${rows[gap][0].slice(5).replace('-', '/')}に株価が3倍以上または3分の1以下に飛んでいて、株式併合や分割が株価に反映されていない可能性があります` })); continue; }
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
    ps: (CT.discipline(rows.slice(0, -1), N) || {}).score, dy: r1(sc.day),
    bk: last[4] >= t.minPrice && last[5] >= t.minVol * 1e4 ? 1 : 0, rl: ign ? 1 : 0, ex: ex.pct, ga: g ? g.action : undefined, ok: sc.ok ? 1 : 0, fl: flags(rows)
  });
  if (!s.fl.length) delete s.fl;
  const d3 = n > 40 ? CT.discipline(rows, Math.min(N3, n - 1)) : null;
  if (d3) s.s3 = d3.dir > 0 ? d3.score : -d3.score;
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
// 本日のイチオシ: each day, the near-top disciplined stocks are checked against the book's other tests, and the one that passes most wins.
// The pool: clean, rising, score 5 or more, and within 1 point of the day's best score.
const CHECKS = [
  ['lead', '業種の先導株', s => !!s.ld],
  ['move', '点火のあとも崩れていない', s => s.st === 'confirm' || s.st === 'pullback'],
  ['rr', 'RR 2以上', s => (s.rr || 0) >= 2],
  ['stop', '逆指値まで8%以内', s => s.spp <= 8],
  ['calm', '5日で15%以上は上げていない', s => s.d5 <= 15],
  ['value', '売買代金が中以上', s => s.in !== 'small'],
  ['keep', '前の日も規律あり', s => s.ps != null && s.ps >= 5],
];
const checkOf = s => CHECKS.map(([k, label, f]) => ({ k, label, ok: f(s) ? 1 : 0 }));
const topS = Math.max(0, ...out.filter(s => clean(s) && s.s >= 5).map(s => s.s));
const pool = out.filter(s => clean(s) && s.s >= 5 && s.s >= topS - 1).map(s => ({ s, ch: checkOf(s) }));
for (const x of pool) x.n = x.ch.filter(c => c.ok).length;
pool.sort((a, b) => b.n - a.n || b.s.s - a.s.s || (b.s.rr || 0) - (a.s.rr || 0) || IN[b.s.in] - IN[a.s.in] || b.s.v - a.s.v);
const best = pool[0] ? pool[0].s : null, bestCh = pool[0] ? pool[0].ch : [];
console.log(mk, 'pick pool', pool.length, pool.slice(0, 6).map(x => x.s.c + ' ' + x.s.s + '点 ' + x.n + '/' + CHECKS.length).join(' | '));
// the app's own verdict for buying it now, the same rules as the page's advice
function verdictOf(s) {
  if (s.fl && s.fl.length) return ['見送り', '値動きに信用できない日があるため'];
  if (s.dir < 0 || s.s <= 4) return ['見送り', '値動きがそろっていないため'];
  if (s.ex <= 3) return ['見送り', '相場全体がランダムなので、新しく買うのは待つ日'];
  if (s.st === 'early') return ['見送り', '動き出したばかりで、本物か確かめる段階'];
  if (s.st === 'fail') return ['見送り', '上げた分を全部戻した形'];
  if (!s.ok) return ['見送り', '売買代金などの最低条件に届かないため'];
  if (s.ex <= 30 || s.s < 7) return ['小さく試す', '最初の3分の1だけにする段階'];
  return ['買い増し可', '規律が保たれる間だけ分けて足せる段階'];
}
function whyOf(s) {
  const p = [`規律${s.s}点`];
  if (s.ld) p.push(`${s.sec}の先導株`);
  if (s.st === 'confirm') p.push('点火のあとも崩れていない');
  p.push(`押しは最大${s.pl}%`);
  if (s.rr) p.push(`RR ${s.rr}`);
  p.push(`売買代金${{ big: '大', mid: '中', small: '小' }[s.in]}`);
  return p.join('・');
}
const bestOut = best ? { c: best.c, why: whyOf(best), vd: verdictOf(best)[0], vdWhy: verdictOf(best)[1], ch: bestCh, pool: pool.length, min: Math.max(5, topS - 1) } : null;
// the record: every day's pick, and how it went after the pick (return to the latest close, after 5 trading days, and whether its stop was hit)
const hPath = `${ROOT}/data/history_${mk}.json`, H = fs.existsSync(hPath) ? JSON.parse(fs.readFileSync(hPath, 'utf8')) : [];
if (best) { const e = { dt: best.dt, c: best.c, n: best.n, p: best.p, s: best.s, sp: best.sp, ok: bestCh.filter(c => c.ok).length, of: CHECKS.length, vd: bestOut.vd };
  if (H.length && H[H.length - 1].dt === e.dt) H[H.length - 1] = e; else H.push(e); }
const ySym = Object.fromEntries(uni.map(u => [u.code, u.yahoo]).concat(core.filter(c => c.market === mk).map(c => [c.code, c.yahoo])));
for (const e of H) { const b = B.bars[ySym[e.c]]; if (!b) continue; const after = b.rows.filter(r => r[0] > e.dt); e.d = after.length;
  if (!after.length) { delete e.now; delete e.r5; delete e.hit; continue; }
  e.now = r1((after[after.length - 1][4] / e.p - 1) * 100); e.r5 = after.length >= 5 ? r1((after[4][4] / e.p - 1) * 100) : undefined;
  const h = after.find(r => r[3] <= e.sp); e.hit = h ? h[0] : undefined; }
fs.writeFileSync(hPath, JSON.stringify(H.slice(-500)));
const done5 = H.filter(e => e.r5 != null);
const rec = { n: H.length, from: H.length ? H[0].dt : null, n5: done5.length, avg5: done5.length ? r1(done5.reduce((a, e) => a + e.r5, 0) / done5.length) : null,
  win5: done5.filter(e => e.r5 > 0).length, hit: H.filter(e => e.hit).length };
console.log(mk, 'record', JSON.stringify(rec));
const byS = {};
for (const s of out) if (s.ok && !s.old && s.s != null) (byS[s.sec] = byS[s.sec] || []).push(s);
const sectors = Object.entries(byS).filter(([, l]) => l.length >= 3).map(([g, l]) => {
  const best = l.filter(clean).sort((a, b) => b.s - a.s)[0], th = TH.groups.find(x => x.group === g);
  return { g, avg: r1(l.reduce((a, s) => a + s.s * (s.dir > 0 ? 1 : 0.5), 0) / l.length), up: l.filter(s => s.dir > 0).length, n: l.length, best: best ? best.c : null, inflow: th ? r1(th.inflow) : null };
}).sort((a, b) => b.avg - a.avg || b.up - a.up);
const flowRank = [...sectors].sort((a, b) => (b.inflow ?? -99) - (a.inflow ?? -99));
for (const x of sectors) x.fr = flowRank.indexOf(x) + 1;
// chapter 5: money flows into a theme as a group, and its strongest one is the leader. Sectors in order of inflow, with their leader
const leaders = TH.groups.map((gr, i) => ({ gr, fr: i + 1 })).filter(x => x.gr.top && x.gr.members.length >= 2 && !x.gr.top.it.s.fl).slice(0, 5)
  .map(({ gr, fr }) => ({ g: gr.group, c: gr.top.it.code, fr, n: gr.members.length, up: gr.members.filter(m => m.d.dir > 0).length, pk: gr.pack ? 1 : 0, br: gr.broken ? 1 : 0, co: gr.co.length, in5: r1(gr.gainAvg) }));
// the book's steps 2 and 3: price and volume floor, the top 100 by 5-day rise, then the cleanest 3-month charts
const bkPool = out.filter(s => s.bk && s.s != null && !s.fl && !s.old && s.s3 != null).sort((a, b) => b.d5 - a.d5).slice(0, 100);
const bookTop = [...bkPool].sort((a, b) => b.s3 - a.s3 || b.s - a.s).slice(0, 5).map(s => s.c);
const failed = Object.keys(B.failed).map(y => (uni.find(u => u.yahoo === y) || { code: y }).code);
const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const sum = { mk, at: now + '（日本時間）', idx: { n: mk === 'us' ? 'S&P500' : '日経平均', s: ixD.score, k: ixC.key, dt: ix.rows[ix.rows.length - 1][0] },
  ixs: IXS, leaders, groupsN: TH.groups.length, book: { n: bkPool.length, min5: bkPool.length ? bkPool[bkPool.length - 1].d5 : null, top: bookTop },
  best: bestOut, hist: H.slice(-15).reverse(), rec, total: out.length, scored: out.filter(s => s.s != null).length, gate: items.length, failed, picks, sectors: sectors.slice(0, 12), stocks: out };
fs.writeFileSync(sumPath, `window.CT_SUM_${mk.toUpperCase()}=` + JSON.stringify(sum) + ';\n');
// widget file: both markets, each written by its own run
const wPath = `${ROOT}/data/widget.json`, W = fs.existsSync(wPath) ? JSON.parse(fs.readFileSync(wPath, 'utf8')) : {};
const short = n => { let x = String(n || ''); for (let i = 0; i < 3; i++) x = x.replace(/,?\s+(Inc\.?|Corporation|Corp\.?|Co\.|Company|Ltd\.?|Limited|plc|PLC|Holdings|Group|N\.V\.|S\.A\.|AG|SE|L\.P\.)$/, ''); return x.replace(/^株式会社|株式会社$/g, '').trim(); };
// a name short enough for the widget: no share class or legal suffix, and long names cut at a word boundary
const wname = n => { let x = String(n || '');
  for (let i = 0; i < 3; i++) x = short(x.replace(/\s*\((The|Holding Company)\)$/, '').replace(/\s+(Ordinary Shares?|Common Stock|Incorporated)$/i, '').trim());
  x = x.replace(/ホールディングス$/, '') || x; if (x.length > 12) x = x.replace(/グループ$/, '');
  const cut = (sep, max) => { const w = x.split(sep); let y = w[0]; for (const t of w.slice(1)) { if ((y + sep + t).length > max) break; y += sep + t; } return y; };
  if (/^[\x00-\x7F]+$/.test(x) && x.length > 24) x = cut(' ', 24); else if (x.length > 12 && x.includes('・')) x = cut('・', 12);
  return x; };
const by = Object.fromEntries(out.map(s => [s.c, s])), V = { up: ['up', '規律ある上昇'], mid: ['mid', 'やや規律あり'], rand: ['rand', 'ランダム'], down: ['down', '規律ある下落'], na: ['rand', 'ランダム'] }[ixC.key];
const leadS = sectors[0] && sectors[0].best ? by[sectors[0].best] : null;
W[mk] = { index: sum.idx.n, score: ixD.score, key: V[0], label: V[1], dt: sum.idx.dt, closes: ix.rows.slice(-16).map(r => r[4]),
  exposure: CT.exposure([ixC.key], picks[0] ? { score: by[picks[0]].s, dir: 1 } : null, null, []).pct,
  top: picks.slice(0, 5).map(c => ({ name: wname(by[c].n), code: c, sector: by[c].sec, score: by[c].s, dt: by[c].dt })),
  flow: { name: sectors[0] ? sectors[0].g : '', lead: leadS ? short(leadS.n) : '' }, count: sum.scored,
  best: best ? { name: wname(best.n), code: best.c, price: best.p, dt: best.dt, score: best.s, why: bestOut.why, whyShort: [best.ld ? '先導株' : '', best.rr ? 'RR ' + best.rr : '押し' + best.pl + '%'].filter(Boolean).join('・'), verdict: bestOut.vd, verdictWhy: bestOut.vdWhy, checks: bestCh.filter(c => c.ok).length + '/' + CHECKS.length } : null };
W.at = new Date().toISOString();
fs.writeFileSync(wPath, JSON.stringify(W));
console.log(mk, 'no sector', out.filter(s => s.sec === 'その他').length, 'core not in listing', core.filter(c => c.market === mk && !c.index && !uni.some(x => x.yahoo === c.yahoo)).map(c => c.code).join(',') || 'none');
console.log(mk, 'stocks', out.length, 'scored', sum.scored, 'gate', items.length, 'failed', failed.length, 'old', out.filter(s => s.old).length);
console.log('index', sum.idx, 'picks', picks.map(c => by[c].n + ' ' + by[c].s + ' ' + by[c].dt).join(' / '));
console.log('best', JSON.stringify(W[mk].best));
console.log(mk, 'dropped bars', bad.length, bad.join(', ') || 'none');
console.log(mk, 'stopped trading', stale.length, stale.join(', ') || 'none');
console.log(mk, 'unadjusted jump', split.length, split.join(', ') || 'none');
console.log('sectors', sectors.slice(0, 5).map(x => x.g + ' ' + x.avg).join(' / '));
const fl = out.filter(s => s.fl && s.ok && s.dir > 0 && s.s >= 7).slice(0, 10).map(s => s.n + ' ' + s.fl.join(','));
console.log('flagged high scores left out of picks:', fl.join(' / ') || 'none');
