// أدوات مشتركة: التخزين، الاتصال بالخادم، عرض الرياضيات، وبناء العناصر.

export const store = {
  get(k, d) { try { const v = localStorage.getItem('ustaz.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ustaz.' + k, JSON.stringify(v)); } catch { /* التخزين ممتلئ أو ممنوع */ } },
};

export const deviceId = (() => {
  let id = store.get('device', null);
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    store.set('device', id);
  }
  return id;
})();

// النسخة التجريبية (صفحة ثابتة بدون PHP) تضع window.USTAZ_STATIC = true
export const STATIC = !!window.USTAZ_STATIC;

// ---------- المحتوى ----------
const memo = new Map();
export async function content(f) {
  if (memo.has(f)) return memo.get(f);
  const url = STATIC ? `content/${f}` : `api/content.php?f=${encodeURIComponent(f)}&deviceId=${encodeURIComponent(deviceId)}`;
  const p = fetch(url)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .catch((e) => { memo.delete(f); throw e; });
  memo.set(f, p);
  return p;
}
export const clearContentCache = () => memo.clear();

export async function api(path, body) {
  if (STATIC) return (await import('./static-api.js')).staticApi(path, body);
  const res = await fetch('api/' + path, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : undefined);
  const data = await res.json().catch(() => ({ error: 'رد غير متوقع من الخادم.' }));
  return { ok: res.ok && !data.error, status: res.status, data };
}

// ---------- الرياضيات والنص ----------
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function sanitize(html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  t.content.querySelectorAll('script,iframe,object,embed,style,link,form').forEach((n) => n.remove());
  t.content.querySelectorAll('*').forEach((n) => {
    [...n.attributes].forEach((a) => {
      if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name);
    });
  });
  return t.innerHTML;
}
export function rich(text, inline = false) {
  const maths = [];
  const keep = (tex, display) => { maths.push({ tex, display }); return `@@M${maths.length - 1}@@`; };
  const src = String(text ?? '')
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => keep(t, true))
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => keep(t, true))
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => keep(t, false))
    .replace(/(^|[^\\$])\$([^\n$]+?)\$/g, (_, pre, t) => pre + keep(t, false));
  let html = window.marked
    ? (inline ? marked.parseInline(src) : marked.parse(src, { breaks: true }))
    : escapeHtml(src).replace(/\n/g, '<br>');
  html = html.replace(/@@M(\d+)@@/g, (_, i) => {
    const m = maths[+i];
    try { return window.katex.renderToString(m.tex, { displayMode: m.display, throwOnError: false, strict: 'ignore' }); }
    catch { return escapeHtml(m.tex); }
  });
  return sanitize(html);
}

// ---------- بناء العناصر ----------
// h('div', {class: 'x', onclick: fn}, child, 'text', ...)
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
export const R = (text, cls = '', tag = 'div') => h(tag, { class: 'rich ' + cls, html: rich(text) });
export const Ri = (text, cls = '') => h('span', { class: 'rich ' + cls, html: rich(text, true) });

export function toast(msg, kind = '') {
  const t = h('div', { class: 'toast ' + kind }, msg);
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}

// ---------- التواريخ ----------
export const dayKey = (d = new Date()) => {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const daysBetween = (a, b) => Math.round((new Date(dayKey(b)) - new Date(dayKey(a))) / 86400000);

// «3 أسئلة»، «سؤالين»، «11 سؤال» (عامية مفهومة وبسيطة)
export const qWord = (n) => (n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالين' : n <= 10 ? `${n} أسئلة` : `${n} سؤال`);
