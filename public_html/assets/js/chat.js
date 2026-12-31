// «علّقت؟» (محادثة مربوطة بتمرين) و«اسأل الأستاذ» (سؤال حر مع صورة).
import { h, R, Ri, api, deviceId, store } from './core.js';

const emitStatus = (s) => s && window.dispatchEvent(new CustomEvent('ustaz:status', { detail: s }));

function bubble(role, text, extra = '') {
  return h('div', { class: `msg ${role} ${extra}` }, h('div', { class: 'bubble' }, role === 'assistant' ? R(text) : text));
}
function typing() {
  return h('div', { class: 'msg assistant' }, h('div', { class: 'bubble' },
    h('span', { class: 'typing' }, h('i'), h('i'), h('i')), h('span', { class: 'muted small' }, ' الأستاذ عم يكتب…')));
}

// محادثة صغيرة قابلة لإعادة الاستعمال
function Conversation({ mode, lessonId, context, getImage, clearImage, placeholder, starters = [], persistKey }) {
  let messages = persistKey ? store.get(persistKey, []) : [];
  let busy = false;
  const list = h('div', { class: 'conv' });
  const input = h('textarea', { rows: 1, placeholder });
  const send = h('button', { class: 'send', 'aria-label': 'إرسال', type: 'submit' }, '➤');
  const form = h('form', { class: 'composer-inline' }, input, send);
  const startersBox = h('div', { class: 'starters-row' });

  const save = () => persistKey && store.set(persistKey, messages.slice(-30));
  messages.forEach((m) => list.append(bubble(m.role, m.text)));

  async function ask(text) {
    if (busy) return;
    const image = getImage?.();
    text = (text ?? input.value).trim();
    if (!text && !image) return;
    if (!text) text = 'حل التمرين الموجود في الصورة.';
    startersBox.remove();
    const um = bubble('user', text);
    if (image) um.querySelector('.bubble').prepend(h('img', { class: 'sent', src: image.url, alt: 'صورة' }));
    list.append(um);
    messages.push({ role: 'user', text });
    input.value = ''; input.style.height = 'auto';
    clearImage?.();
    busy = true; send.disabled = true;
    const t = typing(); list.append(t); t.scrollIntoView({ block: 'end' });
    const { ok, data } = await api('chat.php', {
      deviceId, mode, lessonId, context,
      messages: messages.map(({ role, text: tx }) => ({ role, text: tx })),
      image: image ? { mime: image.mime, data: image.data } : null,
    }).catch(() => ({ ok: false, data: { error: 'ما في اتصال بالإنترنت.' } }));
    t.remove();
    emitStatus(data.status);
    if (!ok) {
      list.append(bubble('assistant', data.error || 'صار خطأ.', 'error'));
      if (data.limit) window.dispatchEvent(new Event('ustaz:subscribe'));
    } else {
      messages.push({ role: 'assistant', text: data.reply });
      save();
      list.append(bubble('assistant', data.reply));
    }
    list.lastChild.scrollIntoView({ block: 'start', behavior: 'smooth' });
    busy = false; send.disabled = false;
  }
  starters.forEach((s) => startersBox.append(h('button', { class: 'chip', type: 'button', onclick: () => ask(s) }, s)));
  form.addEventListener('submit', (e) => { e.preventDefault(); ask(); });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });
  return { list, form, startersBox, ask, reset: () => { messages = []; save(); list.innerHTML = ''; } };
}

// ---------- «علّقت؟» كورقة سفلية ----------
export function openStuck(ctx, q) {
  document.querySelector('.sheet')?.remove();
  const context = ctx.kind === 'generated'
    ? { kind: 'generated', lessonId: ctx.lessonId, q: q.q + (q.choices ? '\n' + q.choices.join(' | ') : ''), steps: q.solution?.steps, final: q.solution?.final }
    : ctx;
  const conv = Conversation({
    mode: 'stuck', lessonId: ctx.lessonId, context,
    placeholder: 'اكتب وين علقت، أو جوابك…',
    starters: ['عطيني تلميح بس', 'ما فهمت شو المطلوب', 'شو الغلط بحلّي؟', 'اشرحلي الحل'],
  });
  const close = () => sheet.remove();
  const sheet = h('div', { class: 'sheet' },
    h('div', { class: 'scrim', onclick: close }),
    h('div', { class: 'sheet-panel' },
      h('div', { class: 'sheet-head' }, h('b', {}, '🙋 علّقت؟ الأستاذ معك'), h('button', { class: 'icon-btn', onclick: close, 'aria-label': 'إغلاق' }, '✕')),
      h('div', { class: 'sheet-q' }, R(q.q)),
      conv.list, conv.startersBox, conv.form));
  document.body.append(sheet);
}

// ---------- «اسأل الأستاذ» ----------
export function AskView() {
  let pending = null;
  const preview = h('div', { class: 'attach-preview', hidden: true });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const conv = Conversation({
    mode: 'free', persistKey: 'askChat',
    placeholder: 'اسأل أي سؤال بالرياضيات، أو صوّر تمرين…',
    starters: ['شو الفرق بين المقارب الأفقي والمائل؟', 'كيف بعرف إنو في حالة عدم تعيين؟', 'متى بضرب بالمرافق؟'],
    getImage: () => pending,
    clearImage: () => { pending = null; preview.hidden = true; preview.innerHTML = ''; file.value = ''; },
  });
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    const bmp = await createImageBitmap(f).catch(() => null);
    if (!bmp) return;
    const sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = h('canvas', { width: Math.round(bmp.width * sc), height: Math.round(bmp.height * sc) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.85);
    pending = { mime: 'image/jpeg', data: url.split(',')[1], url };
    preview.innerHTML = '';
    preview.append(h('img', { src: url, alt: 'صورة التمرين' }), h('button', { class: 'icon-btn', onclick: () => { pending = null; preview.hidden = true; } }, '✕'));
    preview.hidden = false;
  };
  const cam = h('label', { class: 'icon-btn cam', title: 'صوّر التمرين' }, '📷', file);
  conv.form.prepend(cam);
  return h('section', { class: 'view ask' },
    h('div', { class: 'view-head' }, h('h1', {}, 'اسأل الأستاذ'),
      h('button', { class: 'link small', onclick: () => conv.reset() }, 'محادثة جديدة')),
    h('p', { class: 'muted small' }, 'للأسئلة اللي مو موجودة بالدروس. كل تمرين بالدروس فيه زر «علّقت؟» مربوط بحلّه.'),
    conv.list, conv.startersBox, preview, conv.form);
}
