// التشغيل: التوجيه بين الشاشات، الشريط العلوي، الاشتراك.
import { h, api, deviceId, toast, clearContentCache, qWord, STATIC } from './core.js';
import { streak } from './progress.js';
import * as V from './views.js';
import { AskView } from './chat.js';

const main = document.getElementById('main');
let status = null;

const routes = [
  [/^\/?$/, () => V.HomeView(), 'home'],
  [/^\/start$/, () => V.StartView(), 'home'],
  [/^\/lessons$/, () => V.LessonsView(), 'lessons'],
  [/^\/lesson\/([a-z0-9-]+)(?:\/(\d))?$/, (m) => V.LessonView(m[1], m[2]), 'lessons'],
  [/^\/practice\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/, (m) => V.PracticeView(m[1], m[2]), 'lessons'],
  [/^\/review$/, () => V.ReviewView(), 'home'],
  [/^\/exams$/, () => V.ExamsView('papers'), 'exams'],
  [/^\/exams\/freq$/, () => V.ExamsView('freq'), 'exams'],
  [/^\/exams\/lesson\/([a-z0-9-]+)$/, (m) => V.ExamsView('lesson', m[1]), 'exams'],
  [/^\/exam\/([a-z0-9-]+)$/, (m) => V.ExamView(m[1]), 'exams'],
  [/^\/exam\/([a-z0-9-]+)\/mock$/, (m) => V.MockExamView(m[1]), 'exams'],
  [/^\/textbook$/, (m, q) => V.TextbookView(q), 'home'],
  [/^\/ask$/, () => AskView(), 'ask'],
];

async function render() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const params = new URLSearchParams(qs || '');
  document.querySelector('.sheet')?.remove();
  for (const [re, fn, tab] of routes) {
    const m = path.match(re);
    if (!m) continue;
    document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
    main.innerHTML = '<div class="loading"><span class="typing"><i></i><i></i><i></i></span></div>';
    try {
      const view = await fn(m, params);
      main.innerHTML = '';
      main.append(view);
    } catch (e) {
      console.error(e);
      main.innerHTML = '';
      main.append(h('div', { class: 'empty' }, h('p', {}, 'ما قدرنا نحمّل هالصفحة. تأكد من الإنترنت وجرّب مرة تانية.'),
        h('button', { class: 'btn', onclick: render }, 'إعادة المحاولة')));
    }
    window.scrollTo(0, 0);
    updateTop();
    return;
  }
  location.hash = '#/';
}

function updateTop() {
  const s = streak();
  document.getElementById('streakTop').textContent = `🔥 ${s.days}`;
  const q = document.getElementById('quota');
  if (status) {
    q.textContent = status.test ? '🧪 نسخة تجريبية' : status.premium ? '⭐ مشترك' : `${qWord(status.remaining)} للأستاذ`;
    q.classList.toggle('premium', !!status.premium);
  }
}

// ---------- الاشتراك ----------
function openModal() {
  const msg = h('p', { class: 'small' });
  const input = h('input', { dir: 'ltr', autocomplete: 'off', placeholder: 'XXXX-XXXX-XXXX', maxlength: 16 });
  const close = () => modal.remove();
  const form = h('form', { class: 'redeem' }, input, h('button', { class: 'btn' }, 'تفعيل'));
  form.onsubmit = async (e) => {
    e.preventDefault();
    msg.className = 'small'; msg.textContent = 'جارٍ التحقق…';
    const { data } = await api('redeem.php', { deviceId, code: input.value }).catch(() => ({ data: { error: 'ما في اتصال.' } }));
    if (data.status) setStatus(data.status);
    msg.className = 'small ' + (data.ok ? 'ok' : 'bad');
    msg.textContent = data.message || data.error;
    if (data.ok) { input.value = ''; clearContentCache(); render(); }
  };
  const state = !status ? '' : status.test
    ? 'هي نسخة تجريبية: كل شي مفتوح، والبطاقات بتشتغل بالنسخة الكاملة على السيرفر.'
    : status.premium
    ? `اشتراكك فعّال حتى ${new Date(status.premiumUntil.replace(' ', 'T') + 'Z').toLocaleDateString('ar-SY')}.`
    : `الخطة المجانية: الدروس والتمارين وحلولها كاملة، و${status.limit} أسئلة للأستاذ باليوم.`;
  const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target === modal) close(); } },
    h('div', { class: 'modal-card' },
      h('button', { class: 'icon-btn modal-x', onclick: close, 'aria-label': 'إغلاق' }, '✕'),
      h('h2', {}, 'الاشتراك'),
      h('p', { class: 'muted' }, state),
      h('p', {}, 'الاشتراك بيفتح: حلول أسئلة الدورات مع سلالم التصحيح، والامتحانات بوقت، وأسئلة أكتر للأستاذ.'),
      h('p', {}, 'اشترِ بطاقة من المكتبة أو تواصل معنا، واكتب الكود:'),
      form, msg,
      status?.whatsapp ? h('a', { class: 'btn wa', target: '_blank', rel: 'noopener', href: 'https://wa.me/' + status.whatsapp.replace(/\D/g, '') }, 'تواصل على واتساب') : null));
  document.body.append(modal);
  input.focus();
}
function setStatus(s) { status = { ...(status || {}), ...s }; updateTop(); }

window.addEventListener('ustaz:subscribe', openModal);
window.addEventListener('ustaz:status', (e) => setStatus(e.detail));
window.addEventListener('hashchange', render);
document.getElementById('quota').onclick = openModal;

api(`status.php?deviceId=${encodeURIComponent(deviceId)}`).then(({ data }) => {
  if (data.appName) document.getElementById('appName').textContent = data.appName;
  setStatus({ ...data.status, whatsapp: data.whatsapp });
}).catch(() => {});

render();
if (!STATIC && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('offline', () => toast('انقطع النت: الدروس اللي فتحتها قبل بتضل شغّالة.'));
