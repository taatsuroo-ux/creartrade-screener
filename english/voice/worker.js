// Turns a voice into English text inside the page: Moonshine base (English) on ONNX Runtime Web, both MIT (see LICENSES.txt).
// The sound stays in this worker. Nothing is sent anywhere.
'use strict';
const HERE = new URL('./', self.location.href).href, KEEP = 'voice-1', RATE = 16000, D = 52;
const FILES = {wasm: ['ort-wasm-simd.wasm'], enc: ['enc.1.bin'], dec: ['dec.1.bin', 'dec.2.bin'], voc: ['vocab.json']};
const SIZE = {'ort-wasm-simd.wasm': 10595041, 'enc.1.bin': 20513063, 'dec.1.bin': 21249435, 'dec.2.bin': 21249435, 'vocab.json': 0};
const realFetch = self.fetch.bind(self); let ort, enc, dec, voc, past0, got = {};
const TOTAL = Object.values(SIZE).reduce((a, b) => a + b, 0);
const say = (t, x) => self.postMessage({t, ...x});
let told = 0; const tell = () => { const n = Object.values(got).reduce((a, b) => a + b, 0), p = Math.min(1, n / TOTAL); if (p - told > .01 || p === 1) { told = p; say('load', {p, mb: Math.round(n / 1e6), of: Math.round(TOTAL / 1e6)}); } };
async function bytes(name) {
  const url = HERE + name; let box = null; try { box = await caches.open(KEEP); } catch {}
  let r = null; try { r = await box?.match(url); } catch {}
  if (r) { const b = new Uint8Array(await r.arrayBuffer()); if (!SIZE[name] || b.length === SIZE[name]) { got[name] = SIZE[name]; tell(); return b; } }
  for (let go = 0; ; go++) try {
    r = await realFetch(url); if (!r.ok) throw Error('http ' + r.status);
    let b; if (r.body?.getReader) { const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; if (SIZE[name]) { got[name] = Math.min(n, SIZE[name]); tell(); } } b = new Uint8Array(n); let at = 0; for (const p of parts) { b.set(p, at); at += p.length; } } else b = new Uint8Array(await r.arrayBuffer());
    if (SIZE[name] && b.length !== SIZE[name]) throw Error('size ' + name + ' ' + b.length);
    got[name] = SIZE[name]; tell(); try { await box?.put(url, new Response(b, {headers: {'content-type': 'application/octet-stream'}})); } catch {} return b;
  } catch (e) { if (go >= 2) throw e; got[name] = 0; await new Promise(r => setTimeout(r, 800 * (go + 1))); }
}
const joined = async names => { const l = []; for (const n of names) l.push(await bytes(n)); if (l.length === 1) return l[0]; const o = new Uint8Array(l.reduce((a, b) => a + b.length, 0)); let at = 0; for (const p of l) { o.set(p, at); at += p.length; } return o; };
let ready = null;
const load = () => ready ||= (async () => {
  const t = Date.now(), wasm = await joined(FILES.wasm);
  importScripts(HERE + 'ort.wasm.min.js'); ort = self.ort;
  // the runtime asks for its own binary by address: hand it the copy that is already here
  self.fetch = (u, o) => String(u?.url || u).endsWith('.wasm') ? Promise.resolve(new Response(wasm, {headers: {'content-type': 'application/wasm'}})) : realFetch(u, o);
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = HERE; ort.env.logLevel = 'error';
  const o = {executionProviders: ['wasm'], enableCpuMemArena: false};
  voc = JSON.parse(new TextDecoder().decode(await joined(FILES.voc)));
  enc = await ort.InferenceSession.create(await joined(FILES.enc), o); dec = await ort.InferenceSession.create(await joined(FILES.dec), o);
  past0 = dec.inputNames.filter(n => n.startsWith('past')); say('ready', {ms: Date.now() - t}); return true;
})().catch(e => { ready = null; told = 0; got = {}; throw e; });

function to16k(a, sr) {
  if (sr === RATE) return a;
  const r = sr / RATE, W = 12 * Math.max(1, r), n = Math.floor(a.length / r), o = new Float32Array(n), c = Math.min(1, 1 / r) * .94;
  for (let i = 0; i < n; i++) { const x = i * r, lo = Math.max(0, Math.ceil(x - W)), hi = Math.min(a.length - 1, Math.floor(x + W)); let s = 0, g = 0; for (let j = lo; j <= hi; j++) { const d = j - x, p = Math.PI * d * c, k = (d === 0 ? 1 : Math.sin(p) / p) * (.5 + .5 * Math.cos(Math.PI * d / W)); s += a[j] * k; g += k; } o[i] = g ? s / g : 0; }
  return o;
}
// Cut the quiet ends, shorten long pauses, even out the loudness, and split a long talk where the person paused.
const H = 320;
function pieces(a) {
  const n = Math.floor(a.length / H); if (!n) return [];
  let mean = 0; for (const v of a) mean += v; mean /= a.length;
  const r = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < H; j++) { const v = a[i * H + j] - mean; s += v * v; } r[i] = Math.sqrt(s / H); }
  const q = Float32Array.from(r).sort(), low = q[Math.floor(n * .1)], top = q[Math.floor(n * .97)]; if (top < .0006) return [];
  const th = Math.max(Math.min(low * 2.5, top * .25), top * .06, .0004), on = Array.from(r, v => v >= th);
  let runs = []; for (let i = 0; i < n; i++) if (on[i]) { const l = runs.at(-1); if (l && i - l[1] <= 18) l[1] = i; else runs.push([i, i]); }
  runs = runs.filter(([s, e]) => e - s >= 3); if (!runs.length) return [];
  const P = 9, segs = []; let cur = null;
  for (const [s, e] of runs) { const len = (e - s + 1 + 2 * P) * H; if (cur && (cur.len + len) / RATE <= 16) { cur.l.push([s, e]); cur.len += len; } else segs.push(cur = {l: [[s, e]], len}); }
  return segs.map(g => { const parts = g.l.map(([s, e]) => a.subarray(Math.max(0, (s - P) * H), Math.min(a.length, (e + 1 + P) * H))), size = parts.reduce((x, p) => x + p.length, 0), o = new Float32Array(Math.max(size, RATE)); let at = 0, m = 0;
    for (const p of parts) { for (let i = 0; i < p.length; i++) { const v = p[i] - mean; o[at + i] = v; m = Math.max(m, Math.abs(v)); } at += p.length; } const k = m ? Math.min(40, .7 / m) : 1; for (let i = 0; i < at; i++) o[i] *= k; return {pcm: o, sec: size / RATE}; });
}
const text = ids => { const b = []; let s = ''; const out = () => { if (b.length) s += new TextDecoder().decode(Uint8Array.from(b.splice(0))); }; for (const i of ids) { const t = voc[i] ?? '', m = /^<0x(..)>$/.exec(t); if (m) b.push(parseInt(m[1], 16)); else { out(); s += t.replace(/▁/g, ' '); } } out(); return s.replace(/\s+/g, ' ').trim(); };
async function one({pcm, sec}) {
  const T = ort.Tensor, e = (await enc.run({input_values: new T('float32', pcm, [1, pcm.length])})).last_hidden_state, out = [], max = Math.ceil(sec * 6.5) + 6; let past = {}, id = 1, lp = 0;
  for (const n of past0) past[n] = new T('float32', new Float32Array(0), [0, 8, 1, D]);
  for (let i = 0; i < max; i++) {
    const r = await dec.run({input_ids: new T('int64', BigInt64Array.of(BigInt(id)), [1, 1]), encoder_hidden_states: e, use_cache_branch: new T('bool', [i > 0], [1]), ...past});
    const g = r.logits.data, V = r.logits.dims[2], s = g.length - V; let k = 0, z = 0; for (let j = 1; j < V; j++) if (g[s + j] > g[s + k]) k = j; for (let j = 0; j < V; j++) z += Math.exp(g[s + j] - g[s + k]); lp -= Math.log(z);
    if (k === 2) break; out.push(id = k); for (const n of past0) if (!i || !n.includes('encoder')) past[n] = r[n.replace('past_key_values', 'present')];
    if (out.length > 11 && [3, 4, 5, 6].some(w => { const t = out.slice(-w).join(); return t === out.slice(-2 * w, -w).join() && (w > 3 || t === out.slice(-3 * w, -2 * w).join()) && out.length >= 2 * w; })) { out.length -= 6; break; } // it started to repeat itself
  }
  return {text: text(out), lp, n: out.length + 1};
}
async function hear(a, sr) {
  const t = Date.now(), l = pieces(to16k(a, sr)); let s = '', lp = 0, n = 0, sec = 0;
  for (const p of l) { const r = await one(p); sec += p.sec; if (/[^\u0000-\u024f\u2010-\u203a\u20ac]/.test(r.text)) continue; s += ' ' + r.text; lp += r.lp; n += r.n; }
  return {text: s.replace(/\s+/g, ' ').trim(), sure: n ? Math.exp(lp / n) : 0, sec: +sec.toFixed(1), ms: Date.now() - t};
}
let line = Promise.resolve();
self.onmessage = ({data: m}) => {
  if (m.t === 'load') load().catch(e => say('fail', {e: String(e?.message || e).slice(0, 160)}));
  if (m.t === 'hear') line = line.then(async () => { try { await load(); say('text', {id: m.id, ...await hear(m.pcm, m.sr)}); } catch (e) { say('text', {id: m.id, text: '', bad: String(e?.message || e).slice(0, 160)}); } });
};
