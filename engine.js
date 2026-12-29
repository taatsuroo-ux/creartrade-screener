// 『大相場の先頭を走る先導株の探し方』第3章の考え方を、株価と出来高で判定できる形にした解釈版
// rows: [date, open, high, low, close, volume] を日付の古い順で受け取る
(function (g) {
  const DEFAULTS = {
    volK: 2.0,        // 点火日の出来高: 基準（それ以前の中央値）の何倍か
    gapPct: 2,        // 窓開け型: 前日高値を何%上回って始まったか
    jumpPct: 8,       // 角度変化型: 点火から5日間の上昇率
    regR2: 0.6,       // 規律転換型: 点火後の上昇の当てはまり（R²）
    confirmDays: 3,   // 初動は取らない: 点火から何日たてば追認できるか
    keep: 50,         // 崩れていない: 点火で上げた幅の何%を保っているか
    target: 30,       // 想定する上値余地（%）
    rrMin: 3,         // 入ってよいRR比率（短期3、長期5）
    liquidity: 50,    // 1日の平均売買代金の下限（億円）
    breakDays: 10,    // 上昇開始日: 直近何日の高値圏を抜けたか
    waveDays: 10,     // 同じ波: 上昇開始日のずれが何営業日以内か
    judgeDays: 5,     // 判定日: 上昇開始日から何営業日後に判定するか
    leadX: 1.5,       // 明確な先導株: 上昇率÷最大の押しが周辺の中央値の何倍か
    turnPct: 10,      // 転換の兆し: 高値からの下げが何%を超えたか
    obsDays: 15,      // 第8章: 規律可能性を見る直近の日足の本数（本は10〜20本）
    minPrice: 1000,   // 第8章: スクリーニングの最低株価（円）
    minVol: 40,       // 第8章: スクリーニングの最低出来高（万株）
    minPriceUS: 10,   // 米国株: 最低株価（ドル）
    minVolUS: 100,    // 米国株: 最低出来高（万株）
    liqUS: 5          // 米国株: 20日平均の売買代金の下限（億ドル）
  };

  const median = a => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

  function fit(ys) {
    const n = ys.length, xs = ys.map((_, i) => i);
    const mx = mean(xs), my = mean(ys);
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    return { slope: sxy / sxx, r2: syy === 0 ? 0 : (sxy * sxy) / (sxx * syy) };
  }

  // 非連続な動き（点火）の候補日を探す。新しい順に最初に見つかった日を返す
  function ignition(rows, t) {
    const n = rows.length, c = rows.map(r => r[4]), v = rows.map(r => r[5]);
    for (let i = n - 1; i >= 10; i--) {
      const base = median(v.slice(Math.max(0, i - 20), i));
      const vr = v[i] / base;
      const types = [];
      if (!(c[i] > c[i - 1])) continue;
      // ① 窓を開けて上昇（決算などでギャップアップ）
      if (rows[i][1] >= rows[i - 1][2] * (1 + t.gapPct / 100) && c[i] > c[i - 1] && vr >= t.volK) types.push('gap');
      // ② 上昇の角度が急になる：点火から5日間の上げが、それまでの20日間の傾きを大きく上回る
      const e = Math.min(n - 1, i + 4);
      const up5 = (c[e] / c[i - 1] - 1) * 100;
      const prev = fit(c.slice(Math.max(0, i - 15), i).map(Math.log));
      const vol5 = mean(v.slice(i, e + 1)) / base;
      if (up5 >= t.jumpPct && vr >= t.volK && vol5 >= 1.3 && (prev.slope * 5 * 100) < up5 / 2) types.push('angle');
      // ③ 乱高下（ランダム）から規律のある上昇に変わる
      if (n - i >= 8) {
        const after = fit(c.slice(i, Math.min(n, i + 10)).map(Math.log));
        if (prev.r2 < 0.3 && after.r2 >= t.regR2 && after.slope > 0 && vol5 >= 1.3 && vr >= t.volK * 0.75) types.push('order');
      }
      if (types.length) return { i, date: rows[i][0], types, vr, base };
    }
    return null;
  }

  function analyze(rows, t) {
    const n = rows.length;
    if (n < 20) return null;
    const c = rows.map(r => r[4]);
    const last = c[n - 1];
    const value = mean(rows.slice(Math.max(0, n - 20)).map(r => r[4] * r[5])) / 1e8;
    const ig = ignition(rows, t);
    const out = { last, lastDate: rows[n - 1][0], value, ig, n };
    if (!ig) { out.status = 'none'; return out; }
    const pre = c[ig.i - 1];
    const peak = Math.max(...c.slice(ig.i));
    const since = n - 1 - ig.i;
    const keep = peak > pre ? (last - pre) / (peak - pre) * 100 : 0;
    // 損切りの目安: 点火以降で、直近5日の安値（上昇の起点の少し下）
    const stop = Math.min(...rows.slice(Math.max(ig.i, n - 5)).map(r => r[3]));
    const stopPct = Math.max(2, (1 - stop / last) * 100);
    const rr = t.target / stopPct;
    Object.assign(out, { pre, peak, since, keep, stop, stopPct, rr, gain: (peak / pre - 1) * 100 });
    if (since < t.confirmDays) out.status = 'early';
    else if (last <= pre || keep < 25) out.status = 'fail';
    else if (keep < t.keep) out.status = 'pullback';
    else out.status = 'confirm';
    return out;
  }

  // 合否。order: 並べる順（小さいほど上）
  const STATUS = {
    confirm: { label: '追認できる候補', order: 0, note: '非連続な動きのあとも崩れていません。資金を集中させるか検討する段階です。' },
    pullback: { label: '押し目中', order: 1, note: '点火後に上げ幅の半分近くまで戻しています。崩れるか、もう一度上がるかを見ます。' },
    early: { label: '初動（見送り）', order: 2, note: '点火したばかりです。本では初動からすべてを取ろうとせず、本物か見極めてから入ります。' },
    fail: { label: '全戻し・騙し', order: 3, note: '点火前の水準まで戻りました。「行って来い」の可能性が高い形です。' },
    none: { label: '非連続な動きなし', order: 4, note: '情報による急な変化が見えません。株価はランダムに動いている状態とみます。' }
  };

  function judge(a, t) {
    if (!a) return null;
    const checks = {
      ignite: !!a.ig,
      wait: !!a.ig && a.since >= t.confirmDays,
      hold: a.status === 'confirm',
      rr: !!a.ig && a.status !== 'fail' && a.rr >= t.rrMin,
      liq: a.value >= t.liquidity
    };
    const pass = a.status === 'confirm' && checks.rr && checks.liq;
    return { checks, pass, st: STATUS[a.status] };
  }

  // 相場全体（指数）: 直近20日の規律
  function market(rows, t) {
    const c = rows.map(r => r[4]).slice(-20);
    const f = fit(c.map(Math.log));
    const ret = (c[c.length - 1] / c[0] - 1) * 100;
    const trend = f.slope > 0 && f.r2 >= 0.5, down = f.slope < 0 && f.r2 >= 0.5;
    return { r2: f.r2, ret, trend, down, state: trend ? 'トレンド相場（上向き）' : down ? '下落トレンド' : 'レンジ相場（方向感なし）', last: rows[rows.length - 1][4], date: rows[rows.length - 1][0] };
  }

  // 資金管理: 損切りまでの下げで失う額を資金のrisk%に抑える上限額
  function sizing(capital, riskPct, stopPct, price) {
    const limit = capital * (riskPct / 100) / (Math.max(stopPct, 1) / 100);
    const first = limit / 3;
    return { limit, first, shares: Math.floor(first / price / 100) * 100, sharesAll: Math.floor(limit / price / 100) * 100 };
  }

  // 第4章: 上昇開始日（直近の高値圏を抜け、出来高がふだんより大きく膨らんだ最初の営業日）
  function startDay(rows, t) {
    const n = rows.length, c = rows.map(r => r[4]), v = rows.map(r => r[5]);
    let found = null;
    for (let i = n - 1; i >= t.breakDays; i--) {
      const hz = Math.max(...rows.slice(i - t.breakDays, i).map(r => r[2]));
      const base = median(v.slice(Math.max(0, i - 20), i));
      if (c[i] > hz && v[i] >= t.volK * base) {
        // 同じ上昇の中でいちばん最初の日まで戻る（前の営業日にも条件を満たしていればそちらを採る）
        found = i;
        let j = i - 1;
        while (j >= t.breakDays) {
          const hz2 = Math.max(...rows.slice(j - t.breakDays, j).map(r => r[2]));
          const b2 = median(v.slice(Math.max(0, j - 20), j));
          if (c[j] > hz2 && v[j] >= t.volK * b2 && Math.min(...c.slice(j, i + 1)) >= c[j - 1]) { found = j; j--; } else break;
        }
        break;
      }
    }
    if (found === null) return null;
    const pre = c[found - 1];
    let peak = c[found], peakI = found, pull = 0;
    for (let k = found; k < n; k++) {
      if (c[k] > peak) { peak = c[k]; peakI = k; }
      pull = Math.max(pull, (1 - c[k] / peak) * 100);
    }
    const rise = (peak / pre - 1) * 100;
    const fromPeak = (1 - c[n - 1] / peak) * 100;
    return { i: found, date: rows[found][0], rise, pull, ratio: rise / Math.max(pull, 1), fromPeak, peakDate: rows[peakI][0], days: n - 1 - found };
  }

  // 同じ波で動いた銘柄群の中で、先導株（モナリザ）を選ぶ
  // items: [{code, name, group, rows}]
  function leaders(items, t) {
    const byG = {};
    for (const it of items) {
      const sd = startDay(it.rows, t);
      it.sd = sd;
      if (!it.group) continue;
      (byG[it.group] = byG[it.group] || []).push(it);
    }
    const out = [];
    for (const [g, list] of Object.entries(byG)) {
      for (const x of list) x.lead = null;
      const started = list.filter(x => x.sd).sort((a, b) => b.sd.days - a.sd.days);
      if (!started.length) { out.push({ group: g, members: list, state: 'none' }); continue; }
      // 上昇開始日が waveDays 以内でつながる銘柄を、同じ波に乗った銘柄群とみる
      const waves = [];
      for (const x of started) {
        const w = waves[waves.length - 1];
        if (w && w[w.length - 1].sd.days - x.sd.days <= t.waveDays) w.push(x); else waves.push([x]);
      }
      waves.forEach((wave, wi) => {
        const ranked = [...wave].sort((a, b) => b.sd.ratio - a.sd.ratio);
        const top = ranked[0], others = ranked.slice(1);
        const med = others.length ? median(others.map(x => x.sd.ratio)) : null;
        const vsMed = med ? top.sd.ratio / med : null;
        let state;
        if (Math.min(...wave.map(x => x.sd.days)) < t.judgeDays && !others.length) state = 'wait';
        else if (top.sd.days < t.judgeDays) state = 'wait';
        else if (!others.length) state = 'solo';
        else if (others[0].sd.ratio >= top.sd.ratio * 0.85) state = 'tie';
        else if (vsMed >= t.leadX) state = 'clear';
        else state = 'small';
        const contenders = state === 'tie' ? ranked.filter(x => x.sd.ratio >= top.sd.ratio * 0.85) : [top];
        if (state !== 'wait') for (const x of contenders) x.lead = state;
        out.push({ group: g, members: list, wave: ranked, top, med, vsMed, state, contenders,
          turn: top.sd.fromPeak >= t.turnPct, peersDown: others.filter(x => x.sd.fromPeak >= t.turnPct).length,
          waveStart: wave[0].sd.date, latest: wi === waves.length - 1 });
      });
      const idle = list.filter(x => !x.sd);
      if (idle.length) out.push({ group: g, members: idle, state: 'none', partial: true });
    }
    return out;
  }


  // ===== 第8章: 規律可能性（ランダムか、非ランダムか）=====
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  // n回のうちk回以上が同じ向きになる確率（コイン投げ）
  function tail(n, k) { let p = 0; for (let i = k; i <= n; i++) { let c = 1; for (let j = 0; j < i; j++) c = c * (n - j) / (j + 1); p += c; } return p / 2 ** n; }

  // rows の end 本目（含まない）までの直近 N 本で規律可能性を1〜10点で測る
  function discipline(rows, N = 15, end = rows.length) {
    const s = rows.slice(Math.max(0, end - N - 1), end);
    if (s.length < 6) return null;
    const c = s.map(r => r[4]), v = s.map(r => r[5]);
    const ret = c.slice(1).map((x, i) => Math.log(x / c[i]));
    const n = ret.length, net = ret.reduce((a, b) => a + b, 0), dir = net >= 0 ? 1 : -1;
    // 取引がほとんど成立していない日（始値＝高値＝安値＝終値）は規律の証拠に数えない（341〜342ページ）
    const dead = s.slice(1).map(r => r[2] === r[3]);
    const k = ret.filter((x, i) => !dead[i] && Math.sign(x) === dir).length;
    const share = k / n;
    const f = fit(c.map(Math.log));
    const ab = ret.filter((_, i) => !dead[i]).map(Math.abs);
    const m = mean(ab), sd = Math.sqrt(mean(ab.map(x => (x - m) ** 2)));
    const cv = m > 0 ? sd / m : 2;
    // 押しの浅さと短さ: 向きと逆への最大の戻り ÷ 全体の動き、戻りが続いた最長日数
    let pk = 0, cum = 0, dd = 0, run = 0, maxRun = 0;
    for (const x of ret) { cum += x * dir; pk = Math.max(pk, cum); dd = Math.max(dd, pk - cum); run = x * dir < 0 ? run + 1 : 0; maxRun = Math.max(maxRun, run); }
    const pull = Math.abs(net) > 0 ? dd / Math.abs(net) : 9;
    const withV = v.slice(1).filter((_, i) => Math.sign(ret[i]) === dir), agV = v.slice(1).filter((_, i) => Math.sign(ret[i]) !== dir);
    // 出来高のない指数（SOXなど）は、出来高の項目を中立（0.5）にする
    const vr = v.every(x => !x) ? 1.2 : agV.length && mean(agV) > 0 ? mean(withV) / mean(agV) : 2;
    const parts = {
      trend: f.r2,                              // 連続性（ぶれの少なさ）
      cont: clamp((share - 0.5) / 0.35),        // 第一: 同じ向きの足がどれだけ続くか
      even: clamp((1.15 - cv) / 0.65),          // 第二: 足の大きさとテンポがそろっているか
      shallow: clamp(1 - pull / 0.6) * (maxRun >= 4 ? 0.6 : 1), // 第三: 押しが浅く短いか
      vol: clamp((vr - 0.8) / 0.8)              // 第四: 値動きに出来高が伴っているか
    };
    const raw = 0.35 * parts.trend + 0.15 * parts.cont + 0.15 * parts.even + 0.25 * parts.shallow + 0.1 * parts.vol;
    const score = Math.round(clamp(1 + raw * 9, 1, 10));
    // 第2章: 値動きの乱雑さ（エントロピー）。向きの入れ替わり、足の大きさのばらつき、行って来いの多さを0〜100で
    const pu = ret.filter(x => x > 0).length / n, hs = pu <= 0 || pu >= 1 ? 0 : -(pu * Math.log2(pu) + (1 - pu) * Math.log2(1 - pu));
    const sumAbs = ret.reduce((a, b) => a + Math.abs(b), 0), eff = sumAbs > 0 ? Math.abs(net) / sumAbs : 0;
    const mess = Math.round(100 * (hs + clamp(cv / 1.5) + (1 - eff)) / 3);
    const value = mean(s.slice(1).map(r => r[4] * r[5])) / 1e8;
    return { score, mess, eff, value, dir, ret: (Math.exp(net) - 1) * 100, share, k, n, r2: f.r2, cv, pull, maxRun, vr, parts, chance: tail(n, k), from: s[0][0], to: s[s.length - 1][0] };
  }
  function classify(d) {
    if (!d) return { key: 'na', label: 'データ不足' };
    if (d.score >= 7) return d.dir > 0 ? { key: 'up', label: '非ランダム（規律ある上昇）' } : { key: 'down', label: '非ランダム（規律ある下落）' };
    if (d.score >= 5) return { key: 'mid', label: d.dir > 0 ? 'やや規律あり（上向き）' : 'やや規律あり（下向き）' };
    return { key: 'rand', label: 'ランダム' };
  }

  // ステップ2: 最低限の条件で機械的に絞る（株価1,000円以上・出来高40万株以上）
  function screen(rows, t) {
    const n = rows.length, c = rows.map(r => r[4]);
    const day = (c[n - 1] / c[n - 2] - 1) * 100, d5 = (c[n - 1] / c[Math.max(0, n - 6)] - 1) * 100;
    const value = mean(rows.slice(Math.max(0, n - 20)).map(r => r[4] * r[5])) / 1e8;
    const ok = c[n - 1] >= t.minPrice && rows[n - 1][5] >= t.minVol * 1e4 && value >= t.liquidity;
    // 第2章: 慣性の法則。売買代金が大きいほど、トレンドは一人の気まぐれで向きを変えにくい（134〜135ページ）
    const inertia = value >= (t.inBig ?? 300) ? 'big' : value >= (t.inMid ?? 100) ? 'mid' : 'small';
    return { day, d5, ok, value, inertia, price: c[n - 1], vol: rows[n - 1][5], date: rows[n - 1][0] };
  }

  // 第8章第5節: 変化を察知する3つの計器（直近 N 本と、その前の N 本を比べる）
  function gauges(rows, N = 10) {
    const n = rows.length;
    if (n < N * 2 + 1) return null;
    const now = discipline(rows, N, n), prev = discipline(rows, N, n - N);
    const r = rows.map((x, i) => i ? Math.log(x[4] / rows[i - 1][4]) : 0);
    const down = (a, b) => { const d = r.slice(a, b).filter(x => x < 0).map(Math.abs); return d.length ? mean(d) : 0; };
    const dvNow = down(n - N, n), dvPrev = down(n - 2 * N, n - N);
    const slope = (a, b) => fit(rows.slice(a, b).map(x => Math.log(x[4]))).slope * 100;
    const aNow = slope(n - N, n), aPrev = slope(n - 2 * N - 1, n - N);
    const g1 = now.score - prev.score >= 2 ? 'add' : prev.score - now.score >= 2 ? 'cut' : 'keep';
    const base = Math.max(dvPrev, 0.004);
    const g2 = dvNow >= base * 1.5 ? 'cut' : (dvPrev > 0 && dvNow <= dvPrev * 0.67) ? 'add' : 'keep';
    let g3 = 'keep';
    if (aPrev > 0.05) g3 = aNow >= aPrev * 1.3 ? 'add' : aNow <= aPrev * 0.7 ? 'cut' : 'keep';
    else if (aNow > 0.15) g3 = 'add';
    else if (aNow < -0.05) g3 = 'cut';
    const list = [g1, g2, g3], cuts = list.filter(x => x === 'cut').length, adds = list.filter(x => x === 'add').length;
    const randomized = now.score <= 4 && prev.score >= 6;
    let action = 'keep';
    if (randomized) action = 'exit'; else if (cuts >= 2) action = 'cut2'; else if (cuts) action = 'cut'; else if (adds && now.score <= 4) action = 'low'; else if (adds >= 2) action = 'add2'; else if (adds) action = 'add';
    return { now, prev, dvNow: dvNow * 100, dvPrev: dvPrev * 100, aNow, aPrev, g: { disc: g1, vol: g2, angle: g3 }, cuts, adds, randomized, action };
  }

  // 第8章: 急落と出来高の文脈（361〜364ページの4つの場合）と、垂直急落の後（357〜360ページ）
  function moves(rows, look = 10) {
    const n = rows.length, out = [];
    const r = rows.map((x, i) => i ? x[4] / rows[i - 1][4] - 1 : 0);
    for (let i = Math.max(21, n - look); i < n; i++) {
      const absMed = median(r.slice(i - 20, i).map(Math.abs)) || 0.005;
      const vm = median(rows.slice(i - 20, i).map(x => x[5]));
      const vr = rows[i][5] / vm;
      const pre = (rows[i - 1][4] / rows[Math.max(0, i - 21)][4] - 1) * 100;
      if (r[i] <= -Math.max(0.03, absMed * 2.5)) {
        let kind;
        if (vr >= 1.5) kind = pre >= 8 ? 'flee' : pre <= -8 ? 'capit' : 'bigvol';
        else if (vr < 1.1) kind = pre >= 8 ? 'pull' : pre < 0 ? 'early' : 'smallvol';
        else kind = 'mid';
        // その後: V字回復か、急停止か、だらだら下げか
        let after = null;
        if (i <= n - 3) {
          const lo = Math.min(...rows.slice(i, n).map(x => x[4]));
          const back = (rows[n - 1][4] - rows[i][4]) / (rows[i - 1][4] - rows[i][4]);
          const tail2 = rows.slice(i + 1, n).map((x, j) => Math.abs(x[4] / rows[i + j][4] - 1));
          const calm = tail2.length && mean(tail2) < Math.abs(r[i]) * 0.35;
          if (back >= 0.5) after = 'v';
          else if (rows[n - 1][4] <= lo * 1.001 && calm && n - 1 - i >= 3) after = 'drift';
          else if (rows[n - 1][4] >= lo && calm) after = 'stop';
        }
        out.push({ i, date: rows[i][0], kind, ret: r[i] * 100, vr, pre, after });
      } else if (vr >= 2 && Math.abs(r[i]) < absMed * 0.5) {
        out.push({ i, date: rows[i][0], kind: 'clash', ret: r[i] * 100, vr, pre });
      }
    }
    return out;
  }

  // 第9章: 投入比率の目安（規律なき相場では張らず、規律ある相場では先導株に集中する。382〜385ページ）
  // idxKeys: 各指数の classify().key、ld: 先導株の discipline、g: 先導株の gauges、mv: 先導株の moves
  const LEVELS = [0, 3, 30, 60, 100];
  function exposure(idxKeys, ld, g, mv) {
    const why = [];
    let lv;
    const up = idxKeys.filter(k => k === 'up').length, bad = idxKeys.filter(k => k === 'rand' || k === 'down').length;
    if (up && !bad) { lv = 4; why.push('指数に規律ある上昇が出ている'); }
    else if (up || idxKeys.includes('mid')) { lv = 2; why.push('指数の規律はまだ部分的'); }
    else { lv = 1; why.push('指数はランダムか下向き'); }
    if (!ld) { lv = Math.min(lv, 1); why.push('先導株を選んでいない'); }
    else if (ld.dir < 0 || ld.score <= 4) { lv = Math.min(lv, 1); why.push(`先導株の規律可能性が${ld.score}点`); }
    else if (ld.score <= 6) { lv = Math.min(lv, 2); why.push(`先導株の規律可能性が${ld.score}点`); }
    else why.push(`先導株の規律可能性が${ld.score}点`);
    if (g) {
      const down = { cut: 1, cut2: 2, exit: 9 }[g.action] || 0;
      if (down) { lv = Math.max(0, lv - down); why.push(g.action === 'exit' ? '先導株がランダム化した' : `3つの計器のうち${g.cuts}つが悪化`); }
    }
    const risky = (mv || []).filter(m => ['flee', 'early', 'bigvol', 'clash'].includes(m.kind) || m.after === 'drift');
    if (risky.length) { lv = Math.max(0, lv - 1); why.push('直近10日に下落の危険を示す日がある'); }
    return { pct: LEVELS[lv], level: lv, why };
  }
  // 数学的蟻地獄: 同じ幅の上げ下げを繰り返したときに残る資金（378〜379ページ）
  const drag = (x, times) => Math.pow((1 + x) * (1 - x), times);
  // 損失を取り返すのに必要な利益（390ページ）
  const recover = loss => loss / (1 - loss);

  // 第5章: 資金はテーマ（銘柄群）という群れの単位で流れ込み、その中で最も強く目立つ一頭が先導株になる（246〜249、261〜268ページ）
  // items: [{code,name,group,rows}]
  function themes(items, t) {
    const N = t.obsDays;
    const all = items.map(it => {
      const n = it.rows.length, d = discipline(it.rows, N), sc = screen(it.rows, t);
      const v5 = mean(it.rows.slice(-5).map(r => r[4] * r[5])), v20 = mean(it.rows.slice(-25, -5).map(r => r[4] * r[5]));
      const peak = Math.max(...it.rows.slice(-N).map(r => r[4]));
      return { it, d, sc, flow: v20 > 0 ? v5 / v20 : 1, fromPeak: (1 - it.rows[n - 1][4] / peak) * 100 };
    }).filter(x => x.d);
    // 目立っているか: 5日の上昇率と売買代金の両方で、全体の上位3分の1に入る
    const rank = (key) => { const s = [...all].sort((a, b) => key(b) - key(a)); s.forEach((x, i) => x['r_' + key.name] = i / Math.max(1, s.length - 1)); };
    const gain = x => x.sc.d5, value = x => x.sc.value;
    rank(gain); rank(value);
    for (const x of all) x.visible = x.r_gain <= 0.34 && x.r_value <= 0.34;
    const byG = {};
    for (const x of all) if (x.it.group) (byG[x.it.group] = byG[x.it.group] || []).push(x);
    const out = [];
    for (const [g, list] of Object.entries(byG)) {
      const gainAvg = mean(list.map(x => x.sc.d5)), flowAvg = mean(list.map(x => x.flow));
      const ranked = [...list].sort((a, b) => (b.d.dir > 0) - (a.d.dir > 0) || b.d.score - a.d.score || b.sc.d5 - a.sc.d5);
      const top = ranked[0];
      const isLead = top.d.dir > 0 && top.d.score >= 5;
      const co = isLead ? ranked.filter(x => x !== top && x.d.dir > 0 && x.d.score >= top.d.score - 1 && x.sc.d5 >= top.sc.d5 * 0.7) : [];
      const followers = list.filter(x => x !== top && x.sc.d5 > 0).length;
      const pack = list.length > 1 && followers >= Math.max(1, Math.ceil((list.length - 1) / 2));
      const g0 = isLead ? gauges(top.it.rows, 10) : null;
      const broken = isLead && ((g0 && ['cut', 'cut2', 'exit'].includes(g0.action)) || top.fromPeak >= t.turnPct);
      out.push({ group: g, members: ranked, gainAvg, flowAvg, inflow: gainAvg + (flowAvg - 1) * 20, top: isLead ? top : null, co, pack, broken, gauge: g0 });
    }
    out.sort((a, b) => b.inflow - a.inflow);
    return { groups: out, all };
  }

  g.CT = { DEFAULTS, STATUS, analyze, judge, market, sizing, startDay, leaders, discipline, classify, screen, gauges, moves, tail, exposure, drag, recover, LEVELS, themes };
})(typeof window !== 'undefined' ? window : globalThis);
