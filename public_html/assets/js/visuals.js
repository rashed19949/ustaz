// رسومات تفاعلية للدروس: SVG خفيف بدون مكتبات، يشتغل على الموبايل وبدون إنترنت.
// كل درس بيحط بالـ JSON: "visual": {...} أو "visual": [{...}, {...}] (انظر CONTENT_GUIDE.md).
import { h, R, Ri } from './core.js';

const C = {
  main: '#2346a0', accent: '#d23b2f', bad: '#c0352b', ok: '#1e7a4f', ink: '#1b2a4a',
  muted: '#8792a6', grid: '#e8edf5', axis: '#9aa6ba', soft: '#e9effb', gold: '#e9a800',
};
const W = 340, H = 210, M = { l: 38, r: 10, t: 12, b: 24 };
let uid = 0;

// ---------- محلّل عبارات صغير (بدون eval حتى يشتغل جوّا أي صفحة) ----------
const FUN = { sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan,
  cosd: (d) => Math.cos((d * Math.PI) / 180), sind: (d) => Math.sin((d * Math.PI) / 180) };
export function compile(src) {
  const toks = String(src).match(/\d+\.?\d*|\.\d+|[a-z]+|\S/gi) || [];
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];
  const bad = () => { throw new Error('عبارة غير مفهومة: ' + src); };
  const expect = (t) => { if (next() !== t) bad(); };
  function expr() {
    let a = term();
    while (peek() === '+' || peek() === '-') {
      const op = next(), b = term(), l = a;
      a = op === '+' ? (v) => l(v) + b(v) : (v) => l(v) - b(v);
    }
    return a;
  }
  function term() {
    let a = unary();
    while (peek() === '*' || peek() === '/') {
      const op = next(), b = unary(), l = a;
      a = op === '*' ? (v) => l(v) * b(v) : (v) => l(v) / b(v);
    }
    return a;
  }
  function unary() {
    if (peek() === '-') { next(); const a = unary(); return (v) => -a(v); }
    if (peek() === '+') { next(); return unary(); }
    return power();
  }
  function power() {
    const a = primary();
    if (peek() === '^') { next(); const b = unary(); return (v) => Math.pow(a(v), b(v)); }
    return a;
  }
  function primary() {
    const t = next();
    if (t === undefined) bad();
    if (/^[\d.]/.test(t)) { const c = parseFloat(t); return () => c; }
    if (t === '(') { const a = expr(); expect(')'); return a; }
    if (/^[a-z]+$/i.test(t)) {
      if (FUN[t]) { expect('('); const a = expr(); expect(')'); const f = FUN[t]; return (v) => f(a(v)); }
      if (t === 'pi') return () => Math.PI;
      return (v) => v[t];
    }
    return bad();
  }
  const f = expr();
  if (i < toks.length) bad();
  return f;
}
const fx = (src) => { const f = compile(src); return (x) => f({ x }); };

// ---------- تنسيق الأرقام ----------
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sub = (n) => String(n).replace(/\d/g, (d) => SUB[d]);
const sup = (n) => String(n).replace(/[-\d]/g, (d) => SUP[d]);
const minus = (s) => s.replace(/-/g, '−');
export function fmt(v) {
  if (v === Infinity) return '+∞';
  if (v === -Infinity) return '−∞';
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a < 1e-12) return '0';
  if (a >= 1e9 || a < 1e-4) {
    const e = Math.floor(Math.log10(a));
    return minus(`${+(v / 10 ** e).toFixed(2)}×10${sup(e)}`);
  }
  if (Number.isInteger(v) || a >= 1e5) return minus(a >= 1e4 ? Math.round(v).toLocaleString('en-US') : String(v));
  return minus(String(+v.toFixed(a < 1 ? 4 : a < 100 ? 3 : 1)));
}
function fmtTick(t) {
  const a = Math.abs(t);
  if (a < 1e-9) return '0';
  if (a >= 1e4) {
    const e = Math.floor(Math.log10(a)), m = +(t / 10 ** e).toFixed(1);
    return minus((m === 1 ? '' : m === -1 ? '-' : m + '×') + '10' + sup(e));
  }
  return minus(String(+t.toFixed(4)));
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ltr = (s) => `<bdi dir="ltr">${esc(s)}</bdi>`;
// سطر معادلة لحاله من اليسار لليمين (ما بيتخربط ترتيبه جوّا النص العربي)
const eq = (s) => `<div class="viz-eq" dir="ltr">${esc(s)}</div>`;

// ---------- أدوات الرسم ----------
function niceTicks(a, b, count = 5) {
  const span = b - a;
  if (!(span > 0)) return [];
  let step = 10 ** Math.floor(Math.log10(span / count));
  const err = span / count / step;
  if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
  const out = [];
  for (let t = Math.ceil(a / step) * step; t <= b + step * 1e-9; t += step) out.push(Math.abs(t) < step * 1e-9 ? 0 : t);
  return out;
}
function frame(x0, x1, y0, y1) {
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  return {
    x0, x1, y0, y1, iw, ih,
    sx: (x) => M.l + ((x - x0) / (x1 - x0)) * iw,
    sy: (y) => M.t + ((y1 - y) / (y1 - y0)) * ih,
  };
}
function axes(F, { xTicks = true, yAxis = true } = {}) {
  let s = '';
  if (xTicks) for (const t of niceTicks(F.x0, F.x1)) {
    const X = F.sx(t).toFixed(1);
    s += `<line x1="${X}" x2="${X}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${C.grid}"/>`;
    s += `<text x="${X}" y="${H - 8}" class="tk" text-anchor="middle">${fmtTick(t)}</text>`;
  }
  for (const t of niceTicks(F.y0, F.y1, 4)) {
    const Y = F.sy(t).toFixed(1);
    s += `<line x1="${M.l}" x2="${M.l + F.iw}" y1="${Y}" y2="${Y}" stroke="${C.grid}"/>`;
    s += `<text x="${M.l - 4}" y="${(+Y + 3).toFixed(1)}" class="tk" text-anchor="end">${fmtTick(t)}</text>`;
  }
  if (F.y0 <= 0 && F.y1 >= 0) s += `<line x1="${M.l}" x2="${M.l + F.iw}" y1="${F.sy(0)}" y2="${F.sy(0)}" stroke="${C.axis}" stroke-width="1.3"/>`;
  if (yAxis && F.x0 <= 0 && F.x1 >= 0) s += `<line x1="${F.sx(0)}" x2="${F.sx(0)}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${C.axis}" stroke-width="1.3"/>`;
  return s;
}
function curvePath(F, f, n = 280) {
  let d = '', pen = false, prev = null;
  const span = F.y1 - F.y0, mid = (F.y0 + F.y1) / 2;
  for (let i = 0; i <= n; i++) {
    const x = F.x0 + ((F.x1 - F.x0) * i) / n, y = f(x);
    if (!Number.isFinite(y) || Math.abs(y - mid) > span * 6) { pen = false; prev = null; continue; }
    if (pen && prev !== null && Math.abs(y - prev) > span * 2) pen = false;
    d += (pen ? 'L' : 'M') + F.sx(x).toFixed(1) + ' ' + F.sy(y).toFixed(1);
    pen = true; prev = y;
  }
  return d;
}
function autoRange(vals, extra = [], pad = 0.1) {
  const v = vals.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return [-1, 1];
  const q = (p) => v[Math.min(v.length - 1, Math.max(0, Math.round(p * (v.length - 1))))];
  const lo0 = q(0.02), hi0 = q(0.98), s0 = hi0 - lo0 || Math.abs(hi0) || 1;
  let lo = Math.max(v[0], lo0 - 2 * s0), hi = Math.min(v[v.length - 1], hi0 + 2 * s0);
  for (const e of extra) { lo = Math.min(lo, e); hi = Math.max(hi, e); }
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const p = (hi - lo) * pad;
  return [lo - p, hi + p];
}
const sample = (f, a, b, n = 200) => Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n));
function svgWrap(inner, id, label) {
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label || '')}" direction="ltr">
    <defs><clipPath id="cl${id}"><rect x="${M.l}" y="${M.t}" width="${W - M.l - M.r}" height="${H - M.t - M.b}"/></clipPath>
    <marker id="ar${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${C.muted}"/></marker></defs>
    ${inner}</svg>`;
}
const hline = (F, y, label, id, color = C.accent) => {
  if (y < F.y0 || y > F.y1) return '';
  const Y = F.sy(y).toFixed(1);
  return `<line x1="${M.l}" x2="${M.l + F.iw}" y1="${Y}" y2="${Y}" stroke="${color}" stroke-width="1.4" stroke-dasharray="5 4" clip-path="url(#cl${id})"/>`
    + (label ? `<text x="${M.l + F.iw - 3}" y="${(+Y - 5).toFixed(1)}" class="lbl" fill="${color}" text-anchor="end">${esc(label)}</text>` : '');
};
function legend(items) {
  return items.map((it, i) => `<g transform="translate(${M.l + 8},${M.t + 12 + i * 14})"><line x1="0" x2="14" y1="-3" y2="-3" stroke="${it.color}" stroke-width="2.4" ${it.dash ? 'stroke-dasharray="4 3"' : ''}/><text x="19" y="0" class="lbl" fill="${C.ink}">${esc(it.label)}</text></g>`).join('');
}

// ---------- هيكل البطاقة: عنوان + رسم + أزرار + شرح ----------
function shell(cfg, build) {
  const id = ++uid;
  const art = h('div', { class: 'viz-art' });
  const controls = h('div', { class: 'viz-controls' });
  const read = h('div', { class: 'viz-read' });
  const chips = h('div', { class: 'viz-chips' });
  const card = h('div', { class: 'viz' },
    h('div', { class: 'viz-head' }, h('span', { class: 'kicker' }, '👁️ شوف بعينك'), cfg.title ? h('b', {}, cfg.title) : null),
    chips, art, read, controls, cfg.caption ? R(cfg.caption, 'viz-cap') : null);
  const opts = cfg.options || [cfg];
  let timer = null;
  const ctx = {
    id, art, controls, read, card,
    stop() { if (timer) clearInterval(timer); timer = null; },
    every(ms, fn) { ctx.stop(); timer = setInterval(() => { if (!card.isConnected || fn() === false) ctx.stop(); }, ms); },
    draw(svg) { art.innerHTML = svgWrap(svg, id, cfg.caption || cfg.title); },
    say(html) { read.innerHTML = html; },
  };
  const pick = (i) => {
    ctx.stop(); art.replaceChildren(); controls.replaceChildren(); read.replaceChildren();
    [...chips.children].forEach((c, j) => c.classList.toggle('on', j === i));
    try { build({ ...cfg, ...opts[i] }, ctx); } catch (e) { art.textContent = 'تعذّر الرسم: ' + e.message; }
  };
  if (opts.length > 1) opts.forEach((o, i) => chips.append(h('button', { class: 'chip', onclick: () => pick(i) }, Ri(o.label || `${i + 1}`))));
  pick(0);
  return card;
}
const button = (label, onclick, cls = 'chip') => h('button', { class: cls, onclick }, label);
function slider(min, max, value, oninput, label) {
  const inp = h('input', { type: 'range', min, max, value, step: 1, dir: 'ltr', 'aria-label': label || '' });
  inp.addEventListener('input', () => oninput(+inp.value));
  return inp;
}

// ---------- ١) متتالية: نقاط (n, uₙ) ----------
function seqValues(o) {
  const [a, b] = o.n || [0, 10];
  const out = [];
  if (o.rec != null) {
    const f = compile(o.rec);
    let u = o.u0;
    for (let n = a; n <= b; n++) { out.push([n, u]); u = f({ u, x: u, n }); }
  } else {
    const f = compile(o.u);
    for (let n = a; n <= b; n++) out.push([n, f({ n })]);
  }
  return out;
}
function sequenceViz(o, ctx) {
  const vals = seqValues(o);
  const curves = [].concat(o.curve || []).map(fx);
  const vals2 = o.u2 ? seqValues({ ...o, u: o.u2, rec: null }) : null;
  const [a, b] = [vals[0][0], vals[vals.length - 1][0]];
  const x0 = a - 0.6, x1 = b + 0.6;
  const ys = vals.map((p) => p[1]).concat(vals2 ? vals2.map((p) => p[1]) : [], ...curves.map((c) => sample(c, Math.max(x0, a), x1, 60)));
  const [y0, y1] = o.y || autoRange(ys, (o.hlines || []).map((l) => l.y).concat(0));
  const F = frame(x0, x1, y0, y1);
  let shown = vals.length, cur = vals.length - 1;
  const render = () => {
    let s = axes(F);
    for (const l of o.hlines || []) s += hline(F, l.y, l.label, ctx.id);
    for (const c of curves) s += `<path d="${curvePath(F, c)}" fill="none" stroke="${C.muted}" stroke-width="1.3" stroke-dasharray="3 3" clip-path="url(#cl${ctx.id})"/>`;
    if (vals2) vals2.slice(0, shown).forEach(([n, v], i) => {
      const u = vals[i][1];
      if (!Number.isFinite(v)) return;
      s += `<line x1="${F.sx(n).toFixed(1)}" x2="${F.sx(n).toFixed(1)}" y1="${F.sy(Math.max(y0, Math.min(y1, u))).toFixed(1)}" y2="${F.sy(Math.max(y0, Math.min(y1, v))).toFixed(1)}" stroke="${C.gold}" stroke-width="3" opacity=".45"/>`;
      if (v >= y0 && v <= y1) s += `<circle cx="${F.sx(n).toFixed(1)}" cy="${F.sy(v).toFixed(1)}" r="${i === cur ? 5.5 : 3.6}" fill="${C.accent}" stroke="#fff" stroke-width="1.2"/>`;
    });
    if (o.arrows) for (let i = 0; i + 1 < shown; i++) {
      const [n, u] = vals[i], [m, v] = vals[i + 1];
      const c = v > u ? C.ok : v < u ? C.bad : C.muted;
      s += `<line x1="${F.sx(n)}" y1="${F.sy(u)}" x2="${F.sx(m)}" y2="${F.sy(v)}" stroke="${c}" stroke-width="2" opacity=".75"/>`;
    }
    vals.slice(0, shown).forEach(([n, u], i) => {
      if (!Number.isFinite(u) || u < y0 || u > y1) return;
      s += `<circle cx="${F.sx(n).toFixed(1)}" cy="${F.sy(u).toFixed(1)}" r="${i === cur ? 5.5 : 3.6}" fill="${i === cur ? C.accent : C.main}" stroke="#fff" stroke-width="1.2"/>`;
    });
    if (vals2) s += legend([{ color: C.main, label: o.name || 'uₙ' }, { color: C.accent, label: o.name2 || 'vₙ' }]);
    ctx.draw(s);
    const [n, u] = vals[cur];
    const nm = (o.name || 'u').replace(/ₙ$/, ''), nm2 = (o.name2 || 'v').replace(/ₙ$/, '');
    if (vals2) { const v = vals2[cur][1]; ctx.say(eq(`${nm}${sub(n)} = ${fmt(u)}      ${nm2}${sub(n)} = ${fmt(v)}`) + `<div>طول المجال بينهما:</div>` + eq(`${fmt(Math.abs(v - u))}`)); }
    else ctx.say(eq(`u${sub(n)} = ${fmt(u)}`));
  };
  const sl = slider(0, vals.length - 1, cur, (i) => { cur = i; shown = Math.max(shown, i + 1); render(); }, 'n');
  ctx.controls.append(button('▶ شغّل', () => {
    shown = 1; cur = 0; sl.value = 0; render();
    ctx.every(420, () => { if (shown >= vals.length) return false; shown++; cur = shown - 1; sl.value = cur; render(); return true; });
  }), h('span', { class: 'viz-sl' }, h('small', {}, 'n'), sl));
  render();
}

// ---------- ٢) تابع: مؤشر يمشي لـ ±∞، أو تصغير الرسم ----------
function functionViz(o, ctx) {
  const f = fx(o.f), g = o.g ? fx(o.g) : null;
  const dir = o.dir || 1;
  const [za, zb] = o.zoom || [1, 1000];
  const base = o.x || (dir > 0 ? [0, 10] : [-10, 0]);
  let t = o.mode === 'zoom' ? 0 : 35;
  const mag = (tt) => Math.exp(Math.log(za) + ((Math.log(zb) - Math.log(za)) * tt) / 100);
  const render = () => {
    let X0, X1, xT = null;
    if (o.mode === 'zoom') { const m = mag(t); X0 = o.half ? 0 : -m; X1 = m; }
    else if (o.static) { [X0, X1] = base; }
    else {
      xT = dir * mag(t);
      if (dir > 0) { X0 = base[0]; X1 = Math.max(base[1], xT * 1.12); } else { X0 = Math.min(base[0], xT * 1.12); X1 = base[1]; }
    }
    const extra = (o.extra || []).map((e) => ({ ...e, fn: fx(e.f) }));
    const fns = [f].concat(g ? [g] : [], extra.map((e) => e.fn));
    const ys = fns.flatMap((fn) => sample(fn, X0, X1));
    const [y0, y1] = o.y || autoRange(ys, (o.hlines || []).map((l) => l.y));
    const F = frame(X0, X1, y0, y1);
    let s = axes(F);
    for (const l of o.hlines || []) s += hline(F, l.y, l.label, ctx.id);
    if (g) s += `<path d="${curvePath(F, g)}" fill="none" stroke="${C.accent}" stroke-width="2.4" stroke-dasharray="${o.mode === 'zoom' ? '6 4' : '0'}" clip-path="url(#cl${ctx.id})"/>`;
    for (const e of extra) s += `<path d="${curvePath(F, e.fn)}" fill="none" stroke="${C[e.color] || e.color || C.gold}" stroke-width="2" ${e.dash === false ? '' : 'stroke-dasharray="5 4"'} clip-path="url(#cl${ctx.id})"/>`;
    s += `<path d="${curvePath(F, f)}" fill="none" stroke="${C.main}" stroke-width="2.4" clip-path="url(#cl${ctx.id})"/>`;
    const items = [{ color: C.main, label: o.name || 'f(x)' }];
    if (g) items.push({ color: C.accent, label: o.glabel || 'g(x)', dash: o.mode === 'zoom' });
    for (const e of extra) items.push({ color: C[e.color] || e.color || C.gold, label: e.name || '', dash: e.dash !== false });
    s += legend(items);
    if (xT !== null) {
      const yT = f(xT);
      if (Number.isFinite(yT) && yT >= y0 && yT <= y1) {
        const X = F.sx(xT), Y = F.sy(yT);
        s += `<line x1="${X}" x2="${X}" y1="${Y}" y2="${M.t + F.ih}" stroke="${C.accent}" stroke-dasharray="2 3"/>`;
        s += `<circle cx="${X}" cy="${Y}" r="5.5" fill="${C.accent}" stroke="#fff" stroke-width="1.5"/>`;
      }
      if (g && o.diff) ctx.say(eq(`x = ${fmt(xT)}`) + eq(`${o.name || 'f(x)'} ≈ ${fmt(f(xT))}`) + `<div>والفرق بينهم:</div>` + eq(`${o.name || 'f(x)'} − ${o.glabel || 'g(x)'} ≈ ${fmt(f(xT) - g(xT))}`));
      else ctx.say(eq(`x = ${fmt(xT)}   ⟹   f(x) ≈ ${fmt(yT)}`));
    } else if (g && o.mode === 'zoom') {
      const xe = o.half ? X1 : -X1, rel = Math.abs((f(xe) - g(xe)) / g(xe));
      ctx.say(eq(`${fmt(X0)} ≤ x ≤ ${fmt(X1)}`) + `<div>الفرق بين المنحنيين عند طرف الرسم:</div>` + eq(`≈ ${fmt(Math.round(rel * 1000) / 10)} %`));
    }
    ctx.draw(s);
  };
  if (o.static) { render(); return; }
  const lab = o.mode === 'zoom' ? 'صغّر الرسم 🔭' : (dir > 0 ? 'كبّر x ←' : 'صغّر x ←');
  const sl = slider(0, 100, t, (v) => { t = v; render(); }, lab);
  ctx.controls.append(button('▶ شغّل', () => {
    t = 0; sl.value = 0; render();
    ctx.every(60, () => { if (t >= 100) return false; t += 2; sl.value = t; render(); return true; });
  }), h('span', { class: 'viz-sl' }, h('small', {}, lab), sl));
  render();
}

// ---------- ٣) سلسلة بالتدريج: u₀ → u₁ → u₂ … ----------
function chainViz(o, ctx) {
  const f = compile(o.rec);
  const vals = [o.u0];
  for (let i = 0; i < (o.steps || 4); i++) vals.push(f({ u: vals[i], x: vals[i], n: i }));
  const row = h('div', { class: 'chain', dir: 'ltr' });
  ctx.art.append(row);
  let shown = 1;
  const render = () => {
    row.replaceChildren();
    vals.forEach((v, i) => {
      if (i > 0) row.append(h('span', { class: 'chain-op' + (i < shown ? '' : ' ghost') }, h('small', {}, o.op || 'f'), '⟶'));
      row.append(h('span', { class: 'chain-box' + (i < shown ? ' on' : ' ghost') }, h('small', {}, `u${sub(i)}`), i < shown ? fmt(v) : '؟'));
    });
    ctx.say(shown < vals.length ? `لتعرف ${ltr('u' + sub(shown))} لازم تعرف ${ltr('u' + sub(shown - 1))} أول` : 'هيك منمشي حد ورا حد. الصيغة الصريحة بتعطيك أي حد مباشرة بدون ما تمرق على اللي قبله.');
  };
  ctx.controls.append(button('➕ الحد اللي بعده', () => { if (shown < vals.length) shown++; render(); }),
    button('↺ من الأول', () => { shown = 1; render(); }));
  render();
}

// ---------- ٤) أعمدة: حسابية (+r) وهندسية (×q) ----------
function barsViz(o, ctx) {
  const vals = seqValues({ ...o, n: [0, o.n ?? 6] });
  const ys = vals.map((p) => p[1]);
  const lo = Math.min(0, ...ys), hi = Math.max(0, ...ys);
  const pad = (hi - lo) * 0.16 || 1;
  const F = frame(-0.7, vals.length - 0.3, lo - (lo < 0 ? pad : 0), hi + pad);
  let shown = vals.length;
  const render = () => {
    let s = axes(F, { xTicks: false, yAxis: false });
    const bw = Math.min(26, (F.iw / vals.length) * 0.62);
    vals.forEach(([n, u], i) => {
      const X = F.sx(n), Y0 = F.sy(0), Y = F.sy(u);
      const on = i < shown;
      s += `<rect x="${(X - bw / 2).toFixed(1)}" y="${Math.min(Y, Y0).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.abs(Y0 - Y).toFixed(1)}" rx="3" fill="${on ? (u < 0 ? C.bad : C.main) : C.grid}" opacity="${on ? 0.9 : 0.5}"/>`;
      s += `<text x="${X}" y="${H - 8}" class="tk" text-anchor="middle">u${sub(n)}</text>`;
      if (on) s += `<text x="${X}" y="${(u >= 0 ? Y - 4 : Y + 11).toFixed(1)}" class="lbl" text-anchor="middle" fill="${C.ink}">${fmt(u)}</text>`;
      if (i > 0 && i < shown) {
        const Xp = F.sx(vals[i - 1][0]), top = M.t + 2;
        s += `<text x="${((X + Xp) / 2).toFixed(1)}" y="${top + 8}" class="lbl op" text-anchor="middle" fill="${C.accent}">${esc(o.op || '')}</text>`;
      }
    });
    ctx.draw(s);
  };
  ctx.controls.append(button('▶ شغّل', () => {
    shown = 1; render();
    ctx.every(500, () => { if (shown >= vals.length) return false; shown++; render(); return true; });
  }));
  ctx.say(o.note ? esc(o.note) : '');
  render();
}

// ---------- ٥) مجموع غاوس: درج + نسخة مقلوبة = مستطيل ----------
function gaussViz(o, ctx) {
  let n = o.n || 6, flipped = false;
  const say = () => {
    const S = (n * (n + 1)) / 2;
    ctx.say(flipped
      ? `<div>صار عنا مستطيل:</div>${eq(`${n} × ${n + 1} = ${n * (n + 1)}`)}<div>والدرج الأخضر نصّه:</div>${eq(`1 + 2 + … + ${n} = ${n * (n + 1)} ÷ 2 = ${S}`)}`
      : `<div>كم مربع أخضر في؟</div>${eq(`1 + 2 + … + ${n} = ?`)}<div>اكبس «ركّب نسخة مقلوبة».</div>`);
  };
  const show = () => requestAnimationFrame(() => requestAnimationFrame(() =>
    ctx.art.querySelectorAll('.g2').forEach((r, i) => { r.style.transitionDelay = flipped ? `${(i % 12) * 25}ms` : '0ms'; r.classList.toggle('in', flipped); })));
  const render = () => {
    const cell = Math.min(24, 180 / (n + 1), 300 / n);
    const ox = (W - n * cell) / 2, oy = H - 14;
    let s = '';
    for (let k = 1; k <= n; k++) {
      for (let j = 0; j < k; j++) s += `<rect x="${ox + (k - 1) * cell + 1}" y="${oy - (j + 1) * cell + 1}" width="${cell - 2}" height="${cell - 2}" rx="2" fill="${C.main}"/>`;
      for (let j = 0; j < n + 1 - k; j++) s += `<rect class="g2" x="${ox + (k - 1) * cell + 1}" y="${oy - (k + j + 1) * cell + 1}" width="${cell - 2}" height="${cell - 2}" rx="2" fill="${C.gold}"/>`;
      s += `<text x="${ox + (k - 0.5) * cell}" y="${oy + 11}" class="tk" text-anchor="middle">${k}</text>`;
    }
    ctx.draw(s);
    show(); say();
  };
  const flip = button('🔄 ركّب نسخة مقلوبة', () => { flipped = !flipped; flip.textContent = flipped ? '↺ شيلها' : '🔄 ركّب نسخة مقلوبة'; show(); say(); });
  ctx.controls.append(flip, h('span', { class: 'viz-sl' }, h('small', {}, 'n'), slider(3, 10, n, (v) => { n = v; render(); }, 'n')));
  render();
}

// ---------- ٦) العنكبوت: uₙ₊₁ = f(uₙ) ----------
function cobwebViz(o, ctx) {
  const f = fx(o.f);
  const steps = o.steps || 6;
  const us = [o.u0];
  for (let i = 0; i < steps; i++) us.push(f(us[i]));
  const [x0, x1] = o.x || [Math.min(...us) - 1, Math.max(...us) + 1];
  const F = frame(x0, x1, x0, x1);
  const L = o.fixed;
  let k = 0;
  const render = () => {
    let s = axes(F);
    s += `<path d="${curvePath(F, (x) => x)}" stroke="${C.muted}" stroke-width="1.3" fill="none" clip-path="url(#cl${ctx.id})"/>`;
    s += `<path d="${curvePath(F, f)}" stroke="${C.main}" stroke-width="2.4" fill="none" clip-path="url(#cl${ctx.id})"/>`;
    s += legend([{ color: C.main, label: o.flabel || 'y = f(x)' }, { color: C.muted, label: 'y = x' }]);
    if (L != null) s += `<line x1="${F.sx(L)}" x2="${F.sx(L)}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${C.accent}" stroke-dasharray="5 4"/><text x="${F.sx(L) + 4}" y="${M.t + F.ih - 6}" class="lbl" fill="${C.accent}">ℓ = ${fmt(L)}</text>`;
    let d = `M${F.sx(us[0])} ${F.sy(Math.max(x0, 0))}`;
    for (let i = 0; i < k; i++) d += `L${F.sx(us[i])} ${F.sy(us[i + 1])}L${F.sx(us[i + 1])} ${F.sy(us[i + 1])}`;
    if (k > 0) s += `<path d="${d}" stroke="${C.accent}" stroke-width="1.8" fill="none" clip-path="url(#cl${ctx.id})"/>`;
    for (let i = 0; i <= k; i++) s += `<circle cx="${F.sx(us[i])}" cy="${F.sy(Math.max(x0, 0))}" r="${i === k ? 5 : 3.5}" fill="${i === k ? C.accent : C.main}" stroke="#fff"/>`;
    ctx.draw(s);
    let msg = eq(`u${sub(k)} = ${fmt(us[k])}`);
    if (L != null) {
      msg += `<div>المسافة عن ℓ:</div>` + eq(`v${sub(k)} = u${sub(k)} − ${fmt(L)} = ${fmt(us[k] - L)}`);
      if (k > 0 && Math.abs(us[k - 1] - L) > 1e-12) msg += eq(`v${sub(k)} ÷ v${sub(k - 1)} = ${fmt((us[k] - L) / (us[k - 1] - L))}`);
    }
    ctx.say(msg);
  };
  ctx.controls.append(button('➕ خطوة', () => { if (k < steps) k++; render(); }), button('▶ شغّل', () => {
    k = 0; render(); ctx.every(700, () => { if (k >= steps) return false; k++; render(); return true; });
  }), button('↺', () => { k = 0; render(); }));
  render();
}

// ---------- ٧) الدومينو: الإثبات بالتدريج ----------
function dominoViz(o, ctx) {
  const N = o.count || 9, from = o.from ?? 0, gapAt = o.gapAt ?? 4;
  let base = true, heredity = true;
  const wrap = h('div', { class: 'domino-wrap' });
  ctx.art.append(wrap);
  const layout = () => {
    const pos = [];
    let x = 26;
    for (let i = 0; i < N; i++) { pos.push(x); x += 31 + (!heredity && i === gapAt ? 46 : 0); }
    return pos;
  };
  const draw = () => {
    const pos = layout();
    const w = Math.max(W, pos[N - 1] + 34);
    let s = `<svg viewBox="0 0 ${w} 120" role="img" aria-label="دومينو" direction="ltr"><line x1="0" x2="${w}" y1="96" y2="96" stroke="${C.axis}" stroke-width="2"/>`;
    pos.forEach((x, i) => {
      s += `<g class="dom" data-i="${i}"><rect x="${x}" y="46" width="11" height="50" rx="2" fill="${C.main}"/></g>`;
      s += `<text x="${x + 5.5}" y="112" class="tk" text-anchor="middle">E(${from + i})</text>`;
    });
    if (!heredity) s += `<text x="${pos[gapAt] + 40}" y="38" class="lbl" fill="${C.bad}" text-anchor="middle">فجوة!</text>`;
    s += `</svg>`;
    wrap.innerHTML = s;
  };
  const run = () => {
    draw();
    const doms = [...wrap.querySelectorAll('.dom')];
    if (!base) { ctx.say('ما دفعنا أول حجر (ما تحققنا من الحالة القاعدية)، فما في ولا حجر وقع. الوراثة لحالها ما بتكفي.'); return; }
    const last = heredity ? N - 1 : gapAt;
    let i = 0;
    ctx.say('…');
    ctx.every(230, () => {
      doms[i].classList.add('fall');
      if (i >= last) {
        ctx.say(heredity
          ? `كل الأحجار وقعت: ${ltr(`E(${from})`)} صحيحة، وكل حجر بيوقّع اللي بعده، إذن ${ltr('E(n)')} صحيحة لكل ${ltr(`n ≥ ${from}`)}.`
          : `الوقعة وقفت عند ${ltr(`E(${from + gapAt})`)}: إذا الوراثة مش صحيحة لكل ${ltr('p')}، ما منقدر نوصل لكل الأعداد.`);
        return false;
      }
      i++; return true;
    });
  };
  if (o.toggles) {
    const tb = button('', () => { base = !base; sync(); draw(); ctx.say(''); });
    const th = button('', () => { heredity = !heredity; sync(); draw(); ctx.say(''); });
    const sync = () => {
      tb.textContent = base ? '✓ الحالة القاعدية' : '✗ بدون حالة قاعدية';
      th.textContent = heredity ? '✓ الوراثة لكل p' : '✗ الوراثة ناقصة';
      tb.classList.toggle('on', base); th.classList.toggle('on', heredity);
    };
    sync();
    ctx.controls.append(tb, th);
  }
  ctx.controls.append(button('▶ ادفع أول حجر', run, 'chip stuck'));
  draw();
  ctx.say(o.toggles ? 'جرّب تشيل وحدة من الخطوتين وشوف شو بيصير.' : '');
}

// ---------- ٨) شبكة أعداد أولية: التحقق من حالات كتيرة مش إثبات ----------
function primesViz(o, ctx) {
  const f = compile(o.expr);
  const [a, b] = o.n || [0, 41];
  const factor = (v) => { if (v < 2) return 1; for (let d = 2; d * d <= v; d++) if (v % d === 0) return d; return v; };
  const grid = h('div', { class: 'pgrid', dir: 'ltr' });
  ctx.art.append(grid);
  const cells = [];
  for (let n = a; n <= b; n++) {
    const v = f({ n }), d = factor(v), prime = d === v;
    const c = h('button', { class: 'pcell', title: String(v) }, String(n));
    c.onclick = () => ctx.say(eq(`n = ${n}:   ${o.name || o.expr} = ${v}${prime ? '' : ` = ${d} × ${v / d}`}`) + `<div>${prime ? 'عدد أولي ✓' : 'مش أولي ✗'}</div>`);
    cells.push({ c, prime });
    grid.append(c);
  }
  const reveal = () => {
    cells.forEach((x) => x.c.classList.remove('yes', 'no'));
    let i = 0;
    ctx.every(90, () => {
      const x = cells[i];
      x.c.classList.add(x.prime ? 'yes' : 'no');
      if (!x.prime) { ctx.say(`${i} حالة صحيحة ورا بعض… وعند ${ltr(`n = ${a + i}`)} خربت! اكبس على أي مربع لتشوف الحساب.`); return false; }
      i++;
      if (i >= cells.length) return false;
      ctx.say(`${ltr(`n = ${a + i - 1}`)} ✓ … لهلّق كلها أولية`);
      return true;
    });
  };
  ctx.controls.append(button('▶ جرّب الحالات وحدة وحدة', reveal, 'chip stuck'));
  ctx.say(`<div>هل العبارة دايماً بتعطي عدد أولي؟</div>${eq(o.name || o.expr)}`);
}

// ---------- ٩) شريط ε (أو خط M): من أي x بيصير التابع جوّا الشريط؟ ----------
function epsilonViz(o, ctx) {
  const f = fx(o.f);
  const isM = o.mode === 'M';
  const [x0, x1] = o.x || [0, 20];
  const [r0, r1] = isM ? (o.M || [5, 500]) : (o.eps || [0.5, 0.01]);
  let t = 30;
  const val = (tt) => Math.exp(Math.log(r0) + ((Math.log(r1) - Math.log(r0)) * tt) / 100);
  const grid = [];
  for (let i = 0; i <= 1500; i++) grid.push(x0 + ((x1 - x0) * i) / 1500);
  for (let i = 1; i <= 700; i++) grid.push(x1 * Math.pow(1e6 / Math.max(1, x1), i / 700));
  const findA = (v) => {
    let last = null;
    for (const x of grid) {
      const y = f(x);
      const bad = !Number.isFinite(y) || (isM ? y <= v : Math.abs(y - o.l) >= v);
      if (bad) last = x;
    }
    return last;
  };
  const render = () => {
    const v0 = val(t), v = isM ? Math.round(v0) : +v0.toPrecision(2);
    const A = findA(v);
    const X1 = Math.max(x1, A != null ? A * 1.25 : x1);
    const ys = sample(f, x0, X1).concat(isM ? [v] : [o.l - v, o.l + v]);
    const [y0, y1] = o.y || autoRange(ys, isM ? [v] : [o.l + 2 * v, o.l - 2 * v]);
    const F = frame(x0, X1, y0, y1);
    let s = axes(F);
    if (isM) {
      const Y = F.sy(v);
      s += `<rect x="${M.l}" y="${M.t}" width="${F.iw}" height="${Math.max(0, Y - M.t)}" fill="#dfe8fb" opacity=".7" clip-path="url(#cl${ctx.id})"/>`;
      s += hline(F, v, 'y = M', ctx.id, C.main);
    } else {
      const Ya = F.sy(o.l + v), Yb = F.sy(o.l - v);
      s += `<rect x="${M.l}" y="${Math.min(Ya, Yb)}" width="${F.iw}" height="${Math.abs(Yb - Ya)}" fill="#dfe8fb" opacity=".8" clip-path="url(#cl${ctx.id})"/>`;
      s += hline(F, o.l, o.llabel || `y = ${fmt(o.l)}`, ctx.id);
    }
    s += `<path d="${curvePath(F, f)}" fill="none" stroke="${C.main}" stroke-width="2.4" clip-path="url(#cl${ctx.id})"/>`;
    if (A != null && A >= x0 && A <= X1) {
      const XA = F.sx(A);
      s += `<line x1="${XA}" x2="${XA}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${C.accent}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      s += `<text x="${XA + 4}" y="${M.t + F.ih - 6}" class="lbl" fill="${C.accent}">A</text>`;
      s += `<path d="${curvePath(F, (x) => (x > A ? f(x) : NaN))}" fill="none" stroke="${C.ok}" stroke-width="3.4" clip-path="url(#cl${ctx.id})"/>`;
    }
    s += legend([{ color: C.main, label: o.name || 'f(x)' }]);
    ctx.draw(s);
    const cond = isM ? `f(x) > ${fmt(Math.round(v))}` : `|f(x) − ${fmt(o.l)}| < ${fmt(+v.toPrecision(2))}`;
    ctx.say(eq(isM ? `M = ${fmt(Math.round(v))}` : `ε = ${fmt(+v.toPrecision(2))}`) + (A == null
      ? `<div>من أول الرسم، كل القيم محققة الشرط:</div>${eq(cond)}`
      : `<div>بعد A كل القيم محققة الشرط (الجزء الأخضر):</div>${eq(`x > ${fmt(Math.round(A * 100) / 100)}  ⟹  ${cond}`)}`));
  };
  const lab = isM ? 'كبّر M' : 'صغّر ε';
  const sl = slider(0, 100, t, (vv) => { t = vv; render(); }, lab);
  ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, lab), sl));
  render();
}

// ---------- ١٠) الاقتراب من عدد a من اليمين ومن اليسار ----------
const fmtX = (x) => minus(String(Number(x.toFixed(6))));
function approachViz(o, ctx) {
  const f = fx(o.f), a = o.a, w = o.w || 2;
  const sides = o.sides || 'both';
  const [y0, y1] = o.y || [-10, 10];
  let t = 20;
  const F = frame(a - w, a + w, y0, y1);
  const render = () => {
    const d = w * Math.pow(10, (-4 * t) / 100);
    let s = axes(F);
    const XA = F.sx(a);
    s += `<line x1="${XA}" x2="${XA}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${o.asymptote ? C.accent : C.muted}" stroke-width="${o.asymptote ? 1.6 : 1}" stroke-dasharray="5 4"/>`;
    s += `<text x="${XA + 4}" y="${M.t + 10}" class="lbl" fill="${o.asymptote ? C.accent : C.muted}">x = ${fmt(a)}</text>`;
    if (o.l != null) s += hline(F, o.l, `y = ${fmt(o.l)}`, ctx.id);
    for (const e of o.extra || []) s += `<path d="${curvePath(F, fx(e.f))}" fill="none" stroke="${C[e.color] || e.color || C.gold}" stroke-width="2" stroke-dasharray="5 4" clip-path="url(#cl${ctx.id})"/>`;
    s += `<path d="${curvePath(F, f, 600)}" fill="none" stroke="${C.main}" stroke-width="2.4" clip-path="url(#cl${ctx.id})"/>`;
    if (o.dot != null) s += `<circle cx="${XA}" cy="${F.sy(o.dot)}" r="4.5" fill="${C.main}" stroke="#fff" stroke-width="1.5"/>`;
    if (o.hole != null) s += `<circle cx="${XA}" cy="${F.sy(o.hole)}" r="4.5" fill="#fff" stroke="${C.main}" stroke-width="2"/>`;
    const pts = [];
    if (sides !== 'left') pts.push(['+', a + d]);
    if (sides !== 'right') pts.push(['−', a - d]);
    const lines = [];
    for (const [sg, x] of pts) {
      const y = f(x), X = F.sx(x);
      if (!Number.isFinite(y)) continue;
      const inside = y >= y0 && y <= y1;
      const Y = inside ? F.sy(y) : (y > y1 ? M.t + 6 : M.t + F.ih - 6);
      s += inside
        ? `<circle cx="${X}" cy="${Y}" r="5.5" fill="${C.accent}" stroke="#fff" stroke-width="1.5"/>`
        : `<path d="M${X - 6} ${y > y1 ? Y + 6 : Y - 6}L${X} ${Y}L${X + 6} ${y > y1 ? Y + 6 : Y - 6}" fill="none" stroke="${C.accent}" stroke-width="2.4"/>`;
      lines.push(eq(`x = ${fmtX(x)}  ⟹  f(x) ≈ ${fmt(y)}`));
    }
    s += legend([{ color: C.main, label: o.name || 'f(x)' }].concat((o.extra || []).map((e) => ({ color: C[e.color] || e.color || C.gold, label: e.name || '', dash: true }))));
    ctx.draw(s);
    ctx.say(`<div>${sides === 'both' ? 'من اليمين ومن اليسار:' : sides === 'right' ? 'من اليمين:' : 'من اليسار:'}</div>` + lines.join(''));
  };
  const lab = `قرّب x من ${fmt(a)}`;
  const sl = slider(0, 100, t, (v) => { t = v; render(); }, lab);
  ctx.controls.append(button('▶ شغّل', () => {
    t = 0; sl.value = 0; render();
    ctx.every(60, () => { if (t >= 100) return false; t += 2; sl.value = t; render(); return true; });
  }), h('span', { class: 'viz-sl' }, h('small', {}, lab), sl));
  render();
}

// ---------- ١١) مبرهنة القيمة الوسطى: خط y = k وحلول f(x) = k، أو حصر الحل بالتنصيف ----------
function ivtViz(o, ctx) {
  const f = fx(o.f);
  const [a, b] = o.x;
  const ys = sample(f, a, b, 400);
  const [y0, y1] = o.y || autoRange(ys, [0]);
  const F = frame(a - (b - a) * 0.04, b + (b - a) * 0.04, y0, y1);
  const roots = (k) => {
    const out = [], n = 2000;
    let px = a, pv = f(a) - k;
    if (Math.abs(pv) < 1e-12) out.push(a);
    for (let i = 1; i <= n; i++) {
      const x = a + ((b - a) * i) / n, v = f(x) - k;
      if (Math.abs(v) < 1e-12) out.push(x);
      else if (pv * v < 0) { let lo = px, hi = x; for (let j = 0; j < 50; j++) { const m = (lo + hi) / 2; if ((f(lo) - k) * (f(m) - k) <= 0) hi = m; else lo = m; } out.push((lo + hi) / 2); }
      px = x; pv = v;
    }
    return out;
  };
  const base = () => {
    let s = axes(F);
    s += `<line x1="${F.sx(a)}" x2="${F.sx(a)}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${C.muted}" stroke-dasharray="3 3"/><line x1="${F.sx(b)}" x2="${F.sx(b)}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${C.muted}" stroke-dasharray="3 3"/>`;
    s += `<path d="${curvePath(F, (x) => (x >= a && x <= b ? f(x) : NaN), 500)}" fill="none" stroke="${C.main}" stroke-width="2.4" clip-path="url(#cl${ctx.id})"/>`;
    s += `<circle cx="${F.sx(a)}" cy="${F.sy(f(a))}" r="4" fill="${C.main}"/><circle cx="${F.sx(b)}" cy="${F.sy(f(b))}" r="4" fill="${C.main}"/>`;
    s += legend([{ color: C.main, label: o.name || 'f(x)' }]);
    return s;
  };
  if (o.mode === 'bisect') {
    let lo = a, hi = b, steps = 0;
    const render = () => {
      let s = base();
      s += `<rect x="${F.sx(lo)}" y="${M.t}" width="${Math.max(1, F.sx(hi) - F.sx(lo))}" height="${F.ih}" fill="${C.gold}" opacity=".18"/>`;
      s += hline(F, 0, '', ctx.id, C.muted);
      for (const x of [lo, hi]) s += `<circle cx="${F.sx(x)}" cy="${F.sy(f(x))}" r="5" fill="${f(x) < 0 ? C.bad : C.ok}" stroke="#fff" stroke-width="1.5"/>`;
      ctx.draw(s);
      ctx.say(eq(`f(${fmt(lo)}) ≈ ${fmt(f(lo))}    f(${fmt(hi)}) ≈ ${fmt(f(hi))}`) + `<div>الإشارتان مختلفتان، فالحل محصور في:</div>` + eq(`${fmt(lo)} < α < ${fmt(hi)}`) + (steps ? `<div>طول المجال صار ${fmt((hi - lo))} بعد ${steps} خطوات.</div>` : ''));
    };
    ctx.controls.append(button('✂️ نصّف المجال', () => {
      const m = (lo + hi) / 2;
      if (f(lo) * f(m) <= 0) hi = m; else lo = m;
      steps++; render();
    }, 'chip stuck'), button('↺', () => { lo = a; hi = b; steps = 0; render(); }));
    render();
    return;
  }
  const fa = f(a), fb = f(b), kmin = Math.min(fa, fb), kmax = Math.max(fa, fb);
  const lo = o.k ? o.k[0] : Math.min(...ys), hi = o.k ? o.k[1] : Math.max(...ys);
  let t = 50;
  const render = () => {
    const k = lo + ((hi - lo) * t) / 100;
    let s = base();
    s += `<rect x="${M.l}" y="${F.sy(kmax)}" width="${F.iw}" height="${F.sy(kmin) - F.sy(kmax)}" fill="${C.gold}" opacity=".13"/>`;
    s += hline(F, k, `y = ${fmt(Math.round(k * 100) / 100)}`, ctx.id, C.accent);
    const rs = roots(k);
    for (const x of rs) s += `<line x1="${F.sx(x)}" x2="${F.sx(x)}" y1="${F.sy(k)}" y2="${M.t + F.ih}" stroke="${C.accent}" stroke-dasharray="2 3"/><circle cx="${F.sx(x)}" cy="${F.sy(k)}" r="5.5" fill="${C.accent}" stroke="#fff" stroke-width="1.5"/>`;
    ctx.draw(s);
    const inside = k >= kmin && k <= kmax;
    ctx.say(eq(`k = ${fmt(Math.round(k * 100) / 100)}`) + `<div>${inside ? 'k بين f(a) و f(b)، فالمبرهنة بتضمن حل واحد على الأقل.' : 'k برّا المجال بين f(a) و f(b): المبرهنة ما بتضمن شي.'} عدد الحلول بالرسم: ${rs.length}</div>`);
  };
  const sl = slider(0, 100, t, (v) => { t = v; render(); }, 'حرّك k');
  ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, 'حرّك y = k'), sl));
  render();
}

// ---------- ١٢) من القاطع إلى المماس: M تقترب من A، وميل (AM) يقترب من f′(a) ----------
// mode 'approx': التقريب التآلفي f(a+h) ≈ f(a) + h·f′(a) والخطأ بينهما
const dnum = (f, x) => { const e = 1e-5; return (f(x + e) - f(x - e)) / (2 * e); };
function secantViz(o, ctx) {
  const f = fx(o.f), a = o.a, fa = f(a);
  const d = o.d != null ? o.d : dnum(f, a);
  const [X0, X1] = o.x || [a - 3, a + 3];
  const h0 = o.h || Math.min(X1 - a, a - X0) * 0.9;
  const [y0, y1] = o.y || autoRange(sample(f, X0, X1), [fa]);
  const F = frame(X0, X1, y0, y1);
  let t = 0, side = 1;
  const line = (m, x1, yy1, color, w, dash) => {
    const L = (x) => yy1 + m * (x - x1);
    return `<line x1="${F.sx(X0)}" y1="${F.sy(L(X0))}" x2="${F.sx(X1)}" y2="${F.sy(L(X1))}" stroke="${color}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ''} clip-path="url(#cl${ctx.id})"/>`;
  };
  const dot = (x, y, color, r = 5) => `<circle cx="${F.sx(x)}" cy="${F.sy(y)}" r="${r}" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
  const label = (x, y, txt, color, dx = 6, dy = -7) => `<text x="${F.sx(x) + dx}" y="${F.sy(y) + dy}" class="lbl" fill="${color}">${esc(txt)}</text>`;
  const render = () => {
    const h = side * h0 * Math.pow(10, (-3 * t) / 100);
    const xm = a + h, ym = f(xm), m = (ym - fa) / h;
    let s = axes(F);
    s += `<path d="${curvePath(F, f, 500)}" fill="none" stroke="${C.main}" stroke-width="2.4" clip-path="url(#cl${ctx.id})"/>`;
    if (o.mode === 'approx') {
      const yp = fa + h * d;
      s += line(d, a, fa, C.accent, 1.8, '6 4');
      s += `<line x1="${F.sx(xm)}" x2="${F.sx(xm)}" y1="${F.sy(ym)}" y2="${F.sy(yp)}" stroke="${C.gold}" stroke-width="3"/>`;
      s += dot(a, fa, C.main) + label(a, fa, 'A', C.main, -14) + dot(xm, ym, C.main, 4.5) + label(xm, ym, 'M', C.main) + dot(xm, yp, C.accent, 4.5) + label(xm, yp, 'P', C.accent, 6, 14);
      s += legend([{ color: C.main, label: o.name || 'f(x)' }, { color: C.accent, label: 'المماس في A', dash: true }]);
      ctx.draw(s);
      ctx.say(eq(`h = ${fmt(h)}`) + eq(`f(a+h) ≈ ${fmt(ym)}`) + eq(`f(a) + h·f′(a) ≈ ${fmt(yp)}`) + `<div>الفرق (الخط الأصفر) أصغر بكتير من h نفسه:</div>` + eq(`MP ≈ ${fmt(Math.abs(ym - yp))}`));
      return;
    }
    if (t >= 85 || o.tangent) s += line(d, a, fa, C.accent, 1.8, '6 4');
    s += line(m, a, fa, C.gold, 2.2);
    s += `<line x1="${F.sx(xm)}" x2="${F.sx(xm)}" y1="${F.sy(ym)}" y2="${M.t + F.ih}" stroke="${C.muted}" stroke-dasharray="2 3"/>`;
    s += dot(a, fa, C.main) + label(a, fa, 'A', C.main, -14) + dot(xm, ym, C.accent) + label(xm, ym, 'M', C.accent);
    s += legend([{ color: C.main, label: o.name || 'f(x)' }, { color: C.gold, label: 'القاطع (AM)' }].concat(t >= 85 || o.tangent ? [{ color: C.accent, label: 'المماس', dash: true }] : []));
    ctx.draw(s);
    ctx.say(eq(`h = ${fmt(h)}`) + `<div>ميل القاطع (AM):</div>` + eq(`(f(a+h) − f(a)) / h ≈ ${fmt(m)}`) + `<div>${t >= 85 ? 'M صارت لاصقة بـ A، والقاطع صار هو المماس:' : 'وكل ما M تقرب من A، الميل بيقرب من:'}</div>` + eq(`f′(${fmt(a)}) = ${fmt(Math.round(d * 1e6) / 1e6)}`));
  };
  const lab = 'قرّب M من A (h → 0)';
  const sl = slider(0, 100, t, (v) => { t = v; render(); }, lab);
  ctx.controls.append(button('▶ شغّل', () => {
    t = 0; sl.value = 0; render();
    ctx.every(60, () => { if (t >= 100) return false; t += 2; sl.value = t; render(); return true; });
  }), button('⇄ من الجهة التانية', () => { side = -side; render(); }), h('span', { class: 'viz-sl' }, h('small', {}, lab), sl));
  render();
}

// ---------- ١٣) إشارة المشتق والاطراد: مماس متحرّك، والمنحني ملوّن حسب إشارة f′ ----------
function slopeViz(o, ctx) {
  const f = fx(o.f), df = o.df ? fx(o.df) : (x) => dnum(f, x);
  const [X0, X1] = o.x || [-3, 3];
  const [y0, y1] = o.y || autoRange(sample(f, X0, X1));
  const F = frame(X0, X1, y0, y1);
  const eps = o.eps || 1e-9;
  // نقاط انعدام المشتق (أو تغيّر إشارته) لنرسمها
  const zeros = [];
  { const n = 1200; let px = X0, pv = df(X0);
    for (let i = 1; i <= n; i++) { const x = X0 + ((X1 - X0) * i) / n, v = df(x);
      if (Number.isFinite(pv) && Number.isFinite(v) && pv * v < 0) { let lo = px, hi = x; for (let j = 0; j < 40; j++) { const mm = (lo + hi) / 2; if (df(lo) * df(mm) <= 0) hi = mm; else lo = mm; } zeros.push((lo + hi) / 2); }
      px = x; pv = v; } }
  for (const z of o.zeros || []) if (!zeros.some((q) => Math.abs(q - z) < 1e-3)) zeros.push(z);
  // المنحني مقطّع حسب إشارة f′
  const pieces = () => {
    let out = '', n = 500, cur = null, d = '';
    const flush = () => { if (d) out += `<path d="${d}" fill="none" stroke="${cur > 0 ? C.ok : cur < 0 ? C.bad : C.main}" stroke-width="2.8" clip-path="url(#cl${ctx.id})"/>`; d = ''; };
    let pen = false;
    for (let i = 0; i <= n; i++) {
      const x = X0 + ((X1 - X0) * i) / n, y = f(x), v = df(x);
      if (!Number.isFinite(y) || y < y0 - (y1 - y0) * 3 || y > y1 + (y1 - y0) * 3) { flush(); pen = false; continue; }
      const sg = Math.abs(v) < eps ? 0 : Math.sign(v);
      const P = F.sx(x).toFixed(1) + ' ' + F.sy(y).toFixed(1);
      if (sg !== cur && pen) { d += 'L' + P; flush(); d = 'M' + P; cur = sg; continue; }
      cur = sg; d += (pen ? 'L' : 'M') + P; pen = true;
    }
    flush();
    return out;
  };
  const curve = pieces();
  let t = o.start != null ? o.start : 15;
  const render = () => {
    const x = X0 + ((X1 - X0) * t) / 100, y = f(x), m = df(x);
    let s = axes(F) + curve;
    // شريط الإشارة تحت الرسم
    const n = 120, bw = F.iw / n;
    for (let i = 0; i < n; i++) { const xx = X0 + ((X1 - X0) * (i + 0.5)) / n, v = df(xx); if (Number.isFinite(v)) s += `<rect x="${(M.l + i * bw).toFixed(1)}" y="${M.t + F.ih - 5}" width="${(bw + 0.4).toFixed(1)}" height="5" fill="${v > eps ? C.ok : v < -eps ? C.bad : C.muted}" opacity=".55"/>`; }
    for (const z of zeros) { const yz = f(z); if (Number.isFinite(yz) && yz >= y0 && yz <= y1) s += `<circle cx="${F.sx(z)}" cy="${F.sy(yz)}" r="4" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>`; }
    if (Number.isFinite(y) && Number.isFinite(m)) {
      const half = (X1 - X0) * 0.16 / Math.sqrt(1 + (m * (F.ih / (y1 - y0)) / (F.iw / (X1 - X0))) ** 2);
      s += `<line x1="${F.sx(x - half)}" y1="${F.sy(y - m * half)}" x2="${F.sx(x + half)}" y2="${F.sy(y + m * half)}" stroke="${C.ink}" stroke-width="2" clip-path="url(#cl${ctx.id})"/>`;
      s += `<circle cx="${F.sx(x)}" cy="${F.sy(y)}" r="5.5" fill="${C.accent}" stroke="#fff" stroke-width="1.5"/>`;
    }
    s += legend([{ color: C.ok, label: 'f′ > 0  ↗' }, { color: C.bad, label: 'f′ < 0  ↘' }]);
    ctx.draw(s);
    const verdict = !Number.isFinite(m) ? 'المشتق غير معرّف هون.'
      : Math.abs(m) < 0.02 ? `المماس أفقي تقريباً: ${ltr('f′(x) ≈ 0')}. إذا تغيّرت الإشارة هون، فهي قيمة حدّية.`
      : m > 0 ? `المماس طالع: ${ltr('f′(x) > 0')}، يعني التابع متزايد هون (الأخضر).` : `المماس نازل: ${ltr('f′(x) < 0')}، يعني التابع متناقص هون (الأحمر).`;
    ctx.say(eq(`x = ${fmt(Math.round(x * 100) / 100)}      f′(x) ≈ ${fmt(Math.round(m * 1000) / 1000)}`) + `<div>${verdict}</div>`);
  };
  const lab = 'حرّك النقطة على المنحني';
  const sl = slider(0, 100, t, (v) => { t = v; render(); }, lab);
  ctx.controls.append(button('▶ شغّل', () => {
    t = 0; sl.value = 0; render();
    ctx.every(70, () => { if (t >= 100) return false; t += 1; sl.value = t; render(); return true; });
  }), h('span', { class: 'viz-sl' }, h('small', {}, lab), sl));
  render();
}

// ---------- ١٤) نهاية متتالية: شريط حول ℓ (أو فوق A) ودليل n₀ بعده كل الحدود جوّا ----------
function seqepsViz(o, ctx) {
  const vals = seqValues(o);
  const [a, b] = [vals[0][0], vals[vals.length - 1][0]];
  const F0 = (lo, hi) => frame(a - 0.6, b + 0.6, lo, hi);
  const inf = o.inf != null;
  const ys = vals.map((p) => p[1]);
  const [y0, y1] = o.y || autoRange(ys, inf ? [] : [o.l]);
  const F = F0(y0, y1);
  let t = 30;
  const render = () => {
    let lo, hi, label;
    if (inf) { const [A0, A1] = o.A; const A = A0 + ((A1 - A0) * t) / 100; lo = A; hi = Infinity; label = `A = ${fmt(Math.round(A * 100) / 100)}`; }
    else { const [e0, e1] = o.eps; const e = Math.exp(Math.log(e0) + ((Math.log(e1) - Math.log(e0)) * t) / 100); lo = o.l - e; hi = o.l + e; label = `ε = ${fmt(+e.toPrecision(2))}`; }
    const inside = ([, u]) => u > lo && u < hi;
    let n0 = null;
    for (let i = vals.length - 1; i >= 0; i--) { if (!inside(vals[i])) { n0 = i + 1 < vals.length ? vals[i + 1][0] : null; break; } if (i === 0) n0 = vals[0][0]; }
    let s = axes(F);
    const Y1 = F.sy(Math.min(hi, y1)), Y0 = F.sy(Math.max(lo, y0));
    s += `<rect x="${M.l}" y="${Y1}" width="${F.iw}" height="${Math.max(0, Y0 - Y1)}" fill="${C.main}" opacity=".12"/>`;
    if (!inf) s += hline(F, o.l, `ℓ = ${fmt(o.l)}`, ctx.id);
    else s += hline(F, lo, '', ctx.id, C.main);
    if (n0 != null) s += `<line x1="${F.sx(n0 - 0.5)}" x2="${F.sx(n0 - 0.5)}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${C.accent}" stroke-dasharray="4 3"/><text x="${F.sx(n0 - 0.5) + 3}" y="${M.t + F.ih - 6}" class="lbl" fill="${C.accent}">n₀</text>`;
    for (const p of vals) { const [n, u] = p; if (!Number.isFinite(u) || u < y0 || u > y1) continue; s += `<circle cx="${F.sx(n).toFixed(1)}" cy="${F.sy(u).toFixed(1)}" r="3.6" fill="${n0 != null && n >= n0 ? C.ok : C.muted}" stroke="#fff" stroke-width="1.1"/>`; }
    s += legend([{ color: C.main, label: o.name || 'uₙ' }]);
    ctx.draw(s);
    ctx.say(eq(label) + (n0 == null ? `<div>ولا دليل بالرسم بعده كل الحدود جوّا الشريط. كبّر الرسم أو غيّر الشريط.</div>`
      : `<div>من الدليل n₀ = ${n0} وطالع، كل الحدود (الخضر) ${inf ? 'أكبر من A' : 'جوّا الشريط'}:</div>` + eq(inf ? `n ≥ ${n0}  ⟹  uₙ > ${fmt(Math.round(lo * 100) / 100)}` : `n ≥ ${n0}  ⟹  |uₙ − ${fmt(o.l)}| < ${fmt(+(hi - o.l).toPrecision(2))}`)));
  };
  const lab = inf ? 'كبّر A' : 'صغّر ε';
  const sl = slider(0, 100, t, (v) => { t = v; render(); }, lab);
  ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, lab), sl));
  render();
}

// ---------- ln يحوّل الجداء إلى مجموع: ln(ab) = ln a + ln b ----------
function lnprodViz(o, ctx) {
  const [X0, X1] = o.x || [0, 16];
  const [y0, y1] = o.y || [-2.6, 3];
  const F = frame(X0, X1, y0, y1);
  const curve = `<path d="${curvePath(F, Math.log, 400)}" fill="none" stroke="${C.ink}" stroke-width="2.2" clip-path="url(#cl${ctx.id})"/>`;
  let a = o.a || 2, b = o.b || 3;
  const [lo, hi] = o.range || [0.25, 4];
  const toT = (v) => Math.round(((v - lo) / (hi - lo)) * 100), fromT = (t) => Math.round((lo + ((hi - lo) * t) / 100) * 20) / 20;
  const bar = (x, from, to, color, w = 4) => `<line x1="${F.sx(x)}" x2="${F.sx(x)}" y1="${F.sy(from)}" y2="${F.sy(to)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" opacity=".9"/>`;
  const dot = (x, y, color) => `<circle cx="${F.sx(x)}" cy="${F.sy(y)}" r="4.5" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
  const lab = (x, txt, color) => `<text x="${F.sx(x)}" y="${M.t + F.ih + 16}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${color}">${txt}</text>`;
  const render = () => {
    const la = Math.log(a), lb = Math.log(b), p = a * b;
    let s = axes(F, { xTicks: false }) + curve;
    s += bar(a, 0, la, C.main) + dot(a, la, C.main) + lab(a, 'a', C.main);
    s += bar(b, 0, lb, C.accent) + dot(b, lb, C.accent) + lab(b, 'b', C.accent);
    if (p <= X1) {
      s += bar(p, 0, la, C.main, 6) + bar(p, la, la + lb, C.accent, 6) + dot(p, la + lb, C.gold) + lab(p, 'ab', C.gold);
    }
    s += legend([{ color: C.main, label: 'ln a' }, { color: C.accent, label: 'ln b' }, { color: C.gold, label: 'ln(ab)' }]);
    ctx.draw(s);
    const r = (v) => fmt(Math.round(v * 1000) / 1000);
    ctx.say(eq(`a = ${r(a)}    b = ${r(b)}    ab = ${r(p)}`) + eq(`ln a + ln b = ${r(la)} + (${r(lb)}) = ${r(la + lb)}`) + eq(`ln(ab) = ${r(Math.log(p))}`)
      + `<div>${p > X1 ? 'الجداء خارج الرسم؛ صغّر أحد العددين.' : 'عند النقطة ab نرصّ العمودين فوق بعض: ارتفاعهما معاً هو بالضبط ln(ab).'}</div>`);
  };
  const sa = slider(0, 100, toT(a), (v) => { a = fromT(v); render(); }, 'a');
  const sb = slider(0, 100, toT(b), (v) => { b = fromT(v); render(); }, 'b');
  ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, 'a'), sa), h('span', { class: 'viz-sl' }, h('small', {}, 'b'), sb));
  render();
}

// ---------- عائلة التوابع الأصلية: G = F + k (انسحاب شاقولي، والميول نفسها) ----------
function antiderivViz(o, ctx) {
  const Fn = fx(o.F), f = fx(o.f);
  const [X0, X1] = o.x || [-3, 3];
  const [klo, khi] = o.k || [-3, 3];
  const [y0, y1] = o.y || autoRange(sample(Fn, X0, X1).concat(sample((x) => Fn(x) + klo, X0, X1), sample((x) => Fn(x) + khi, X0, X1)));
  const F = frame(X0, X1, y0, y1);
  const ticks = o.ticks || [X0 + (X1 - X0) * 0.25, X0 + (X1 - X0) * 0.5, X0 + (X1 - X0) * 0.75];
  const pt = o.point || null;
  const snap = (v) => Math.round(v * 20) / 20;
  let k = o.k0 ?? 0;
  const toT = (v) => Math.round(((v - klo) / (khi - klo)) * 200), fromT = (t) => snap(klo + ((khi - klo) * t) / 200);
  const ghosts = [];
  for (let j = Math.ceil(klo); j <= Math.floor(khi); j++) ghosts.push(j);
  const render = () => {
    const G = (x) => Fn(x) + k;
    let s = axes(F);
    for (const j of ghosts) s += `<path d="${curvePath(F, (x) => Fn(x) + j)}" fill="none" stroke="${C.muted}" stroke-width="1" opacity=".45" clip-path="url(#cl${ctx.id})"/>`;
    s += `<path d="${curvePath(F, G, 400)}" fill="none" stroke="${C.main}" stroke-width="2.6" clip-path="url(#cl${ctx.id})"/>`;
    for (const t of ticks) {
      const yv = G(t), m = f(t);
      if (!Number.isFinite(yv) || yv < y0 || yv > y1) continue;
      const dx = F.sx(t + 1) - F.sx(t), dy = F.sy(yv + m) - F.sy(yv), L = Math.hypot(dx, dy) || 1, r = 20;
      const X = F.sx(t), Y = F.sy(yv);
      s += `<line x1="${(X - (dx / L) * r).toFixed(1)}" y1="${(Y - (dy / L) * r).toFixed(1)}" x2="${(X + (dx / L) * r).toFixed(1)}" y2="${(Y + (dy / L) * r).toFixed(1)}" stroke="${C.accent}" stroke-width="2.4" stroke-linecap="round"/>`;
      s += `<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="3.4" fill="${C.accent}" stroke="#fff" stroke-width="1.2"/>`;
    }
    let hit = false;
    if (pt) {
      hit = Math.abs(G(pt[0]) - pt[1]) < 0.03;
      s += `<circle cx="${F.sx(pt[0]).toFixed(1)}" cy="${F.sy(pt[1]).toFixed(1)}" r="6" fill="${hit ? C.ok : C.gold}" stroke="#fff" stroke-width="1.6"/>`;
    }
    s += legend([{ color: C.main, label: o.glabel || 'G = F + k' }, { color: C.accent, label: o.tlabel || 'slope = f(x)' }]);
    ctx.draw(s);
    const slopes = ticks.map((t) => `f(${fmt(+t.toFixed(2))}) = ${fmt(Math.round(f(t) * 1000) / 1000)}`).join('    ');
    let msg = 'حرّك k: المنحني ينسحب للأعلى أو للأسفل، لكن ميول المماسات (الخطوط الحمراء) لا تتغيّر أبداً، لأن مشتق كل منحني هو f نفسه.';
    if (pt) msg = hit ? `✓ هذا هو التابع الأصلي الوحيد الذي يمر بالنقطة المطلوبة.` : 'حرّك k حتى يمر المنحني بالنقطة الصفراء: يوجد منحني واحد فقط يمر بها.';
    ctx.say(eq(`k = ${fmt(k)}`) + eq(slopes) + `<div>${msg}</div>`);
  };
  const sk = slider(0, 200, toT(k), (v) => { k = fromT(v); render(); }, 'k');
  ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, 'k'), sk));
  if (pt) ctx.controls.append(button('أوجد k', () => { k = snap(pt[1] - Fn(pt[0])); sk.value = toT(k); render(); }));
  render();
}

// ---------- التكامل المحدد = مساحة جبرية (أزرق فوق المحور، أحمر تحته) ----------
function simpson(fn, a, b, n = 600) {
  if (a === b) return 0;
  const hh = (b - a) / n;
  let s = fn(a) + fn(b);
  for (let i = 1; i < n; i++) s += fn(a + i * hh) * (i % 2 ? 4 : 2);
  return (s * hh) / 3;
}
function areaViz(o, ctx) {
  const f = fx(o.f), g = o.g ? fx(o.g) : () => 0;
  const [X0, X1] = o.x || [-1, 3];
  const [y0, y1] = o.y || autoRange(sample(f, X0, X1).concat(o.g ? sample(g, X0, X1) : []), [0]);
  const F = frame(X0, X1, y0, y1);
  const mode = o.mode || 'signed';      // signed | abs | between | riemann
  const Fp = o.F ? fx(o.F) : null;      // تابع أصلي لعرض F(b) − F(a)
  let a = o.a ?? X0, b = o.b ?? X1, n = o.n || 4;
  const aL = o.alabel ?? 'a', bL = o.blabel || 'b';
  const [blo, bhi] = o.bRange || [a, b];
  const toT = (v) => Math.round(((v - blo) / (bhi - blo)) * 200), fromT = (t) => Math.round((blo + ((bhi - blo) * t) / 200) * 100) / 100;
  const r3 = (v) => fmt(Math.round(v * 1000 + (v >= 0 ? 1e-6 : -1e-6)) / 1000);
  const strip = (lo, hi) => {
    let s = '';
    const m = 240, xs = Array.from({ length: m + 1 }, (_, i) => lo + ((hi - lo) * i) / m);
    let seg = [], sign = 0;
    const flush = () => {
      if (seg.length > 1) {
        const top = seg.map((x) => `${F.sx(x).toFixed(1)} ${F.sy(Math.max(y0, Math.min(y1, f(x)))).toFixed(1)}`);
        const bot = seg.slice().reverse().map((x) => `${F.sx(x).toFixed(1)} ${F.sy(Math.max(y0, Math.min(y1, g(x)))).toFixed(1)}`);
        s += `<path d="M${top.join('L')}L${bot.join('L')}Z" fill="${sign > 0 ? C.main : C.accent}" opacity=".24"/>`;
      }
      seg = [];
    };
    for (const x of xs) {
      const d = f(x) - g(x), sg = d > 1e-12 ? 1 : d < -1e-12 ? -1 : 0;
      if (!Number.isFinite(d)) { flush(); continue; }
      if (sg && sign && sg !== sign) { seg.push(x); flush(); }
      if (sg) sign = sg;
      seg.push(x);
    }
    flush();
    return s;
  };
  const render = () => {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    let s = axes(F);
    if (mode === 'riemann') {
      const w = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const xl = a + i * w, xm = xl + w / 2, v = f(xm);
        if (!Number.isFinite(v)) continue;
        const Y = F.sy(Math.max(y0, Math.min(y1, v))), Y0 = F.sy(0);
        s += `<rect x="${Math.min(F.sx(xl), F.sx(xl + w)).toFixed(1)}" y="${Math.min(Y, Y0).toFixed(1)}" width="${Math.abs(F.sx(xl + w) - F.sx(xl)).toFixed(1)}" height="${Math.abs(Y0 - Y).toFixed(1)}" fill="${v >= 0 ? C.main : C.accent}" opacity=".28" stroke="${v >= 0 ? C.main : C.accent}" stroke-width=".8"/>`;
      }
    } else s += strip(lo, hi);
    if (o.g) s += `<path d="${curvePath(F, g, 400)}" fill="none" stroke="${C.accent}" stroke-width="2.2" clip-path="url(#cl${ctx.id})"/>`;
    s += `<path d="${curvePath(F, f, 400)}" fill="none" stroke="${C.main}" stroke-width="2.4" clip-path="url(#cl${ctx.id})"/>`;
    for (const [v, lab] of [[a, aL], [b, bL]]) {
      const X = F.sx(v).toFixed(1);
      s += `<line x1="${X}" x2="${X}" y1="${M.t}" y2="${M.t + F.ih}" stroke="${C.ink}" stroke-width="1.1" stroke-dasharray="4 3"/>`;
      if (lab) s += `<text x="${(+X + 3).toFixed(1)}" y="${M.t + F.ih - 5}" class="lbl" fill="${C.ink}">${esc(lab)}</text>`;
    }
    if (o.name || o.g) {
      const items = [{ color: C.main, label: o.name || 'f' }];
      if (o.g) items.push({ color: C.accent, label: o.glabel || 'g' });
      s += legend(items);
    }
    ctx.draw(s);
    const d = (x) => f(x) - g(x);
    // نقسم المجال عند أصفار f − g (بالتنصيف) فنكامل تابعاً أملس على كل جزء: دقة عالية
    const cuts = [lo];
    const m = 400;
    for (let i = 0; i < m; i++) {
      let u = lo + ((hi - lo) * i) / m, w = lo + ((hi - lo) * (i + 1)) / m;
      const du = d(u), dw = d(w);
      if (du * dw < 0) {
        for (let j = 0; j < 60; j++) { const c = (u + w) / 2; if (d(u) * d(c) <= 0) w = c; else u = c; }
        cuts.push((u + w) / 2);
      }
    }
    cuts.push(hi);
    let pos = 0, neg = 0;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const v = simpson(d, cuts[i], cuts[i + 1], 400);
      if (v >= 0) pos += v; else neg -= v;
    }
    const sgn = b >= a ? 1 : -1, I = sgn * (pos - neg);
    let out = eq((aL ? `${aL} = ${fmt(a)}    ` : '') + `${bL} = ${fmt(b)}`);
    if (mode === 'riemann') {
      const w = (b - a) / n;
      let S = 0;
      for (let i = 0; i < n; i++) S += f(a + (i + 0.5) * w) * w;
      out += eq(`n = ${n}    Σ = ${r3(S)}`) + eq(`∫ f(x) dx = ${r3(I)}`);
      out += `<div>كلما زاد عدد المستطيلات، اقترب مجموع مساحاتها (بإشاراتها) من التكامل.</div>`;
    } else if (mode === 'signed') {
      out += eq(`∫ f(x) dx = ${r3(pos)} − ${r3(neg)} = ${r3(I)}`);
      if (Fp) out += eq(`F(${bL}) − F(${aL || 'a'}) = ${r3(Fp(b) - Fp(a))}`);
      out += `<div>${neg > 1e-6 && pos > 1e-6 ? 'التكامل مساحة جبرية: الجزء الأزرق (فوق المحور) يُجمع، والأحمر (تحته) يُطرح.' : neg > 1e-6 ? 'التابع سالب هنا: التكامل سالب، والمساحة هي القيمة المطلقة له.' : 'التابع موجب هنا: التكامل يساوي مساحة السطح الملوّن.'}</div>`;
    } else if (mode === 'abs') {
      out += eq(`ℰ = ${r3(pos)} + ${r3(neg)} = ${r3(pos + neg)}`) + eq(`∫ f(x) dx = ${r3(I)}`);
      out += `<div>المساحة تجمع الجزأين بإشارة موجبة دائماً (تكامل |f|)، أما التكامل العادي فيطرح الجزء الأحمر.</div>`;
    } else {
      out += eq(`ℰ = ∫ |f − g| dx = ${r3(pos + neg)}`);
      out += `<div>${neg > 1e-6 && pos > 1e-6 ? 'يتبادل المنحنيان موقعيهما: نقسم المجال عند نقطة التقاطع ونجمع المساحتين.' : 'المساحة بين المنحنيين = تكامل (الأعلى − الأسفل).'}</div>`;
    }
    ctx.say(out);
  };
  if (o.bRange) {
    const sb = slider(0, 200, toT(b), (v) => { b = fromT(v); render(); }, 'b');
    ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, o.blabel || 'b'), sb));
  }
  if (mode === 'riemann') {
    const sn = slider(1, o.nmax || 40, n, (v) => { n = v; render(); }, 'n');
    ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, 'n'), sn));
  }
  render();
}

// ---------- الهندسة في الفراغ: مجسّمات وأشعة تُدار بالسحب ----------
const SP_PRESETS = {
  cube: { pts: { A: [0, 0, 0], B: [1, 0, 0], C: [1, 1, 0], D: [0, 1, 0], E: [0, 0, 1], F: [1, 0, 1], G: [1, 1, 1], H: [0, 1, 1] },
    faces: ['ABCD', 'EFGH', 'ABFE', 'BCGF', 'CDHG', 'DAEH'] },
  para: { pts: { A: [0, 0, 0], B: [1.3, 0, 0], C: [1.75, 0.95, 0], D: [0.45, 0.95, 0], E: [0.3, 0.15, 0.95], F: [1.6, 0.15, 0.95], G: [2.05, 1.1, 0.95], H: [0.75, 1.1, 0.95] },
    faces: ['ABCD', 'EFGH', 'ABFE', 'BCGF', 'CDHG', 'DAEH'] },
  tetra: { pts: { A: [0, 0.35, 0], B: [1.05, -0.35, 0], C: [1.5, 0.75, 0], D: [0.75, 0.35, 1.25] }, faces: ['ABC', 'ABD', 'BCD', 'CAD'] },
};
function spaceViz(o, ctx) {
  const pre = o.preset ? SP_PRESETS[o.preset] : null;
  const rename = o.names ? Object.fromEntries(Object.keys(pre.pts).map((k, i) => [k, o.names[i]])) : null;
  const rn = (n) => (rename ? rename[n] || n : n);
  const book = (o.map || (pre ? 'book' : 'frame')) === 'book';
  const P = {};
  const par = {};
  for (const [k, v] of Object.entries(o.params || {})) par[k] = v[2] ?? v[0];
  const frac = (s) => { if (s in par) return par[s]; const neg = String(s)[0] === '-'; const t = neg ? String(s).slice(1) : String(s); if (t in par) return -par[t]; const [a, b] = String(s).split('/'); return b == null ? +a : +a / +b; };
  const NAME = /[A-ZΩ][0-9']*/g;
  const evalPt = (e) => {
    if (Array.isArray(e)) return e.map((v) => (typeof v === 'number' ? v : compile(String(v))(par)));
    const s = String(e).replace(/\s+/g, '');
    let m;
    if ((m = s.match(/^mid\(([A-ZΩ][0-9']*),([A-ZΩ][0-9']*)\)$/))) return P[m[1]].map((v, i) => (v + P[m[2]][i]) / 2);
    if ((m = s.match(/^bary\((.*)\)$/))) {
      let w = 0; const r = [0, 0, 0];
      for (const part of m[1].split(',')) { const [n, a] = part.split(':'); const k = frac(a ?? 1); w += k; P[n].forEach((v, i) => { r[i] += k * v; }); }
      return r.map((v) => v / w);
    }
    const r = [0, 0, 0];
    for (let t of s.match(/[+-]?[^+-]+/g) || []) {
      let sg = 1;
      if (t[0] === '-') { sg = -1; t = t.slice(1); } else if (t[0] === '+') t = t.slice(1);
      let k = 1;
      if (t.includes('*')) { const [c, rest] = t.split('*'); k = frac(c); t = rest; }
      const ns = t.match(NAME) || [];
      if (ns.length === 1) P[ns[0]].forEach((v, i) => { r[i] += sg * k * v; });
      else if (ns.length === 2) P[ns[1]].forEach((v, i) => { r[i] += sg * k * (v - P[ns[0]][i]); });
      else throw new Error('نقطة غير مفهومة: ' + e);
    }
    return r;
  };
  const compute = () => {
    if (pre) for (const [k, v] of Object.entries(pre.pts)) P[rn(k)] = o.size ? [v[0] * o.size[0], v[1] * o.size[1], v[2] * o.size[2]] : v.slice();
    for (const [k, v] of Object.entries(o.points || {})) P[k] = evalPt(v);
  };
  compute();
  const faces = (o.faces || (pre ? pre.faces.map((f) => [...f].map(rn).join('')) : [])).map((f) => (Array.isArray(f) ? f : f.match(NAME)));
  const world = (p) => (book ? [-p[1], p[0], p[2]] : p);
  let W3 = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, world(v)]));
  // كائنات إضافية بإحداثيات (حلقات، أسطوانة، مخروط، كرة) بإحداثيات المعلم نفسه
  const toW = (p) => world(Array.isArray(p) ? p : P[p]);
  const names = Object.keys(W3);
  const allW = names.map((k) => W3[k]);
  for (const c of [...(o.rings || []), ...(o.cyl ? [o.cyl] : []), ...(o.cone ? [o.cone] : []), ...(o.sphere ? [o.sphere] : [])]) {
    for (const key of ['c', 'c0', 'c1', 'apex']) if (c[key]) { const q = toW(c[key]); allW.push(q, [q[0] + c.r, q[1] + c.r, q[2] + c.r], [q[0] - c.r, q[1] - c.r, q[2] - c.r]); }
  }
  if (o.axes) { const L = o.axes.len || 1.4; allW.push([L, 0, 0], [0, L, 0], [0, 0, L], [0, 0, 0]); }
  const cen = [0, 1, 2].map((i) => allW.reduce((s, p) => s + p[i], 0) / allW.length);
  const R0 = Math.max(0.5, ...allW.map((p) => Math.hypot(p[0] - cen[0], p[1] - cen[1], p[2] - cen[2])));
  const VW = 340, VH = 250;
  let th = ((o.theta ?? (book ? -22 : -32)) * Math.PI) / 180, ph = ((o.phi ?? 20) * Math.PI) / 180;
  // المقياس: نملأ الإطار في وضع البداية، دون تكبير مبالغ يُخرج الشكل عند التدوير
  let S = 1;
  {
    let mu = 1e-9, mv = 1e-9;
    for (const p of allW) {
      const X = p[0] - cen[0], Y = p[1] - cen[1], Z = p[2] - cen[2];
      const x1 = X * Math.cos(th) - Y * Math.sin(th), y1 = X * Math.sin(th) + Y * Math.cos(th);
      mu = Math.max(mu, Math.abs(y1)); mv = Math.max(mv, Math.abs(Z * Math.cos(ph) - x1 * Math.sin(ph)));
    }
    S = Math.min((VW / 2 - 22) / mu, (VH / 2 - 18) / mv, (1.35 * (VH / 2 - 8)) / R0);
  }
  const proj = (p) => {
    const X = p[0] - cen[0], Y = p[1] - cen[1], Z = p[2] - cen[2];
    const x1 = X * Math.cos(th) - Y * Math.sin(th), y1 = X * Math.sin(th) + Y * Math.cos(th);
    return { x: VW / 2 + S * y1, y: VH / 2 - S * (Z * Math.cos(ph) - x1 * Math.sin(ph)), d: x1 * Math.cos(ph) + Z * Math.sin(ph) };
  };
  const col = (c) => C[c] || c || C.accent;
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const solidC = faces.length ? [0, 1, 2].map((i) => { const vs = [...new Set(faces.flat())]; return vs.reduce((s, n) => s + W3[n][i], 0) / vs.length; }) : cen;
  const faceN = faces.map((f) => {
    const a = W3[f[0]], b = W3[f[1]], c = W3[f[2]], u = sub3(b, a), v = sub3(c, a);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const fc = [0, 1, 2].map((i) => f.reduce((s, q) => s + W3[q][i], 0) / f.length);
    if (n[0] * (fc[0] - solidC[0]) + n[1] * (fc[1] - solidC[1]) + n[2] * (fc[2] - solidC[2]) < 0) n = n.map((t) => -t);
    return n;
  });
  const edges = new Map();
  faces.forEach((f, fi) => f.forEach((q, i) => { const r = f[(i + 1) % f.length], key = [q, r].sort().join('|'); if (!edges.has(key)) edges.set(key, []); edges.get(key).push(fi); }));
  const vertexSet = new Set(faces.flat());
  const steps = o.steps || null;
  let step = 0;
  const shown = (el) => (el.step ?? 0) <= step;
  const label = o.labels || {};
  const nolab = new Set(o.nolabel || []);
  const ringPts = (c0, r, axis, n = 72) => Array.from({ length: n + 1 }, (_, i) => {
    const t = (2 * Math.PI * i) / n, a = r * Math.cos(t), b = r * Math.sin(t);
    const q = axis === 'x' ? [c0[0], c0[1] + a, c0[2] + b] : axis === 'y' ? [c0[0] + a, c0[1], c0[2] + b] : [c0[0] + a, c0[1] + b, c0[2]];
    return world(q);
  });
  const render = () => {
    const pr = Object.fromEntries(names.map((k) => [k, proj(W3[k])]));
    const pc = proj(solidC);
    const mk = ['main', 'accent', 'ok', 'gold', 'ink', 'muted'].map((c) => `<marker id="sa${ctx.id}${c}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${C[c]}"/></marker>`).join('');
    let s = `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${esc(o.caption || o.title || 'شكل في الفراغ')}" direction="ltr" style="touch-action:pan-y;cursor:grab"><defs>${mk}</defs>`;
    const line = (a, b, st) => `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" ${st}/>`;
    if (o.axes) {
      const L = o.axes.len || 1.4, O0 = proj([0, 0, 0]);
      [['x', [L, 0, 0]], ['y', [0, L, 0]], ['z', [0, 0, L]]].forEach(([n, q]) => {
        const e = proj(q);
        s += line(O0, e, `stroke="${C.axis}" stroke-width="1.3" marker-end="url(#sa${ctx.id}muted)"`);
        s += `<text x="${(e.x + 6).toFixed(1)}" y="${(e.y + 4).toFixed(1)}" class="lbl" fill="${C.muted}">${n}</text>`;
      });
      if (o.axes.unit) [['i', [1, 0, 0]], ['j', [0, 1, 0]], ['k', [0, 0, 1]]].forEach(([n, q]) => {
        const e = proj(q);
        s += line(O0, e, `stroke="${C.accent}" stroke-width="2.2" marker-end="url(#sa${ctx.id}accent)"`);
        s += `<text x="${(e.x - 12).toFixed(1)}" y="${(e.y - 4).toFixed(1)}" class="lbl" fill="${C.accent}" font-style="italic">${n}</text>`;
      });
      s += `<text x="${(O0.x - 12).toFixed(1)}" y="${(O0.y + 12).toFixed(1)}" class="lbl" fill="${C.ink}">O</text>`;
    }
    // الوجوه المظلّلة (مستويات)
    for (const pl of (o.polys || []).filter(shown)) {
      const pts = (Array.isArray(pl.p) ? pl.p : pl.p.match(NAME)).map((n) => pr[n]);
      s += `<path d="M${pts.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}Z" fill="${col(pl.color)}" opacity="${pl.opacity ?? 0.18}" stroke="${col(pl.color)}" stroke-width="1"/>`;
    }
    // حروف المجسّم: المخفية متقطّعة
    for (const [key, fis] of edges) {
      const [a, b] = key.split('|');
      const vis = fis.some((fi) => { const n = faceN[fi], x1 = n[0] * Math.cos(th) - n[1] * Math.sin(th); return x1 * Math.cos(ph) + n[2] * Math.sin(ph) > 1e-9; });
      s += line(pr[a], pr[b], vis ? `stroke="${C.main}" stroke-width="1.6"` : `stroke="${C.main}" stroke-width="1.1" stroke-dasharray="4 3" opacity=".6"`);
    }
    // حلقات/أسطوانة/مخروط/كرة
    const ringSvg = (pts, cd, st) => {
      let out = '';
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = proj(pts[i]), b = proj(pts[i + 1]);
        out += line(a, b, `${st} ${((a.d + b.d) / 2 < cd - 1e-9) ? 'stroke-dasharray="3 3" opacity=".55"' : ''}`);
      }
      return out;
    };
    for (const rg of o.rings || []) { const c0 = Array.isArray(rg.c) ? rg.c : P[rg.c]; s += ringSvg(ringPts(c0, rg.r, rg.axis), proj(world(c0)).d, `stroke="${col(rg.color || 'main')}" stroke-width="1.5"`); }
    const sil = (pts) => { let lo = null, hi = null; for (const q of pts) { const p = proj(q); if (!lo || p.x < lo.x) lo = p; if (!hi || p.x > hi.x) hi = p; } return [lo, hi]; };
    if (o.cyl) {
      const { c0, c1, r, axis = 'z' } = o.cyl, A0 = Array.isArray(c0) ? c0 : P[c0], A1 = Array.isArray(c1) ? c1 : P[c1];
      const r0 = ringPts(A0, r, axis), r1 = ringPts(A1, r, axis);
      s += ringSvg(r0, proj(world(A0)).d, `stroke="${C.main}" stroke-width="1.5"`) + ringSvg(r1, proj(world(A1)).d - 9, `stroke="${C.main}" stroke-width="1.5"`);
      const [l0, h0] = sil(r0), [l1, h1] = sil(r1);
      s += line(l0, l1, `stroke="${C.main}" stroke-width="1.5"`) + line(h0, h1, `stroke="${C.main}" stroke-width="1.5"`);
    }
    if (o.cone) {
      const { apex, c, r, axis = 'z' } = o.cone, Ap = Array.isArray(apex) ? apex : P[apex], Cb = Array.isArray(c) ? c : P[c];
      const rb = ringPts(Cb, r, axis), a = proj(world(Ap));
      s += ringSvg(rb, proj(world(Cb)).d - 9, `stroke="${C.main}" stroke-width="1.5"`);
      const [lo, hi] = sil(rb);
      s += line(a, lo, `stroke="${C.main}" stroke-width="1.5"`) + line(a, hi, `stroke="${C.main}" stroke-width="1.5"`);
    }
    if (o.sphere) {
      const c0 = Array.isArray(o.sphere.c) ? o.sphere.c : P[o.sphere.c], q = proj(world(c0));
      s += `<circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="${(S * o.sphere.r).toFixed(1)}" fill="${C.main}" fill-opacity=".06" stroke="${C.main}" stroke-width="1.5"/>`;
      s += ringSvg(ringPts(c0, o.sphere.r, 'z'), q.d, `stroke="${C.main}" stroke-width="1"`);
    }
    for (const sg of (o.segs || []).map((x) => (typeof x === 'string' ? { p: x } : x)).filter(shown)) {
      const [a, b] = Array.isArray(sg.p) ? sg.p : sg.p.match(NAME);
      s += line(pr[a], pr[b], `stroke="${col(sg.color || 'ink')}" stroke-width="${sg.w || 1.5}" ${sg.dash ? 'stroke-dasharray="4 3"' : ''}`);
    }
    // علامة الزاوية القائمة: 'AHC' = قائمة عند H بين HA و HC
    for (const rt of (o.rights || []).map((x) => (typeof x === 'string' ? { p: x } : x)).filter(shown)) {
      const [a, m, b] = rt.p.match(NAME), Hm = W3[m];
      const un = (q) => { const d = sub3(W3[q], Hm), L = Math.hypot(...d) || 1; return d.map((t) => t / L); };
      const ua = un(a), ub = un(b), e = rt.size || 0.13 * R0 / 1.2;
      const p1 = proj(Hm.map((t, i) => t + e * ua[i])), p2 = proj(Hm.map((t, i) => t + e * (ua[i] + ub[i]))), p3 = proj(Hm.map((t, i) => t + e * ub[i]));
      s += `<path d="M${p1.x.toFixed(1)} ${p1.y.toFixed(1)}L${p2.x.toFixed(1)} ${p2.y.toFixed(1)}L${p3.x.toFixed(1)} ${p3.y.toFixed(1)}" fill="none" stroke="${col(rt.color || 'ink')}" stroke-width="1.1"/>`;
    }
    for (const v of (o.vecs || []).map((x) => (typeof x === 'string' ? { p: x } : x)).filter(shown)) {
      const [a, b] = Array.isArray(v.p) ? v.p : v.p.match(NAME), c = v.color || 'accent';
      s += line(pr[a], pr[b], `stroke="${col(c)}" stroke-width="2.4" marker-end="url(#sa${ctx.id}${C[c] ? c : 'accent'})"`);
      if (v.label) { const mx = (pr[a].x + pr[b].x) / 2, my = (pr[a].y + pr[b].y) / 2; s += `<text x="${(mx + 4).toFixed(1)}" y="${(my - 5).toFixed(1)}" class="lbl" fill="${col(c)}">${esc(v.label)}</text>`; }
    }
    for (const n of names) {
      if (nolab.has(n)) continue;
      const p = pr[n];
      let dx = p.x - pc.x, dy = p.y - pc.y; const L = Math.hypot(dx, dy) || 1;
      dx /= L; dy /= L;
      if (L < 3) { dx = 0.7; dy = -0.7; }
      const off = label[n] || [dx * 11, dy * 11 + 4];
      const isV = vertexSet.has(n);
      s += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isV ? 2 : 3}" fill="${isV ? C.main : C.accent}"/>`;
      s += `<text x="${(p.x + off[0]).toFixed(1)}" y="${(p.y + off[1]).toFixed(1)}" class="lbl" text-anchor="middle" fill="${isV ? C.ink : C.accent}">${esc(n)}</text>`;
    }
    s += '</svg>';
    ctx.art.innerHTML = s;
  };
  const r2 = (v) => fmt(Math.round(v * 100) / 100);
  const sayStep = () => {
    const live = (o.show || []).map((n) => eq(`${n}(${P[n].map(r2).join(', ')})`)).join('');
    const txt = steps ? steps[step] : o.say;
    ctx.read.replaceChildren();
    if (live) ctx.read.insertAdjacentHTML('beforeend', live);
    if (txt) ctx.read.append(R(txt, 'viz-step'));
  };
  for (const [k, v] of Object.entries(o.params || {})) {
    const [lo, hi, , stp = 0.5] = v, n = Math.round((hi - lo) / stp);
    const sp = slider(0, n, Math.round((par[k] - lo) / stp), (t) => {
      par[k] = Math.round((lo + t * stp) * 1000) / 1000;
      compute();
      W3 = Object.fromEntries(Object.entries(P).map(([q, w]) => [q, world(w)]));
      render(); sayStep();
    }, k);
    ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, k), sp));
  }
  // تدوير بالسحب (أفقياً: حول المحور الشاقولي؛ عمودياً بالفأرة: الإمالة)
  let drag = null;
  ctx.art.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, th, ph, mouse: e.pointerType === 'mouse' }; ctx.art.setPointerCapture?.(e.pointerId); };
  ctx.art.onpointermove = (e) => {
    if (!drag) return;
    th = drag.th + (e.clientX - drag.x) * 0.012;
    if (drag.mouse) ph = Math.max(0.05, Math.min(1.1, drag.ph + (e.clientY - drag.y) * 0.008));
    sl.value = String(Math.round((((th * 180) / Math.PI) % 360 + 540) % 360) - 180);
    render();
  };
  ctx.art.onpointerup = ctx.art.onpointercancel = () => { drag = null; };
  const sl = slider(-180, 180, Math.round((th * 180) / Math.PI), (v) => { th = (v * Math.PI) / 180; render(); }, 'تدوير');
  ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, '↻ دوّر'), sl));
  if (steps) {
    const nb = button('التالي ◂', () => { step = Math.min(steps.length - 1, step + 1); nb.disabled = step === steps.length - 1; render(); sayStep(); });
    ctx.controls.append(nb, button('من جديد', () => { step = 0; nb.disabled = false; render(); sayStep(); }));
  }
  render();
  sayStep();
}

// ---------- هندسة مستوية: نقاط وأشعة ومساقط ودوائر وزوايا قائمة، مع منزلقات ----------
// النقاط: [x,y] (أعداد أو عبارات بالوسطاء)، 'mid(A,B)'، 'proj(C,A,B)' (مسقط C القائم على (AB))،
// 'rot(B,A,deg)' (دوران B حول A)، 'hom(B,A,k)' (تحاكٍ)، 'bary(A:1,B:2)'، أو 'A + k*AB - 2*CD'.
// القراءة الحيّة: [[dot(AB,AC)]] [[len(AB)]] [[ang(BAC)]] [[x(A)]] [[y(A)]] أو عبارة بالوسطاء،
// و [[case:عبارة|نص إذا سالب|نص إذا صفر|نص إذا موجب]].
function geoViz(o, ctx) {
  const VW = 340, VH = 250, PAD = 20;
  const par = {};
  for (const [k, v] of Object.entries(o.params || {})) par[k] = v[2] ?? v[0];
  const N1 = "[A-ZΩ][0-9']*";
  const NAME = /[A-ZΩ][0-9']*/g;
  const P = {};
  const val = (e) => (typeof e === 'number' ? e : compile(String(e))(par));
  const splitTop = (str) => { const out = []; let d = 0, cur = ''; for (const ch of str) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  const evalPt = (e) => {
    if (Array.isArray(e)) return [val(e[0]), val(e[1])];
    const s = String(e).replace(/\s+/g, '');
    let m;
    if ((m = s.match(/^(mid|proj|rot|hom|bary|pol)\((.*)\)$/))) {
      const a = splitTop(m[2]);
      if (m[1] === 'mid') return [(P[a[0]][0] + P[a[1]][0]) / 2, (P[a[0]][1] + P[a[1]][1]) / 2];
      if (m[1] === 'pol') { const r = val(a[0]), t = (val(a[1]) * Math.PI) / 180; return [r * Math.cos(t), r * Math.sin(t)]; }
      if (m[1] === 'proj') {
        const [C0, A0, B0] = a.map((n) => P[n]), u = [B0[0] - A0[0], B0[1] - A0[1]], L2 = u[0] ** 2 + u[1] ** 2 || 1;
        const t = ((C0[0] - A0[0]) * u[0] + (C0[1] - A0[1]) * u[1]) / L2;
        return [A0[0] + t * u[0], A0[1] + t * u[1]];
      }
      if (m[1] === 'rot') {
        const B0 = P[a[0]], A0 = P[a[1]], t = (val(a[2]) * Math.PI) / 180, dx = B0[0] - A0[0], dy = B0[1] - A0[1];
        return [A0[0] + dx * Math.cos(t) - dy * Math.sin(t), A0[1] + dx * Math.sin(t) + dy * Math.cos(t)];
      }
      if (m[1] === 'hom') { const B0 = P[a[0]], A0 = P[a[1]], k = val(a[2]); return [A0[0] + k * (B0[0] - A0[0]), A0[1] + k * (B0[1] - A0[1])]; }
      let w = 0; const r = [0, 0];
      for (const part of a) { const [n, k0] = part.split(':'); const k = val(k0 ?? 1); w += k; r[0] += k * P[n][0]; r[1] += k * P[n][1]; }
      return [r[0] / w, r[1] / w];
    }
    const r = [0, 0];
    for (let t of s.match(/[+-]?[^+-]+/g) || []) {
      let sg = 1;
      if (t[0] === '-') { sg = -1; t = t.slice(1); } else if (t[0] === '+') t = t.slice(1);
      let k = 1;
      const star = t.lastIndexOf('*');
      if (star >= 0) { k = val(t.slice(0, star)); t = t.slice(star + 1); }
      const ns = t.match(NAME) || [];
      if (ns.length === 1) { r[0] += sg * k * P[ns[0]][0]; r[1] += sg * k * P[ns[0]][1]; } else if (ns.length === 2) { r[0] += sg * k * (P[ns[1]][0] - P[ns[0]][0]); r[1] += sg * k * (P[ns[1]][1] - P[ns[0]][1]); } else throw new Error('نقطة غير مفهومة: ' + e);
    }
    return r;
  };
  const compute = () => { for (const [k, v] of Object.entries(o.points || {})) P[k] = evalPt(v); };
  // الإطار: نمسح مجال كل وسيط حتى لا تخرج النقاط المتحركة من الرسم
  let box = [Infinity, -Infinity, Infinity, -Infinity];
  const grow = () => {
    compute();
    for (const q of Object.values(P)) { box[0] = Math.min(box[0], q[0]); box[1] = Math.max(box[1], q[0]); box[2] = Math.min(box[2], q[1]); box[3] = Math.max(box[3], q[1]); }
    for (const c of o.circles || []) { const q = P[c.c], r = c.r != null ? Math.abs(val(c.r)) : Math.hypot(P[c.through][0] - q[0], P[c.through][1] - q[1]); box[0] = Math.min(box[0], q[0] - r); box[1] = Math.max(box[1], q[0] + r); box[2] = Math.min(box[2], q[1] - r); box[3] = Math.max(box[3], q[1] + r); }
  };
  const init = { ...par };
  grow();
  for (const [k, v] of Object.entries(o.params || {})) { for (const t of [v[0], (v[0] + v[1]) / 2, v[1]]) { par[k] = t; grow(); } par[k] = init[k]; }
  compute();
  if (o.axes) { box[0] = Math.min(box[0], 0); box[1] = Math.max(box[1], 0); box[2] = Math.min(box[2], 0); box[3] = Math.max(box[3], 0); }
  if (o.view) box = o.view.slice();
  const wx = Math.max(box[1] - box[0], 1e-6), wy = Math.max(box[3] - box[2], 1e-6);
  box = [box[0] - 0.08 * wx, box[1] + 0.08 * wx, box[2] - 0.08 * wy, box[3] + 0.08 * wy];
  const S = Math.min((VW - 2 * PAD) / (box[1] - box[0]), (VH - 2 * PAD) / (box[3] - box[2]));
  const cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2;
  const X = (x) => VW / 2 + S * (x - cx), Y = (y) => VH / 2 - S * (y - cy);
  const sp = (n) => ({ x: X(P[n][0]), y: Y(P[n][1]) });
  const col = (c) => C[c] || c || C.accent;
  const steps = o.steps || null;
  let step = 0;
  const shown = (el) => (el.step ?? 0) <= step;
  const pick = (x) => (typeof x === 'string' ? { p: x } : x);
  const two = (x) => (Array.isArray(x.p) ? x.p : x.p.match(NAME));
  const r2 = (v) => fmt(Math.round(v * 100) / 100);
  const fill = (tpl) => String(tpl).replace(/\[\[(.+?)\]\]/g, (_, body) => {
    const nn = (v) => `(${Math.abs(v) < 1e-9 ? '0' : v.toFixed(10)})`;
    const sub = (ex) => ex
      .replace(new RegExp(`dot\\((${N1})(${N1}),(${N1})(${N1})\\)`, 'g'), (_m, a, b, c, d) => nn((P[b][0] - P[a][0]) * (P[d][0] - P[c][0]) + (P[b][1] - P[a][1]) * (P[d][1] - P[c][1])))
      .replace(new RegExp(`len\\((${N1})(${N1})\\)`, 'g'), (_m, a, b) => nn(Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1])))
      .replace(new RegExp(`ang\\((${N1})(${N1})(${N1})\\)`, 'g'), (_m, a, b, c) => { const u = [P[a][0] - P[b][0], P[a][1] - P[b][1]], v = [P[c][0] - P[b][0], P[c][1] - P[b][1]]; return nn((Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)))) * 180) / Math.PI); })
      .replace(new RegExp(`([xy])\\((${N1})\\)`, 'g'), (_m, c, a) => nn(P[a][c === 'x' ? 0 : 1]));
    if (body.startsWith('case:')) {
      const [ex, neg, zero, pos] = body.slice(5).split('|');
      const v = Math.round(compile(sub(ex))(par) * 100) / 100;
      return v < 0 ? neg : v > 0 ? pos : zero;
    }
    return r2(compile(sub(body))(par));
  });
  const render = () => {
    const mk = ['main', 'accent', 'ok', 'gold', 'ink', 'muted'].map((c) => `<marker id="ga${ctx.id}${c}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${C[c]}"/></marker>`).join('');
    let s = `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${esc(o.caption || o.title || 'شكل هندسي')}" direction="ltr">${'<defs>' + mk + '</defs>'}`;
    const line = (a, b, st) => `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" ${st}/>`;
    if (o.grid) {
      for (let x = Math.ceil(box[0]); x <= box[1]; x++) s += line({ x: X(x), y: 0 }, { x: X(x), y: VH }, `stroke="${C.grid}" stroke-width="1"`);
      for (let y = Math.ceil(box[2]); y <= box[3]; y++) s += line({ x: 0, y: Y(y) }, { x: VW, y: Y(y) }, `stroke="${C.grid}" stroke-width="1"`);
    }
    if (o.axes) {
      s += line({ x: X(box[0]), y: Y(0) }, { x: X(box[1]), y: Y(0) }, `stroke="${C.axis}" stroke-width="1.2" marker-end="url(#ga${ctx.id}muted)"`);
      s += line({ x: X(0), y: Y(box[2]) }, { x: X(0), y: Y(box[3]) }, `stroke="${C.axis}" stroke-width="1.2" marker-end="url(#ga${ctx.id}muted)"`);
      s += `<text x="${(X(0) - 10).toFixed(1)}" y="${(Y(0) + 13).toFixed(1)}" class="lbl" fill="${C.muted}">O</text>`;
      if (o.axes.labels !== false) s += `<text x="${(X(box[1]) - 6).toFixed(1)}" y="${(Y(0) - 6).toFixed(1)}" class="lbl" fill="${C.muted}">${esc(o.axes.x || 'x')}</text><text x="${(X(0) + 6).toFixed(1)}" y="${(Y(box[3]) + 10).toFixed(1)}" class="lbl" fill="${C.muted}">${esc(o.axes.y || 'y')}</text>`;
    }
    for (const pl of (o.polys || []).filter(shown)) {
      const pts = (Array.isArray(pl.p) ? pl.p : pl.p.match(NAME)).map(sp);
      s += `<path d="M${pts.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}Z" fill="${col(pl.color || 'main')}" opacity="${pl.opacity ?? 0.12}" stroke="${col(pl.color || 'main')}" stroke-width="1"/>`;
    }
    for (const c of (o.circles || []).filter(shown)) {
      const q = P[c.c], r = c.r != null ? Math.abs(val(c.r)) : Math.hypot(P[c.through][0] - q[0], P[c.through][1] - q[1]);
      s += `<circle cx="${X(q[0]).toFixed(1)}" cy="${Y(q[1]).toFixed(1)}" r="${(S * r).toFixed(1)}" fill="${col(c.color || 'main')}" fill-opacity="${c.fill ?? 0.04}" stroke="${col(c.color || 'main')}" stroke-width="1.4" ${c.dash ? 'stroke-dasharray="4 3"' : ''}/>`;
    }
    const D = 4 * Math.hypot(VW, VH);
    for (const l of (o.lines || []).map(pick).filter(shown)) {
      const [a, b] = two(l), A0 = sp(a), B0 = sp(b), L = Math.hypot(B0.x - A0.x, B0.y - A0.y) || 1, ux = (B0.x - A0.x) / L, uy = (B0.y - A0.y) / L;
      s += line({ x: A0.x - D * ux, y: A0.y - D * uy }, { x: A0.x + D * ux, y: A0.y + D * uy }, `stroke="${col(l.color || 'muted')}" stroke-width="${l.w || 1.3}" ${l.dash ? 'stroke-dasharray="5 4"' : ''}`);
      if (l.label) s += `<text x="${(A0.x + ux * (l.at ?? 120) + 4).toFixed(1)}" y="${(A0.y + uy * (l.at ?? 120) - 6).toFixed(1)}" class="lbl" fill="${col(l.color || 'muted')}">${esc(l.label)}</text>`;
    }
    for (const sg of (o.segs || []).map(pick).filter(shown)) {
      const [a, b] = two(sg);
      s += line(sp(a), sp(b), `stroke="${col(sg.color || 'ink')}" stroke-width="${sg.w || 1.5}" ${sg.dash ? 'stroke-dasharray="4 3"' : ''}`);
    }
    for (const rt of (o.rights || []).map(pick).filter(shown)) {
      const [a, m, b] = rt.p.match(NAME), Q = sp(m), e = 9;
      const un = (n) => { const q = sp(n), L = Math.hypot(q.x - Q.x, q.y - Q.y) || 1; return [(q.x - Q.x) / L, (q.y - Q.y) / L]; };
      const ua = un(a), ub = un(b);
      s += `<path d="M${(Q.x + e * ua[0]).toFixed(1)} ${(Q.y + e * ua[1]).toFixed(1)}L${(Q.x + e * (ua[0] + ub[0])).toFixed(1)} ${(Q.y + e * (ua[1] + ub[1])).toFixed(1)}L${(Q.x + e * ub[0]).toFixed(1)} ${(Q.y + e * ub[1]).toFixed(1)}" fill="none" stroke="${col(rt.color || 'ink')}" stroke-width="1.1"/>`;
    }
    for (const ar of (o.arcs || []).map(pick).filter(shown)) {
      const [a, m, b] = ar.p.match(NAME), Q = sp(m), rr = ar.r || 20;
      const t1 = Math.atan2(sp(a).y - Q.y, sp(a).x - Q.x); let t2 = Math.atan2(sp(b).y - Q.y, sp(b).x - Q.x);
      let dt = t2 - t1; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
      t2 = t1 + dt;
      s += `<path d="M${(Q.x + rr * Math.cos(t1)).toFixed(1)} ${(Q.y + rr * Math.sin(t1)).toFixed(1)}A${rr} ${rr} 0 0 ${dt > 0 ? 1 : 0} ${(Q.x + rr * Math.cos(t2)).toFixed(1)} ${(Q.y + rr * Math.sin(t2)).toFixed(1)}" fill="none" stroke="${col(ar.color || 'gold')}" stroke-width="1.6"/>`;
      if (ar.label) { const tm = t1 + dt / 2; s += `<text x="${(Q.x + (rr + 9) * Math.cos(tm)).toFixed(1)}" y="${(Q.y + (rr + 9) * Math.sin(tm) + 4).toFixed(1)}" class="lbl" text-anchor="middle" fill="${col(ar.color || 'gold')}">${esc(ar.label)}</text>`; }
    }
    for (const v of (o.vecs || []).map(pick).filter(shown)) {
      const [a, b] = two(v), c = v.color || 'accent', A0 = sp(a), B0 = sp(b);
      if (Math.hypot(B0.x - A0.x, B0.y - A0.y) < 1) continue;
      s += line(A0, B0, `stroke="${col(c)}" stroke-width="${v.w || 2.4}" marker-end="url(#ga${ctx.id}${C[c] ? c : 'accent'})"`);
      if (v.label) s += `<text x="${((A0.x + B0.x) / 2 + (v.off?.[0] ?? 0)).toFixed(1)}" y="${((A0.y + B0.y) / 2 - 7 + (v.off?.[1] ?? 0)).toFixed(1)}" class="lbl" text-anchor="middle" fill="${col(c)}" font-style="italic">${esc(v.label)}</text>`;
    }
    const names = Object.keys(P).filter((n) => !(o.nolabel || []).includes(n) && !(o.hide || []).includes(n));
    const cen = names.reduce((acc, n) => [acc[0] + sp(n).x / names.length, acc[1] + sp(n).y / names.length], [0, 0]);
    for (const n of names) {
      const q = sp(n);
      let dx = q.x - cen[0], dy = q.y - cen[1]; const L = Math.hypot(dx, dy) || 1;
      dx /= L; dy /= L;
      if (L < 3) { dx = 0.7; dy = -0.7; }
      const off = (o.labels || {})[n] || [dx * 11, dy * 11 + 4];
      s += `<circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="2.6" fill="${(o.accent || []).includes(n) ? C.accent : C.main}"/>`;
      s += `<text x="${(q.x + off[0]).toFixed(1)}" y="${(q.y + off[1]).toFixed(1)}" class="lbl" text-anchor="middle" fill="${C.ink}">${esc((o.display || {})[n] || n)}</text>`;
    }
    s += '</svg>';
    ctx.art.innerHTML = s;
  };
  const say = () => {
    ctx.read.replaceChildren();
    const live = (o.show || []).map((n) => eq(`${n}(${P[n].map(r2).join(', ')})`)).join('');
    if (live) ctx.read.insertAdjacentHTML('beforeend', live);
    for (const t of o.read || []) ctx.read.append(R(fill(t), 'viz-live'));
    const txt = steps ? steps[step] : o.say;
    if (txt) ctx.read.append(R(txt, 'viz-step'));
  };
  for (const [k, v] of Object.entries(o.params || {})) {
    const [lo, hi, , stp = 0.5] = v, n = Math.round((hi - lo) / stp);
    const sl = slider(0, n, Math.round((par[k] - lo) / stp), (t) => { par[k] = Math.round((lo + t * stp) * 1000) / 1000; compute(); render(); say(); }, k);
    ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, (o.paramLabels || {})[k] || k), sl));
  }
  if (steps) {
    const nb = button('التالي ◂', () => { step = Math.min(steps.length - 1, step + 1); nb.disabled = step === steps.length - 1; render(); say(); });
    ctx.controls.append(nb, button('من جديد', () => { step = 0; nb.disabled = false; render(); say(); }));
  }
  render();
  say();
}

// ---------- التعداد: شجرة، خانات، مثلث الكرجي–باسكال ----------
const fact = (n) => { let p = 1; for (let i = 2; i <= n; i++) p *= i; return p; };
const perm = (n, r) => { let p = 1; for (let i = 0; i < r; i++) p *= n - i; return p; };
const binom = (n, r) => (r < 0 || r > n ? 0 : Math.round(perm(n, r) / fact(r)));
const numFmt = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');

// شجرة: levels = [[...], [...], ...]، noRepeat يحذف ما استُعمل على الفرع، mark = تعبير منتظم يلوّن بعض الأوراق
function treeViz(o, ctx) {
  const L = o.levels || [['H', 'T'], ['H', 'T'], ['H', 'T']];
  let depth = Math.min(L.length, o.show ?? L.length);
  const sep = o.sep ?? '';
  const re = o.mark ? new RegExp(o.mark) : null;
  const build = (d) => {
    let paths = [[]];
    for (let k = 0; k < d; k++) {
      const nx = [];
      for (const p of paths) for (const x of L[k]) if (!o.noRepeat || !p.includes(x)) nx.push([...p, x]);
      paths = nx;
    }
    return paths;
  };
  const render = () => {
    const leaves = build(depth), nL = leaves.length;
    const cap = o.max || 36;
    const rowH = nL > 24 ? 9.5 : nL > 12 ? 12 : 16;
    const Hh = Math.max(120, Math.min(cap, nL) * rowH + 24);
    const colW = Math.min(70, (W - 90) / Math.max(1, depth));
    const X = (k) => 14 + k * colW;
    let s = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="شجرة الإمكانات" direction="ltr">`;
    if (nL > cap) {
      s += `<text x="${W / 2}" y="${Hh / 2}" class="lbl" text-anchor="middle" fill="${C.ink}">${nL} فرعاً نهائياً — أكثر من أن نرسمها كلها!</text></svg>`;
    } else {
      // موضع كل عقدة = متوسط مواضع أوراقها
      const yLeaf = (i) => 12 + (i + 0.5) * ((Hh - 24) / nL);
      const nodes = new Map();
      leaves.forEach((p, i) => { for (let k = 0; k <= depth; k++) { const key = p.slice(0, k).join('|'); const e = nodes.get(key) || { k, ys: [], label: p[k - 1] }; e.ys.push(yLeaf(i)); nodes.set(key, e); } });
      const Y = (key) => { const e = nodes.get(key); return e.ys.reduce((a, b) => a + b, 0) / e.ys.length; };
      for (const [key, e] of nodes) {
        if (e.k === 0) continue;
        const parent = key.split('|').slice(0, -1).join('|');
        const pk = e.k === 1 ? '' : parent;
        const y0 = Y(pk), y1 = Y(key);
        s += `<line x1="${X(e.k - 1) + 6}" y1="${y0.toFixed(1)}" x2="${X(e.k) - 7}" y2="${y1.toFixed(1)}" stroke="${C.ok}" stroke-width="1.3"/>`;
        s += `<text x="${X(e.k)}" y="${(y1 + 3.5).toFixed(1)}" class="lbl" text-anchor="middle" fill="${e.k % 2 ? C.main : C.accent}">${esc(e.label)}</text>`;
      }
      s += `<circle cx="${X(0)}" cy="${Y('').toFixed(1)}" r="3" fill="${C.ink}"/>`;
      leaves.forEach((p, i) => {
        const on = re && re.test(p.join(sep));
        s += `<text x="${X(depth) + 18}" y="${(yLeaf(i) + 3.5).toFixed(1)}" class="lbl" fill="${on ? C.accent : C.ink}" font-weight="${on ? 800 : 600}">${esc(p.join(sep))}</text>`;
      });
      s += '</svg>';
    }
    ctx.art.innerHTML = s;
    const counts = Array.from({ length: depth }, (_, k) => L[k].length - (o.noRepeat ? k : 0));
    ctx.read.replaceChildren();
    ctx.read.append(R(`عدد الفروع النهائية: $${counts.join('\\times')}=${numFmt(nL)}$`, 'viz-live'));
    if (re) ctx.read.append(R(`${o.markLabel || 'الأوراق الملوّنة'}: $${leaves.filter((p) => re.test(p.join(sep))).length}$`, 'viz-live'));
    if (o.say) ctx.read.append(R(o.say, 'viz-step'));
  };
  if (L.length > 1) {
    const sl = slider(1, L.length, depth, (v) => { depth = v; render(); }, 'المراحل');
    ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, 'المراحل'), sl));
  }
  render();
}

// خانات: n عنصراً و r خانة؛ mode: rep (مع تكرار) | arr (ترتيب دون تكرار) | comb (توفيق)
function cellsViz(o, ctx) {
  let n = o.n ?? 5, r = o.r ?? 3, mode = o.mode || 'arr';
  const nMax = o.nMax || 10, rMax = o.rMax || 6;
  const modes = o.modes || ['rep', 'arr', 'comb'];
  const NAMES = { rep: 'مع تكرار', arr: 'ترتيب دون تكرار', comb: 'توفيق (الترتيب غير مهم)' };
  const render = () => {
    if (mode !== 'rep' && r > n) r = n;
    const bw = Math.min(46, (W - 20) / r - 8), gap = 8, tot = r * bw + (r - 1) * gap, x0 = (W + tot) / 2 - bw;
    let s = `<svg viewBox="0 0 ${W} 120" role="img" aria-label="خانات" direction="ltr">`;
    for (let k = 0; k < r; k++) {
      const x = x0 - k * (bw + gap), c = mode === 'rep' ? n : n - k;
      s += `<rect x="${x.toFixed(1)}" y="26" width="${bw.toFixed(1)}" height="40" rx="6" fill="#fff" stroke="${C.accent}" stroke-width="2"/>`;
      s += `<text x="${(x + bw / 2).toFixed(1)}" y="52" text-anchor="middle" font-size="17" font-weight="800" fill="${C.main}">${c}</text>`;
      s += `<text x="${(x + bw / 2).toFixed(1)}" y="18" text-anchor="middle" class="lbl" fill="${C.ink}">خانة ${k + 1}</text>`;
      if (k < r - 1) s += `<text x="${(x - gap / 2).toFixed(1)}" y="51" text-anchor="middle" font-size="13" fill="${C.muted}">×</text>`;
    }
    s += `<text x="${W / 2}" y="92" text-anchor="middle" class="lbl" fill="${C.ok}" direction="rtl">${mode === 'rep' ? 'لكل خانة العدد نفسه من الخيارات' : 'كل خانة لها خيار أقل من سابقتها'}</text>`;
    if (mode === 'comb') s += `<text x="${W / 2}" y="110" text-anchor="middle" class="lbl" fill="${C.accent}" direction="rtl">ثم نقسم على «${r} عاملي» لأن ترتيب العناصر داخل المجموعة غير مهم</text>`;
    s += '</svg>';
    ctx.art.innerHTML = s;
    ctx.read.replaceChildren();
    const prod = Array.from({ length: r }, (_, k) => (mode === 'rep' ? n : n - k)).join('\\times');
    const t = mode === 'rep' ? `$${n}^{${r}}=${prod}=${numFmt(n ** r)}$`
      : mode === 'arr' ? `$P_{${n}}^{${r}}=${prod}=${numFmt(perm(n, r))}$`
        : `$\\binom{${n}}{${r}}=\\dfrac{P_{${n}}^{${r}}}{${r}!}=\\dfrac{${numFmt(perm(n, r))}}{${fact(r)}}=${numFmt(binom(n, r))}$`;
    ctx.read.append(R(`**${NAMES[mode]}** — ${t}`, 'viz-live'));
    if (o.say) ctx.read.append(R(o.say, 'viz-step'));
  };
  const snl = slider(1, nMax, n, (v) => { n = v; render(); }, 'n');
  const srl = slider(1, rMax, r, (v) => { r = v; if (mode !== 'rep' && r > n) { r = n; srl.value = r; } render(); }, 'r');
  ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, 'n عدد العناصر'), snl), h('span', { class: 'viz-sl' }, h('small', {}, 'r عدد الخانات'), srl));
  if (modes.length > 1) {
    const bs = modes.map((m) => button(NAMES[m], () => { mode = m; bs.forEach((b, j) => b.classList.toggle('on', modes[j] === mode)); if (mode !== 'rep' && r > n) { r = n; srl.value = r; } render(); }));
    bs.forEach((b, j) => b.classList.toggle('on', modes[j] === mode));
    ctx.controls.append(...bs);
  }
  render();
}

// مثلث الكرجي–باسكال: يبرز binom(n,r) وأبويه
function pascalViz(o, ctx) {
  const N = o.rows ?? 7;
  let n = o.n ?? 5, r = o.r ?? 2;
  const render = () => {
    if (r > n) r = n;
    const cw = Math.min(40, (W - 10) / (N + 1)), ch = 21, Hh = (N + 1) * ch + 16;
    let s = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="مثلث الكرجي باسكال" direction="ltr">`;
    const pos = (i, j) => [W / 2 + (j - i / 2) * cw, 14 + i * ch];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= i; j++) {
      const [x, y] = pos(i, j), v = binom(i, j);
      const cur = i === n && j === r, par = i === n - 1 && (j === r - 1 || j === r) && r > 0 && r < n;
      const fill = cur ? C.accent : par ? C.ok : i === n ? C.soft : '#fff';
      s += `<rect x="${(x - cw / 2 + 1.5).toFixed(1)}" y="${(y - 9).toFixed(1)}" width="${(cw - 3).toFixed(1)}" height="18" rx="5" fill="${fill}" stroke="${cur || par ? fill : C.grid}"/>`;
      s += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="${v > 999 ? 8.5 : 10.5}" font-weight="700" fill="${cur || par ? '#fff' : C.ink}">${v}</text>`;
    }
    if (r > 0 && r < n) for (const j of [r - 1, r]) { const [x1, y1] = pos(n - 1, j), [x2, y2] = pos(n, r); s += `<line x1="${x1.toFixed(1)}" y1="${(y1 + 9).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(y2 - 9).toFixed(1)}" stroke="${C.ok}" stroke-width="1.6"/>`; }
    s += '</svg>';
    ctx.art.innerHTML = s;
    ctx.read.replaceChildren();
    const v = binom(n, r);
    ctx.read.append(R(r > 0 && r < n
      ? `$\\binom{${n - 1}}{${r - 1}}+\\binom{${n - 1}}{${r}}=${binom(n - 1, r - 1)}+${binom(n - 1, r)}=${v}=\\binom{${n}}{${r}}$`
      : `$\\binom{${n}}{${r}}=1$ (على حافة المثلث)`, 'viz-live'));
    const row = Array.from({ length: n + 1 }, (_, k) => binom(n, k));
    ctx.read.append(R(`السطر $${n}$: $${row.join(',\\ ')}$ — أمثال منشور $(a+b)^{${n}}$، ومجموعها $2^{${n}}=${2 ** n}$`, 'viz-live'));
    if (o.say) ctx.read.append(R(o.say, 'viz-step'));
  };
  const sn = slider(0, N, n, (v) => { n = v; if (r > n) { r = n; sr.value = r; } render(); }, 'n');
  const sr = slider(0, N, r, (v) => { r = Math.min(v, n); sr.value = r; render(); }, 'r');
  ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, 'n السطر'), sn), h('span', { class: 'viz-sl' }, h('small', {}, 'r العمود'), sr));
  render();
}

// ---------- الاحتمالات: شجرة موزونة، مربع الاحتمال، قانون احتمال ----------
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const Q = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g, v: n / d }; };
const exact = (...a) => a.every((q) => q.n != null);
const qmul = (a, b) => (exact(a, b) && Math.abs(a.d * b.d) < 1e12 ? Q(a.n * b.n, a.d * b.d) : { v: a.v * b.v });
const qadd = (a, b) => (exact(a, b) && Math.abs(a.d * b.d) < 1e12 ? Q(a.n * b.d + b.n * a.d, a.d * b.d) : { v: a.v + b.v });
const qneg = (a) => (a.n != null ? Q(-a.n, a.d) : { v: -a.v });
const qsub = (a, b) => qadd(a, qneg(b));
const qdiv = (a, b) => (exact(a, b) && b.n ? Q(a.n * b.d, a.d * b.n) : { v: a.v / b.v });
const Q0 = Q(0), Q1 = Q(1);
function qparse(s, par) {
  if (typeof s === 'number') s = String(s);
  s = String(s).trim();
  let m = s.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (m) return Q(+m[1], +m[2]);
  if (/^-?\d+(\.\d+)?$/.test(s)) { const k = (s.split('.')[1] || '').length; return Q(Math.round(+s * 10 ** k), 10 ** k); }
  return { v: compile(s)(par || {}) };
}
const decOk = (q) => { if (q.n == null) return false; let d = q.d; while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5; return d === 1 && q.d <= 1e6; };
const dstr = (v, k = 4) => String(+v.toFixed(k)).replace('-', '−');
// نص عادي (داخل SVG) وصيغة KaTeX
const qtxt = (q, dec) => (q.n == null ? dstr(q.v) : q.d === 1 ? String(q.n) : dec && decOk(q) ? dstr(q.v, 6) : `${q.n}/${q.d}`);
const qtex = (q, dec) => {
  if (q.n == null) return dstr(q.v).replace('−', '-');
  if (q.d === 1) return String(q.n);
  if (dec && decOk(q)) return dstr(q.v, 6).replace('−', '-');
  return `${q.n < 0 ? '-' : ''}\\frac{${Math.abs(q.n)}}{${q.d}}`;
};
const qtexA = (q, dec) => { const t = qtex(q, dec); return q.n != null && !decOk(q) && q.d !== 1 ? `${t}\\approx${dstr(q.v, 3)}` : t; };

function paramSliders(o, par, onchange, ctx) {
  for (const [k, v] of Object.entries(o.params || {})) {
    const [lo, hi, , stp = 0.05] = v, n = Math.round((hi - lo) / stp);
    const lab = h('small', {}, '');
    const show = () => { lab.textContent = `${(o.paramLabels || {})[k] || k} = ${dstr(par[k], 3)}`; };
    const sl = slider(0, n, Math.round((par[k] - lo) / stp), (t) => { par[k] = Math.round((lo + t * stp) * 1e6) / 1e6; show(); onchange(); }, k);
    show();
    ctx.controls.append(h('span', { class: 'viz-sl' }, lab, sl));
  }
}
const initPar = (o) => Object.fromEntries(Object.entries(o.params || {}).map(([k, v]) => [k, v[2]]));

// شجرة احتمالات: tree = [{l, p, c:[...]}]؛ الاحتمال المحذوف من آخر فرع = المتمّم. mark/focus تعبيران منتظمان على مسار الورقة (الأسماء مفصولة بمسافة)
function ptreeViz(o, ctx) {
  const par = initPar(o);
  const strs = JSON.stringify(o.tree || []);
  const dec = o.dec ?? !/"p":"[^"]*\//.test(strs);
  const re = o.mark ? new RegExp(o.mark) : null, rf = o.focus ? new RegExp(o.focus) : null;
  const norm = (nodes) => {
    const out = nodes.map((nd) => ({ l: nd.l, q: nd.p != null ? qparse(nd.p, par) : null, c: nd.c ? norm(nd.c) : null }));
    const miss = out.filter((x) => !x.q);
    if (miss.length === 1) miss[0].q = qsub(Q1, out.filter((x) => x.q).reduce((a, x) => qadd(a, x.q), Q0));
    return out;
  };
  const render = () => {
    const T = norm(o.tree || []);
    const leaves = [];
    const walk = (nodes, path, qs, prod) => { for (const nd of nodes) { const p2 = [...path, nd.l], q2 = [...qs, nd.q], pr = qmul(prod, nd.q); if (nd.c) walk(nd.c, p2, q2, pr); else leaves.push({ path: p2, qs: q2, prod: pr }); } };
    walk(T, [], [], Q1);
    const nL = leaves.length, depth = Math.max(...leaves.map((x) => x.path.length));
    const rowH = nL <= 4 ? 34 : nL <= 8 ? 24 : nL <= 12 ? 22 : 14;
    const Hh = Math.max(110, nL * rowH + 20);
    const colW = Math.min(112, (W - 96) / depth), X = (k) => 16 + k * colW;
    const yLeaf = (i) => 10 + (i + 0.5) * rowH;
    const isM = (lf) => re && re.test(lf.path.join(' '));
    const isF = (lf) => rf && isM(lf) && rf.test(lf.path.join(' '));
    const nodes = new Map();
    leaves.forEach((lf, i) => {
      for (let k = 0; k <= lf.path.length; k++) {
        const key = lf.path.slice(0, k).join('|');
        const e = nodes.get(key) || { k, ys: [], label: lf.path[k - 1], q: lf.qs[k - 1], m: false, f: false };
        e.ys.push(yLeaf(i)); if (isM(lf)) e.m = true; if (isF(lf)) e.f = true;
        nodes.set(key, e);
      }
    });
    const Y = (key) => { const e = nodes.get(key); return e.ys.reduce((a, b) => a + b, 0) / e.ys.length; };
    let s = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="شجرة احتمالات" direction="ltr">`;
    for (const [key, e] of nodes) {
      if (e.k === 0) continue;
      const pk = key.split('|').slice(0, -1).join('|');
      const x0 = X(e.k - 1) + (e.k === 1 ? 4 : 9), x1 = X(e.k) - 9, y0 = Y(pk), y1 = Y(key);
      const colr = e.f ? C.gold : e.m ? C.accent : C.ok;
      s += `<line x1="${x0}" y1="${y0.toFixed(1)}" x2="${x1}" y2="${y1.toFixed(1)}" stroke="${colr}" stroke-width="${e.m ? 2.4 : 1.3}"/>`;
      const flat = Math.abs(y1 - y0) < 1, tt = flat ? 0.72 : 0.5, mx = x0 + (x1 - x0) * tt, my = y0 + (y1 - y0) * tt, ly = y1 > y0 + 1 ? my + 12 : my - 4;
      s += `<text x="${mx.toFixed(1)}" y="${ly.toFixed(1)}" class="lbl" text-anchor="middle" font-size="9.5" fill="${C.ink}">${esc(qtxt(e.q, dec))}</text>`;
      s += `<text x="${X(e.k)}" y="${(y1 + 3.5).toFixed(1)}" class="lbl" text-anchor="middle" font-weight="800" fill="${e.m ? C.accent : C.main}">${esc(e.label)}</text>`;
    }
    s += `<circle cx="${X(0) + 1}" cy="${Y('').toFixed(1)}" r="3" fill="${C.ink}"/>`;
    if (o.root) s += `<text x="${X(0) + 1}" y="${(Y('') - 7).toFixed(1)}" class="lbl" text-anchor="middle" fill="${C.ink}">${esc(o.root)}</text>`;
    leaves.forEach((lf, i) => {
      const on = isM(lf), fo = isF(lf);
      s += `<text x="${X(lf.path.length) + 16}" y="${(yLeaf(i) + 3.5).toFixed(1)}" class="lbl" fill="${fo ? C.gold : on ? C.accent : C.muted}" font-weight="${on ? 800 : 600}">${esc(qtxt(lf.prod, dec))}</text>`;
    });
    s += '</svg>';
    ctx.art.innerHTML = s;
    ctx.read.replaceChildren();
    if (re) {
      const ms = leaves.filter(isM);
      const sum = ms.reduce((a, lf) => qadd(a, lf.prod), Q0);
      const terms = ms.map((lf) => lf.qs.map((q) => qtex(q, dec)).join('\\times'));
      const vals = ms.map((lf) => qtex(lf.prod, dec));
      const lab = o.markLabel || '\\mathbb{P}';
      ctx.read.append(R(`$${lab}=${ms.length <= 3 ? terms.join('+') + '=' : ''}${ms.length > 1 ? vals.join('+') + '=' : ''}${qtexA(sum, dec)}$`, 'viz-live'));
      if (rf) {
        const fs = leaves.filter(isF).reduce((a, lf) => qadd(a, lf.prod), Q0);
        ctx.read.append(R(`$${o.focusLabel || ''}=\\dfrac{${qtex(fs, dec)}}{${qtex(sum, dec)}}=${qtexA(qdiv(fs, sum), dec)}$`, 'viz-live'));
      }
    } else {
      const tot = leaves.reduce((a, lf) => qadd(a, lf.prod), Q0);
      ctx.read.append(R(`احتمال كل ورقة = **جداء** الاحتمالات على طريقها، ومجموع الأوراق $=${qtex(tot, dec)}$`, 'viz-live'));
    }
    if (o.say) ctx.read.append(R(o.say, 'viz-step'));
  };
  paramSliders(o, par, render, ctx);
  render();
}

// مربع الاحتمال: المساحة = الاحتمال. a=P(A)، b=P(B|A)، c=P(B|A')
function psquareViz(o, ctx) {
  const nm = o.names || ['A', 'B'];
  const par = { a: o.a ?? 0.5, b: o.b ?? 0.4, c: o.c ?? 0.7 };
  const st = o.step || 0.05;
  const render = () => {
    const { a, b, c } = par, S = 150, x0 = 30, y0 = 26, pB = a * b + (1 - a) * c;
    const wA = a * S, sy = (t) => y0 + S - t * S;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="مربع الاحتمال" direction="ltr">`;
    s += `<rect x="${x0}" y="${y0}" width="${S}" height="${S}" fill="${C.soft}" stroke="${C.ink}" stroke-width="1.2"/>`;
    s += `<rect x="${x0}" y="${sy(b).toFixed(1)}" width="${wA.toFixed(1)}" height="${(b * S).toFixed(1)}" fill="${C.accent}" opacity="0.78"/>`;
    s += `<rect x="${(x0 + wA).toFixed(1)}" y="${sy(c).toFixed(1)}" width="${(S - wA).toFixed(1)}" height="${(c * S).toFixed(1)}" fill="${C.main}" opacity="0.7"/>`;
    s += `<line x1="${(x0 + wA).toFixed(1)}" y1="${y0}" x2="${(x0 + wA).toFixed(1)}" y2="${y0 + S}" stroke="${C.ink}" stroke-width="1.6"/>`;
    s += `<line x1="${x0 - 6}" y1="${sy(pB).toFixed(1)}" x2="${x0 + S + 6}" y2="${sy(pB).toFixed(1)}" stroke="${C.gold}" stroke-width="2" stroke-dasharray="5 3"/>`;
    s += `<text x="${x0 + S + 9}" y="${(sy(pB) + 4).toFixed(1)}" class="lbl" fill="${C.gold}" font-weight="800">P(${nm[1]})</text>`;
    if (a > 0.08) s += `<text x="${(x0 + wA / 2).toFixed(1)}" y="${y0 - 8}" class="lbl" text-anchor="middle" font-weight="800" fill="${C.ink}">${esc(nm[0])}</text>`;
    if (a < 0.92) s += `<text x="${(x0 + wA + (S - wA) / 2).toFixed(1)}" y="${y0 - 8}" class="lbl" text-anchor="middle" font-weight="800" fill="${C.ink}">${esc(nm[0])}'</text>`;
    s += `<text x="${(x0 + wA / 2).toFixed(1)}" y="${y0 + S + 14}" class="tk" text-anchor="middle">${dstr(a, 2)}</text>`;
    s += `<text x="${(x0 + wA + (S - wA) / 2).toFixed(1)}" y="${y0 + S + 14}" class="tk" text-anchor="middle">${dstr(1 - a, 2)}</text>`;
    if (a > 0.12 && b > 0.12) s += `<text x="${(x0 + wA / 2).toFixed(1)}" y="${(sy(b / 2) + 4).toFixed(1)}" class="lbl" text-anchor="middle" fill="#fff" font-weight="800">${dstr(a * b, 3)}</text>`;
    if (a < 0.88 && c > 0.12) s += `<text x="${(x0 + wA + (S - wA) / 2).toFixed(1)}" y="${(sy(c / 2) + 4).toFixed(1)}" class="lbl" text-anchor="middle" fill="#fff" font-weight="800">${dstr((1 - a) * c, 3)}</text>`;
    const lx = x0 + S + 50;
    s += `<rect x="${lx}" y="${y0 + 40}" width="12" height="12" fill="${C.accent}" opacity="0.78"/><text x="${lx + 17}" y="${y0 + 50}" class="lbl" fill="${C.ink}">${esc(nm[0])}∩${esc(nm[1])}</text>`;
    s += `<rect x="${lx}" y="${y0 + 60}" width="12" height="12" fill="${C.main}" opacity="0.7"/><text x="${lx + 17}" y="${y0 + 70}" class="lbl" fill="${C.ink}">${esc(nm[0])}'∩${esc(nm[1])}</text>`;
    s += `<rect x="${lx}" y="${y0 + 80}" width="12" height="12" fill="${C.soft}" stroke="${C.ink}" stroke-width="0.6"/><text x="${lx + 17}" y="${y0 + 90}" class="lbl" fill="${C.ink}">${esc(nm[1])}'</text>`;
    s += '</svg>';
    ctx.art.innerHTML = s;
    ctx.read.replaceChildren();
    const A = nm[0], B = nm[1];
    ctx.read.append(R(`$\\mathbb{P}(${B})=\\mathbb{P}(${A})\\,\\mathbb{P}(${B}|${A})+\\mathbb{P}(${A}')\\,\\mathbb{P}(${B}|${A}')=${dstr(a, 2)}\\times${dstr(b, 2)}+${dstr(1 - a, 2)}\\times${dstr(c, 2)}=${dstr(pB, 4)}$`.replace(/−/g, '-'), 'viz-live'));
    if (pB > 0) ctx.read.append(R(`$\\mathbb{P}(${A}|${B})=\\dfrac{\\mathbb{P}(${A}\\cap ${B})}{\\mathbb{P}(${B})}=\\dfrac{${dstr(a * b, 4)}}{${dstr(pB, 4)}}\\approx${dstr((a * b) / pB, 3)}$`, 'viz-live'));
    ctx.read.append(R(Math.abs(b - c) < 1e-9
      ? `**مستقلّان:** العمودان بالارتفاع نفسه، أي $\\mathbb{P}(${B}|${A})=\\mathbb{P}(${B}|${A}')=\\mathbb{P}(${B})$ — معرفة $${A}$ لا تغيّر شيئاً.`
      : `**غير مستقلّين:** ارتفاع الجزء الملوّن يتغيّر بين $${A}$ و $${A}'$، فمعرفة $${A}$ تغيّر احتمال $${B}$. ساوِ الارتفاعين لتحصل على الاستقلال.`, 'viz-step'));
    if (o.say) ctx.read.append(R(o.say, 'viz-step'));
  };
  const n = Math.round(1 / st);
  for (const [k, lab] of [['a', `P(${nm[0]})`], ['b', `P(${nm[1]}|${nm[0]})`], ['c', `P(${nm[1]}|${nm[0]}')`]]) {
    const sl = slider(0, n, Math.round(par[k] / st), (t) => { par[k] = Math.round(t * st * 1e6) / 1e6; render(); }, k);
    ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, lab), sl));
  }
  render();
}

// قانون احتمال متحوّل عشوائي: x و p، أو binom:{n,p} مع منزلقات. mark مثل '>=2' يلوّن الأعمدة ويحسب احتمالها
function distViz(o, ctx) {
  const B = o.binom;
  let n = B?.n ?? 5, pi = 0;
  const pList = B?.pList || null;
  let pv = B ? (pList ? qparse(pList[0]) : qparse(B.p ?? '0.5')) : null;
  if (pList && B.p != null) { pi = Math.max(0, pList.indexOf(String(B.p))); pv = qparse(pList[pi]); }
  const nmX = o.name || 'X';
  const mk = o.mark ? o.mark.match(/^(<=|>=|==|<|>)\s*(-?\d+)$/) : null;
  const test = (x) => !mk || ({ '<=': x <= +mk[2], '>=': x >= +mk[2], '==': x === +mk[2], '<': x < +mk[2], '>': x > +mk[2] })[mk[1]];
  const law = () => {
    if (!B) return { xs: o.x, ps: o.p.map((t) => qparse(t)) };
    const xs = Array.from({ length: n + 1 }, (_, k) => k);
    const q1 = qsub(Q1, pv);
    const pw = (q, e) => { let r = Q1; for (let i = 0; i < e; i++) r = qmul(r, q); return r; };
    return { xs, ps: xs.map((k) => qmul(Q(binom(n, k)), qmul(pw(pv, k), pw(q1, n - k)))) };
  };
  const render = () => {
    const { xs, ps } = law();
    const dec = o.dec ?? (B ? (pv.n == null || String(pList ? pList[pi] : B.p ?? '').includes('.')) : !o.p.some((t) => String(t).includes('/')));
    const E = xs.reduce((a, x, i) => qadd(a, qmul(Q(x), ps[i])), Q0);
    const E2 = xs.reduce((a, x, i) => qadd(a, qmul(Q(x * x), ps[i])), Q0);
    const V = qsub(E2, qmul(E, E));
    const sd = Math.sqrt(Math.max(0, V.v));
    const xmin = Math.min(...xs), xmax = Math.max(...xs), pmax = Math.max(...ps.map((q) => q.v));
    const F = frame(xmin - 0.8, xmax + 0.8, 0, pmax * 1.25 || 1);
    let s = axes(F, { xTicks: false, yAxis: false });
    const bw = Math.min(30, (F.iw / xs.length) * 0.6);
    const many = xs.length > 9;
    xs.forEach((x, i) => {
      const X = F.sx(x), Y0 = F.sy(0), Y = F.sy(ps[i].v), on = mk && test(x);
      s += `<rect x="${(X - bw / 2).toFixed(1)}" y="${Y.toFixed(1)}" width="${bw.toFixed(1)}" height="${(Y0 - Y).toFixed(1)}" rx="3" fill="${on ? C.accent : C.main}" opacity="${mk && !on ? 0.45 : 0.88}"/>`;
      s += `<text x="${X.toFixed(1)}" y="${H - 8}" class="tk" text-anchor="middle">${dstr(x)}</text>`;
      if (!many || ps[i].v > pmax * 0.12) s += `<text x="${X.toFixed(1)}" y="${(Y - 4).toFixed(1)}" class="lbl" text-anchor="middle" font-size="${many ? 7.5 : 9.5}" fill="${C.ink}">${esc(many ? dstr(ps[i].v, 3) : qtxt(ps[i], dec))}</text>`;
    });
    const XE = F.sx(E.v);
    s += `<line x1="${XE.toFixed(1)}" y1="${M.t}" x2="${XE.toFixed(1)}" y2="${F.sy(0)}" stroke="${C.gold}" stroke-width="2" stroke-dasharray="5 3"/>`;
    s += `<text x="${(XE + 4).toFixed(1)}" y="${M.t + 7}" class="lbl" text-anchor="start" fill="${C.gold}" font-weight="800">E</text>`;
    if (o.sigma !== false && sd > 0) {
      const a = F.sx(E.v - sd), b = F.sx(E.v + sd), yy = F.sy(0) + 6;
      s += `<line x1="${a.toFixed(1)}" y1="${yy}" x2="${b.toFixed(1)}" y2="${yy}" stroke="${C.ok}" stroke-width="2.4"/><text x="${b.toFixed(1)}" y="${yy - 3}" class="tk" fill="${C.ok}">σ</text>`;
    }
    ctx.draw(s);
    ctx.read.replaceChildren();
    if (B) ctx.read.append(R(`$${nmX}\\sim\\mathcal{B}(${n},${qtex(pv, dec)})$: $\\mathbb{P}(${nmX}=k)=\\binom{${n}}{k}p^k(1-p)^{${n}-k}$`, 'viz-live'));
    ctx.read.append(R(`$\\mathbb{E}(${nmX})=${B ? `np=` : ''}${qtexA(E, dec)}$، $\\mathbb{V}(${nmX})=${B ? `np(1-p)=` : ''}${qtexA(V, dec)}$، $\\sigma\\approx${dstr(sd, 3)}$`, 'viz-live'));
    if (mk) {
      const sm = xs.reduce((a, x, i) => (test(x) ? qadd(a, ps[i]) : a), Q0);
      const op = { '<=': '\\le', '>=': '\\ge', '==': '=', '<': '<', '>': '>' }[mk[1]];
      ctx.read.append(R(`$\\mathbb{P}(${nmX}${op}${mk[2]})=${qtexA(sm, dec)}$ (الأعمدة الحمراء)`, 'viz-live'));
    }
    if (o.say) ctx.read.append(R(o.say, 'viz-step'));
  };
  if (B && B.sliders !== false) {
    const sn = slider(1, B.nMax || 12, n, (v) => { n = v; render(); }, 'n');
    ctx.controls.append(h('span', { class: 'viz-sl' }, h('small', {}, 'n عدد المرات'), sn));
    if (pList) {
      const lab = h('small', {}, `p = ${pList[pi]}`);
      const sp = slider(0, pList.length - 1, pi, (v) => { pi = v; pv = qparse(pList[v]); lab.textContent = `p = ${pList[v]}`; render(); }, 'p');
      ctx.controls.append(h('span', { class: 'viz-sl' }, lab, sp));
    }
  }
  render();
}

// جدول قانون الزوج (X,Y) مع القانونين الهامشيين واختبار الاستقلال خانةً خانة
function jointViz(o, ctx) {
  const xs = o.xs, ys = o.ys, nx = o.nx || 'X', ny = o.ny || 'Y';
  const P = o.p.map((row) => row.map((t) => qparse(t)));
  const dec = o.dec ?? !JSON.stringify(o.p).includes('/');
  const px = P.map((row) => row.reduce((a, q) => qadd(a, q), Q0));
  const py = ys.map((_, j) => P.reduce((a, row) => qadd(a, row[j]), Q0));
  let test = !!o.test;
  const same = (a, b) => (exact(a, b) ? a.n === b.n && a.d === b.d : Math.abs(a.v - b.v) < 1e-9);
  const render = () => {
    const nc = ys.length + 2, nr = xs.length + 2, cw = Math.min(54, (W - 4) / nc), ch = test ? 34 : 26;
    const Wd = nc * cw, x0 = (W - Wd) / 2, Hh = nr * ch + 6;
    let s = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="قانون الزوج" direction="ltr">`;
    const cell = (i, j, txt, fill, col = C.ink, bold = false, sub = '') => {
      const X = x0 + j * cw, Y = 3 + i * ch;
      s += `<rect x="${X.toFixed(1)}" y="${Y}" width="${cw.toFixed(1)}" height="${ch}" fill="${fill}" stroke="${C.grid}"/>`;
      s += `<text x="${(X + cw / 2).toFixed(1)}" y="${Y + (sub ? ch / 2 - 1 : ch / 2 + 4)}" text-anchor="middle" font-size="10.5" font-weight="${bold ? 800 : 600}" fill="${col}">${esc(txt)}</text>`;
      if (sub) s += `<text x="${(X + cw / 2).toFixed(1)}" y="${Y + ch - 5}" text-anchor="middle" font-size="8.5" fill="${C.muted}">${esc(sub)}</text>`;
    };
    cell(0, 0, `${nx} \\ ${ny}`, C.soft, C.ink, true);
    ys.forEach((y, j) => cell(0, j + 1, String(y), C.soft, C.main, true));
    cell(0, nc - 1, `P(${nx}=x)`, C.soft, C.accent, true);
    let bad = null;
    xs.forEach((x, i) => {
      cell(i + 1, 0, String(x), C.soft, C.main, true);
      ys.forEach((y, j) => {
        const pr = qmul(px[i], py[j]), ok = same(P[i][j], pr);
        if (!ok && !bad) bad = { x, y, p: P[i][j], pr, i, j };
        cell(i + 1, j + 1, qtxt(P[i][j], dec), test ? (ok ? '#e3f3ea' : '#fbe3e0') : '#fff', test ? (ok ? C.ok : C.bad) : C.ink, test, test ? `${qtxt(px[i], dec)}×${qtxt(py[j], dec)}` : '');
      });
      cell(i + 1, nc - 1, qtxt(px[i], dec), '#fff8e1', C.accent, true);
    });
    cell(nr - 1, 0, `P(${ny}=y)`, C.soft, C.accent, true);
    ys.forEach((_, j) => cell(nr - 1, j + 1, qtxt(py[j], dec), '#fff8e1', C.accent, true));
    cell(nr - 1, nc - 1, '1', '#fff8e1', C.ink, true);
    s += '</svg>';
    ctx.art.innerHTML = s;
    ctx.read.replaceChildren();
    ctx.read.append(R(`القانون الهامشي لـ $${nx}$: **مجموع كل سطر**؛ ولـ $${ny}$: **مجموع كل عمود**.`, 'viz-live'));
    if (test) ctx.read.append(R(bad
      ? `**غير مستقلّين:** $p_{${bad.x},${bad.y}}=${qtex(bad.p, dec)}\\ne ${qtex(px[bad.i], dec)}\\times${qtex(py[bad.j], dec)}=${qtex(bad.pr, dec)}$ — تكفي خانة واحدة حمراء.`
      : `**مستقلّان:** كل خانة تساوي جداء هامشَيها $p_{i,j}=p_i\\times p'_j$.`, 'viz-step'));
    if (o.say) ctx.read.append(R(o.say, 'viz-step'));
  };
  const b = button('اختبر الاستقلال', () => { test = !test; b.classList.toggle('on', test); render(); });
  b.classList.toggle('on', test);
  ctx.controls.append(b);
  render();
}

const TYPES = { ptree: ptreeViz, psquare: psquareViz, dist: distViz, joint: jointViz, tree: treeViz, cells: cellsViz, pascal: pascalViz, geo: geoViz, space: spaceViz, area: areaViz, antideriv: antiderivViz, lnprod: lnprodViz, sequence: sequenceViz, function: functionViz, chain: chainViz, bars: barsViz, gauss: gaussViz, cobweb: cobwebViz, domino: dominoViz, primes: primesViz, epsilon: epsilonViz, approach: approachViz, ivt: ivtViz, secant: secantViz, slope: slopeViz, seqeps: seqepsViz };
export const VISUAL_TYPES = Object.keys(TYPES);

export function Visual(cfg) {
  const fn = TYPES[cfg?.type];
  if (!fn) return null;
  return shell(cfg, fn);
}
export function Visuals(v) {
  if (!v) return [];
  return (Array.isArray(v) ? v : [v]).map(Visual).filter(Boolean);
}
