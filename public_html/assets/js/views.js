// الشاشات: اليوم، البداية، الدروس، الدرس، التدريب، المراجعة، الامتحانات، حلول الكتاب.
import { h, R, Ri, content, toast, qWord } from './core.js';
import {
  STAGES, lessonState, updateLesson, lessonStatus, streak, lastDays, dueReviews,
  profile, saveProfile, todayPlan, saveAttempt, bestAttempt,
} from './progress.js';
import { QuestionCard, StepsReveal } from './question.js';
import { openStuck } from './chat.js';
import { generate, templatesFor } from './generator.js';
import { Visuals } from './visuals.js';

const DOW = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']; // الأحد … السبت
const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5]; // الأسبوع السوري يبدأ بالسبت

async function base() {
  const [cur, idx] = await Promise.all([content('curriculum.json'), content('index.json')]);
  const lessons = {};
  cur.units.forEach((u) => u.lessons.forEach((l) => { lessons[l.id] = { ...l, unit: u.title, unitId: u.id }; }));
  return { cur, idx, lessons };
}
const head = (title, back, extra) => h('div', { class: 'view-head' },
  back ? h('a', { class: 'back', href: back, 'aria-label': 'رجوع' }, '→') : null,
  h('h1', {}, title), extra || null);
const empty = (text, action) => h('div', { class: 'empty' }, h('p', {}, text), action || null);

// ======================= اليوم =======================
export async function HomeView() {
  const { cur, idx } = await base();
  const meta = {};
  await Promise.all(idx.ready.map(async (id) => { const L = await content(`lessons/${id}.json`); meta[id] = { ...L.minutes, gen: templatesFor(id).length }; }));
  const plan = todayPlan(cur, idx, meta);
  const st = streak();
  const pr = profile();
  const view = h('section', { class: 'view home' });

  if (!pr) {
    view.append(h('div', { class: 'card hero' },
      h('h2', {}, 'أهلاً فيك 👋'),
      h('p', {}, 'خبّرني إيمتى امتحانك وكم بتقدر تدرس، وأنا برتّبلك خطة كل يوم بالدقايق.'),
      h('a', { class: 'btn', href: '#/start' }, 'رتّبلي خطتي')));
  }

  const dots = lastDays(7).map((d) => h('div', { class: 'dot' + (d.on ? ' on' : '') }, h('span', {}, DOW[d.dow])));
  view.append(h('div', { class: 'row gap stats' },
    h('div', { class: 'card streak' },
      h('div', { class: 'big' }, `🔥 ${st.days}`),
      h('div', { class: 'muted small' }, st.today ? 'يوم متتالي. كفّي هيك!' : (st.days ? 'ادرس اليوم لتحافظ على السلسلة' : 'ابدأ سلسلتك اليوم')),
      h('div', { class: 'dots' }, dots)),
    plan.daysLeft != null ? h('div', { class: 'card countdown' },
      h('div', { class: 'big' }, plan.daysLeft),
      h('div', { class: 'muted small' }, 'يوم للامتحان'),
      plan.pace ? h('div', { class: 'small' }, `خلّص تقريباً ${plan.pace} درس بالأسبوع`) : null) : null));

  const total = plan.tasks.reduce((s, t) => s + t.minutes, 0);
  const icons = { review: '🔁', learn: '📖', practice: '✍️', exam: '📝', gen: '♾️' };
  view.append(h('div', { class: 'card plan' },
    h('div', { class: 'row between' }, h('h2', {}, 'خطة اليوم'), h('span', { class: 'muted small' }, `${total} دقيقة`)),
    !plan.studyDay && pr ? h('p', { class: 'muted small' }, 'اليوم مش من أيام دراستك، بس إذا بدك تدرس، هي خطتك.') : null,
    plan.tasks.length
      ? h('div', { class: 'tasks' }, plan.tasks.map((t, i) => h('a', { class: 'task', href: t.href },
        h('span', { class: 'ticon' }, icons[t.kind]),
        h('span', { class: 'tbody' }, h('b', {}, t.title), t.sub ? h('small', {}, t.sub) : null, h('small', {}, `${t.minutes} دقيقة`)),
        h('span', { class: 'btn small' + (i ? ' ghost' : '') }, 'بدء'))))
      : empty('خلّصت كل الدروس الجاهزة! الدروس الجاية عم تنضاف.')));

  view.append(TextbookSearch());
  const mastered = Object.values(cur.units).flatMap((u) => u.lessons).filter((l) => lessonStatus(l.id) === 'mastered').length;
  view.append(h('div', { class: 'card progress-card' },
    h('div', { class: 'row between' }, h('b', {}, 'تقدّمك بالمنهاج'), h('span', { class: 'small' }, `${mastered} من ${plan.total} درس`)),
    h('div', { class: 'bar' }, h('i', { style: `width:${(100 * mastered) / plan.total}%` })),
    h('a', { class: 'link small', href: '#/lessons' }, 'كل الدروس ←')));
  return view;
}

function TextbookSearch(p = '', n = '', part = '1') {
  const sel = h('select', { 'aria-label': 'الجزء' }, h('option', { value: '1' }, 'ج1'), h('option', { value: '2' }, 'ج2'));
  sel.value = String(part || '1');
  const page = h('input', { inputmode: 'numeric', placeholder: 'الصفحة', value: p, dir: 'ltr' });
  const num = h('input', { inputmode: 'numeric', placeholder: 'رقم التمرين', value: n, dir: 'ltr' });
  const go = () => { location.hash = `#/textbook?part=${sel.value}&p=${encodeURIComponent(page.value.trim())}&n=${encodeURIComponent(num.value.trim())}`; };
  [page, num].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }));
  return h('div', { class: 'card tb-search' },
    h('b', {}, '📘 حلول تمارين الكتاب'),
    h('div', { class: 'row gap' }, sel, page, num, h('button', { class: 'btn small', onclick: go }, 'افتح الحل')));
}
const tbLabel = (t, part) => `ج${part || 1} · صفحة ${t.page} · ${/^\d/.test(String(t.number)) ? 'تمرين ' : ''}${t.number}${t.sub ? ' ' + t.sub : ''}`;
const bookRef = (b) => (b ? `الكتاب: الجزء ${b.part === 2 ? 'الثاني' : 'الأول'}، ص ${b.pages || b.page}` : '');

// ======================= البداية =======================
export async function StartView() {
  const pr = profile() || { examDate: '', days: [6, 0, 1, 2, 3, 4], minutes: 60 };
  const date = h('input', { type: 'date', value: pr.examDate || '' });
  const days = new Set(pr.days);
  const dayBtns = DAY_ORDER.map((d) => {
    const b = h('button', { class: 'daybtn' + (days.has(d) ? ' on' : ''), type: 'button' }, DAY_NAMES[d]);
    b.onclick = () => { days.has(d) ? days.delete(d) : days.add(d); b.classList.toggle('on'); };
    return b;
  });
  let minutes = pr.minutes;
  const minBtns = [30, 45, 60, 90, 120].map((m) => {
    const b = h('button', { class: 'daybtn' + (m === minutes ? ' on' : ''), type: 'button' }, m < 60 ? `${m} دقيقة` : m === 60 ? 'ساعة' : m === 90 ? 'ساعة ونص' : 'ساعتين');
    b.onclick = () => { minutes = m; minBtns.forEach((x) => x.classList.remove('on')); b.classList.add('on'); };
    return b;
  });
  const save = () => {
    if (!days.size) { toast('اختار يوم واحد على الأقل'); return; }
    saveProfile({ examDate: date.value, days: [...days], minutes });
    toast('تمام! خطتك جاهزة ✓', 'ok');
    location.hash = '#/';
  };
  return h('section', { class: 'view start' },
    head('رتّب خطتك', '#/'),
    h('div', { class: 'card' },
      h('label', { class: 'field' }, h('b', {}, 'إيمتى امتحان الرياضيات؟'), date,
        h('small', { class: 'muted' }, 'إذا ما بتعرف التاريخ بالضبط حط تاريخ تقريبي، وعدّله لما ينزل البرنامج.')),
      h('div', { class: 'field' }, h('b', {}, 'أي أيام بتدرس؟'), h('div', { class: 'wrap gap' }, dayBtns)),
      h('div', { class: 'field' }, h('b', {}, 'كم وقت باليوم؟'), h('div', { class: 'wrap gap' }, minBtns)),
      h('button', { class: 'btn wide', onclick: save }, 'احفظ خطتي')));
}

// ======================= الدروس =======================
export async function LessonsView() {
  const { cur, idx } = await base();
  const icon = { mastered: '✅', started: '◐', new: '○' };
  return h('section', { class: 'view lessons' },
    head(cur.subject),
    TextbookSearch(),
    cur.units.map((u, ui) => {
      const done = u.lessons.filter((l) => lessonStatus(l.id) === 'mastered').length;
      return h('details', { class: 'unit card', open: u.lessons.some((l) => l.status === 'ready') || ui === 0 },
        h('summary', {}, h('span', { class: 'unum' }, ui + 1), h('b', {}, u.title),
          h('span', { class: 'muted small' }, u.lessons.length ? `${done}/${u.lessons.length}` : 'قريباً')),
        u.lessons.length ? h('div', { class: 'lesson-list' }, u.lessons.map((l) => {
          const n = (idx.byLesson[l.id] || []).length;
          const ready = l.status === 'ready';
          return h(ready ? 'a' : 'div', { class: 'lesson-row' + (ready ? '' : ' soon'), href: ready ? `#/lesson/${l.id}` : null },
            h('span', { class: 'licon' }, ready ? icon[lessonStatus(l.id)] : '🔒'),
            h('span', { class: 'ltitle' }, l.title, l.book ? h('small', { class: 'muted' }, ` · ص ${l.book.page}`) : null),
            n ? h('span', { class: 'tag' }, `${qWord(n)} دورات`) : null,
            ready ? null : h('span', { class: 'muted small' }, 'قريباً'));
        })) : h('p', { class: 'muted small pad' }, 'دروس هالوحدة عم تنضاف من كتاب الوزارة.'));
    }),
    h('p', { class: 'muted small' }, cur.note));
}

// ======================= الدرس =======================
export async function LessonView(id, stageArg) {
  const { idx, lessons } = await base();
  const L = await content(`lessons/${id}.json`);
  const st = lessonState(id);
  const stage = Math.max(0, Math.min(4, stageArg != null ? Number(stageArg) : Math.min(st.stage, 4)));
  updateLesson(id, (s) => { s.stage = Math.max(s.stage, stage); });

  const stepper = h('div', { class: 'stepper' }, STAGES.map((name, i) => h('a', {
    class: 'step' + (i === stage ? ' on' : '') + (i < Math.max(st.stage, stage) ? ' done' : ''), href: `#/lesson/${id}/${i}`,
  }, h('span', {}, i + 1), name)));
  const next = (label) => h('a', { class: 'btn wide next', href: `#/lesson/${id}/${stage + 1}` }, label);
  const body = h('div', { class: 'stage' });

  if (L.sample) body.append(h('div', { class: 'note' }, 'درس عيّنة لتجربة الشكل: يُراجَع ويُطابق مع كتاب الوزارة قبل الإطلاق.'));

  if (stage === 0) {
    const ans = h('div', { class: 'ex-answer', hidden: true }, '= ', Ri(L.summary.example.a));
    body.append(
      h('div', { class: 'card summary' },
        h('div', { class: 'kicker' }, '⏱️ الدرس بدقيقة'),
        R(L.summary.idea, 'idea'),
        ...Visuals(L.summary.visual),
        h('h3', {}, 'أهم القواعد'),
        h('ol', { class: 'rules' }, L.summary.rules.map((r) => h('li', {}, R(r)))),
        h('h3', {}, 'مثال سريع'),
        h('div', { class: 'quick-ex' }, Ri(L.summary.example.q), ans,
          h('button', { class: 'chip', onclick: (e) => { ans.hidden = false; e.target.remove(); } }, 'اكشف الجواب'))),
      next('فهمت ← الشرح المفصّل'));
  }

  if (stage === 1) {
    L.sections.forEach((s) => {
      const more = s.more ? h('div', { class: 'more', hidden: true }, R(s.more)) : null;
      const done = st.sections.includes(s.id);
      const doneBtn = h('button', { class: 'chip' + (done ? ' on' : '') }, done ? '✓ فهمت' : 'فهمت');
      doneBtn.onclick = () => {
        updateLesson(id, (x) => { if (!x.sections.includes(s.id)) x.sections.push(s.id); });
        doneBtn.classList.add('on'); doneBtn.textContent = '✓ فهمت';
      };
      body.append(h('div', { class: 'card section' },
        h('h3', {}, s.title), R(s.body), ...Visuals(s.visual), more,
        h('div', { class: 'row gap' },
          more ? h('button', { class: 'chip', onclick: (e) => { more.hidden = !more.hidden; e.target.textContent = more.hidden ? '🔎 وسّعلي' : 'أخفِ التفاصيل'; } }, '🔎 وسّعلي') : null,
          doneBtn)));
    });
    body.append(next('للأمثلة المحلولة ←'));
  }

  if (stage === 2) {
    L.examples.forEach((e, i) => body.append(h('div', { class: 'card example' },
      h('div', { class: 'kicker' }, `مثال ${i + 1}`), R(e.q), ...Visuals(e.visual),
      h('p', { class: 'muted small' }, 'حاول أول خطوة لحالك، بعدين اكشف الخطوات وحدة وحدة.'),
      StepsReveal(e.solution))));
    body.append(next('للتمارين ←'));
  }

  if (stage === 3) {
    [1, 2, 3].forEach((lvl) => {
      const xs = L.exercises.filter((x) => (x.level || 2) === lvl);
      if (!xs.length) return;
      body.append(h('h3', { class: 'lvl-title' }, ['', 'تمارين سهلة', 'تمارين متوسطة', 'تمارين بنمط الامتحان'][lvl]));
      xs.forEach((x) => body.append(QuestionCard(x, { kind: 'lesson', lessonId: id, where: 'exercises', id: x.id }, {
        reviewKey: `ex:${id}:${x.id}`, reviewRef: { kind: 'lesson', lessonId: id, id: x.id },
        onResult: () => updateLesson(id, (s) => { s.ex[x.id] = true; }),
      })));
    });
    const tpls = templatesFor(id);
    if (tpls.length) body.append(h('a', { class: 'card gen-cta', href: `#/practice/${id}` },
      h('b', {}, '♾️ تمارين بلا نهاية'), h('span', { class: 'muted small' }, 'أسئلة جديدة كل مرة، وكل جواب غلط معه شرح الغلطة.')));
    if (L.textbook?.length) {
      body.append(h('details', { class: 'card tb-list' }, h('summary', {}, h('b', {}, '📘 حلول تمارين الكتاب لهالدرس')),
        h('p', { class: 'muted small' }, `${L.textbook.length} حل. ابحث برقم الصفحة والتمرين من الصفحة الرئيسية.`),
        L.textbook.map((t, i) => h('div', { class: 'tb-item' },
          h('div', { class: 'tag' }, tbLabel(t, L.book?.part) + (t.sample ? ' (رقم تجريبي)' : '')),
          R(t.q), ...Visuals(t.visual), StepsReveal(t.solution)))));
    }
    body.append(next('جاهز؟ ← اختبار الإتقان'));
  }

  if (stage === 4) {
    const ids = L.mastery.exercises;
    const qs = ids.map((x) => L.exercises.find((e) => e.id === x));
    const results = {};
    const cards = qs.map((q, i) => QuestionCard(q, null, { mode: 'quiz', label: `سؤال ${i + 1} من ${qs.length}`, onResult: (ok) => { results[q.id] = ok; } }));
    const out = h('div', {});
    const submit = h('button', { class: 'btn wide' }, 'سلّم الاختبار');
    submit.onclick = () => {
      const score = Object.values(results).filter(Boolean).length / qs.length;
      cards.forEach((c) => c.finish?.());
      const passed = score >= L.mastery.pass;
      updateLesson(id, (s) => { s.mastery = { score, passed: passed || s.mastery?.passed, at: Date.now() }; s.stage = 4; });
      submit.remove();
      const pct = Math.round(score * 100);
      const nExam = (idx.byLesson[id] || []).length;
      out.append(h('div', { class: 'card result ' + (passed ? 'pass' : 'fail') },
        h('div', { class: 'big' }, `${pct}%`),
        h('p', {}, passed ? '🎉 أتقنت الدرس! هلق صار وقت أسئلة الدورات.' : `بدك ${Math.round(L.mastery.pass * 100)}% لتتقن الدرس. راجع التمارين اللي غلطت فيها وارجع جرّب.`),
        passed && nExam ? h('a', { class: 'btn', href: `#/exams/lesson/${id}` }, `أسئلة الدورات عن هالدرس (${nExam})`) : null,
        !passed ? h('a', { class: 'btn ghost', href: `#/lesson/${id}/3` }, 'رجوع للتمارين') : null,
        !passed ? h('button', { class: 'btn ghost', onclick: () => location.reload() }, 'أعد الاختبار') : null));
      out.scrollIntoView({ behavior: 'smooth' });
    };
    body.append(h('p', { class: 'muted' }, `${qs.length} أسئلة بدون تلميحات. لتتقن الدرس لازم تجاوب صح على ${Math.round(L.mastery.pass * 100)}% منها.`),
      ...cards, submit, out);
  }

  return h('section', { class: 'view lesson' },
    head(L.title, '#/lessons', h('span', { class: 'muted small' }, lessons[id]?.unit || '')),
    L.book ? h('div', { class: 'muted small' }, '📘 ' + bookRef(L.book)) : null, stepper, body);
}

// ======================= تمارين بلا نهاية =======================
export async function PracticeView(lessonId, tplArg) {
  const { lessons } = await base();
  const tpls = templatesFor(lessonId);
  if (!tpls.length) return h('section', { class: 'view' }, head('تمارين بلا نهاية', '#/lessons'), empty('ما في مولّد تمارين لهالدرس لسا.'));
  let tpl = tplArg || tpls[0].id;
  let right = 0, total = 0;
  const holder = h('div', {});
  const score = h('span', { class: 'tag' }, 'صح 0 من 0');
  const tabs = h('div', { class: 'tabs' }, tpls.map((t) => {
    const b = h('button', { class: 'tab' + (t.id === tpl ? ' on' : '') }, Ri(t.title));
    b.onclick = () => { tpl = t.id; [...tabs.children].forEach((x) => x.classList.remove('on')); b.classList.add('on'); fresh(); };
    return b;
  }));
  function fresh() {
    const seed = Math.floor(Math.random() * 1e9);
    const q = generate(tpl, seed);
    holder.innerHTML = '';
    holder.append(QuestionCard(q, { kind: 'generated', lessonId }, {
      reviewKey: `gen:${tpl}`, reviewRef: { kind: 'gen', tpl, lessonId },
      onResult: (ok) => { total++; if (ok) right++; score.textContent = `صح ${right} من ${total}`; },
    }), h('button', { class: 'btn wide', onclick: fresh }, 'سؤال جديد ←'));
  }
  fresh();
  return h('section', { class: 'view practice' },
    head('تمارين بلا نهاية', `#/lesson/${lessonId}/3`, score),
    h('p', { class: 'muted small' }, `${lessons[lessonId]?.title || ''} · الأرقام بتتغيّر كل مرة، والأجوبة محسوبة ومفحوصة.`),
    tabs, holder);
}

// ======================= المراجعة =======================
export async function ReviewView() {
  const items = dueReviews();
  const view = h('section', { class: 'view review' }, head('مراجعة أخطائك', '#/'));
  if (!items.length) {
    view.append(empty('ما في شي للمراجعة اليوم 🎉 الأسئلة اللي بتغلط فيها بترجعلك بعد يوم، وبعد 3 أيام، وبعد أسبوع.', h('a', { class: 'btn', href: '#/' }, 'رجوع لخطة اليوم')));
    return view;
  }
  let i = 0;
  const holder = h('div', {});
  const counter = h('p', { class: 'muted small' });
  async function show() {
    holder.innerHTML = '';
    if (i >= items.length) { holder.append(empty('خلّصت مراجعة اليوم 👏', h('a', { class: 'btn', href: '#/' }, 'رجوع'))); counter.textContent = ''; return; }
    const it = items[i];
    counter.textContent = `${i + 1} من ${items.length}`;
    let q = null, ctx = null;
    try {
      if (it.ref.kind === 'lesson') {
        const L = await content(`lessons/${it.ref.lessonId}.json`);
        q = L.exercises.find((x) => x.id === it.ref.id);
        ctx = { kind: 'lesson', lessonId: it.ref.lessonId, where: 'exercises', id: it.ref.id };
      } else if (it.ref.kind === 'gen') {
        q = generate(it.ref.tpl, Math.floor(Math.random() * 1e9)); // سؤال جديد من نفس النوع
        ctx = { kind: 'generated', lessonId: it.ref.lessonId };
      } else if (it.ref.kind === 'exam') {
        const E = await content(`exams/${it.ref.examId}.json`);
        q = E.questions.find((x) => x.id === it.ref.id);
        ctx = { kind: 'exam', examId: it.ref.examId, id: it.ref.id };
      }
    } catch { /* المحتوى غير متاح بدون نت */ }
    if (!q) { i++; show(); return; }
    holder.append(QuestionCard(q, ctx, { reviewKey: it.key, reviewRef: it.ref }),
      h('button', { class: 'btn wide', onclick: () => { i++; show(); } }, 'التالي ←'));
  }
  show();
  view.append(counter, holder);
  return view;
}

// ======================= الامتحانات =======================
export async function ExamsView(tab = 'papers', arg = null) {
  const { idx, lessons } = await base();
  const anySample = idx.exams.some((e) => e.sample);
  const nBook = idx.exams.filter((e) => e.kind === 'book').length;
  const tabs = h('div', { class: 'tabs' },
    [['papers', 'الأوراق', '#/exams'], ['freq', 'الأكثر تكراراً', '#/exams/freq']].map(([k, t, href]) =>
      h('a', { class: 'tab' + (tab === k ? ' on' : ''), href }, t)));
  const view = h('section', { class: 'view exams' }, head('أسئلة الدورات'), tabs);
  if (anySample) view.append(h('div', { class: 'note' }, nBook ? `فيك تتدرّب هلّق على ${nBook} اختبارات عامة من كتاب الوزارة مع حلولها الكاملة. الأوراق الوزارية للدورات السابقة بتنضاف مع حلولها وسلالم تصحيحها.` : 'الأوراق الحالية عيّنات لتجربة الشكل. الأوراق الوزارية بتنضاف مع حلولها وسلالم تصحيحها.'));

  if (tab === 'papers') {
    view.append(...idx.exams.map((e) => {
      const best = bestAttempt(e.id);
      return h('div', { class: 'card paper' },
        h('div', { class: 'row between' }, h('b', {}, e.title), e.sample ? h('span', { class: 'tag' }, 'عيّنة') : e.kind === 'book' ? h('span', { class: 'tag' }, 'كتاب الوزارة') : h('span', { class: 'tag' }, `${e.year} · ${e.session}`)),
        h('div', { class: 'muted small' }, `${qWord(e.count)} · ${e.marks} درجة · ${e.duration} دقيقة`),
        best ? h('div', { class: 'small' }, `أفضل علامة: ${best.score} من ${best.total}`) : null,
        h('div', { class: 'row gap' },
          h('a', { class: 'btn small ghost', href: `#/exam/${e.id}` }, 'تصفّح مع الحلول'),
          h('a', { class: 'btn small', href: `#/exam/${e.id}/mock` }, '⏱️ امتحان بوقت')));
    }));
  }

  if (tab === 'freq') {
    view.append(h('p', { class: 'muted small' }, `كم ورقة من أصل ${idx.papers} إجا فيها سؤال عن كل درس. كل ما زادت الأوراق، صار الترتيب أدق.`));
    view.append(h('div', { class: 'card' }, idx.frequency.map((f) => h('a', { class: 'freq-row', href: `#/exams/lesson/${f.lesson}` },
      h('span', { class: 'ftitle' }, lessons[f.lesson]?.title || f.lesson),
      h('span', { class: 'bar' }, h('i', { style: `width:${(100 * f.papers) / idx.papers}%` })),
      h('span', { class: 'small' }, `${f.papers} من ${idx.papers} · ${qWord(f.questions)}`)))));
  }

  if (tab === 'lesson') {
    const refs = idx.byLesson[arg] || [];
    view.querySelector('h1').textContent = `دورات: ${lessons[arg]?.title || arg}`;
    if (!refs.length) view.append(empty('ما في أسئلة دورات عن هالدرس لسا.'));
    const exams = {};
    for (const r of refs) {
      exams[r.exam] = exams[r.exam] || await content(`exams/${r.exam}.json`);
      const E = exams[r.exam];
      const q = E.questions.find((x) => x.id === r.q);
      view.append(QuestionCard(q, { kind: 'exam', examId: E.id, id: q.id }, {
        label: E.title, reviewKey: `exam:${E.id}:${q.id}`, reviewRef: { kind: 'exam', examId: E.id, id: q.id },
      }));
    }
  }
  return view;
}

export async function ExamView(examId) {
  const E = await content(`exams/${examId}.json`);
  return h('section', { class: 'view exam' },
    head(E.title, '#/exams', h('a', { class: 'btn small', href: `#/exam/${examId}/mock` }, '⏱️ بوقت')),
    E.note ? h('div', { class: 'note' }, E.note) : null,
    E.questions.map((q, i) => QuestionCard(q, { kind: 'exam', examId, id: q.id }, {
      label: `السؤال ${i + 1}`, reviewKey: `exam:${examId}:${q.id}`, reviewRef: { kind: 'exam', examId, id: q.id },
    })));
}

export async function MockExamView(examId) {
  const E = await content(`exams/${examId}.json`);
  const total = E.questions.reduce((s, q) => s + (q.marks || 0), 0);
  const view = h('section', { class: 'view mock' }, head(`امتحان بوقت: ${E.title}`, '#/exams'));
  const intro = h('div', { class: 'card' },
    h('p', {}, `${qWord(E.questions.length)} · ${total} درجة · ${E.duration} دقيقة`),
    h('ul', {}, h('li', {}, 'أسئلة الاختيار من متعدد بتتصحّح لحالها.'), h('li', {}, 'الأسئلة المكتوبة: حلّها على ورقة، وبعد التسليم بتصحّحها بسلم التصحيح.'), h('li', {}, 'ما في تلميحات ولا «علّقت؟» خلال الامتحان.')),
    h('button', { class: 'btn wide', onclick: start }, 'ابدأ الامتحان'));
  view.append(intro);

  function start() {
    intro.remove();
    const end = Date.now() + E.duration * 60000;
    const timer = h('div', { class: 'timer' });
    const results = {};
    const cards = E.questions.map((q, i) => {
      if (q.type === 'written') {
        return h('div', { class: 'qcard' }, h('div', { class: 'qhead' }, h('span', { class: 'tag' }, `السؤال ${i + 1}`), h('span', { class: 'tag' }, `${q.marks} درجة`)),
          R(q.q, 'qtext'), ...Visuals(q.visual), h('p', { class: 'muted small' }, '✍️ حلّ على الورقة.'));
      }
      return QuestionCard(q, null, { mode: 'quiz', label: `السؤال ${i + 1}`, onResult: (ok) => { results[q.id] = ok; } });
    });
    const submit = h('button', { class: 'btn wide' }, 'سلّم الورقة');
    const tick = setInterval(() => {
      const left = Math.max(0, end - Date.now());
      const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
      timer.textContent = `⏱️ ${m}:${String(s).padStart(2, '0')}`;
      timer.classList.toggle('low', left < 5 * 60000);
      if (!document.body.contains(timer)) clearInterval(tick);
      if (left === 0) { clearInterval(tick); finish(true); }
    }, 500);
    let armed = null;
    submit.onclick = () => {
      if (armed) { clearTimeout(armed); finish(false); return; }
      submit.textContent = 'أكيد؟ اكبس مرة تانية لتسلّم';
      submit.classList.add('warn');
      armed = setTimeout(() => { armed = null; submit.textContent = 'سلّم الورقة'; submit.classList.remove('warn'); }, 4000);
    };
    view.append(timer, ...cards, submit);

    function finish(timeUp) {
      clearInterval(tick);
      submit.remove();
      timer.textContent = timeUp ? '⏱️ خلص الوقت' : '✓ سلّمت';
      let mcqScore = 0;
      E.questions.forEach((q, i) => {
        if (q.type === 'mcq') { cards[i].finish(); if (results[q.id]) mcqScore += q.marks || 0; }
      });
      const written = E.questions.filter((q) => q.type === 'written');
      const wScores = {};
      const summary = h('div', { class: 'card result' });
      const renderSummary = () => {
        const w = Object.values(wScores).reduce((s, x) => s + x, 0);
        const done = Object.keys(wScores).length === written.length;
        summary.innerHTML = '';
        summary.append(h('div', { class: 'big' }, `${mcqScore + w} من ${total}`),
          h('p', {}, done ? 'هي علامتك التقريبية.' : `الاختيار من متعدد: ${mcqScore}. صحّح الأسئلة المكتوبة تحت لتكمل العلامة.`));
        if (done) saveAttempt({ examId, score: mcqScore + w, total });
      };
      written.forEach((q) => {
        const i = E.questions.indexOf(q);
        const c = QuestionCard(q, null, { label: `تصحيح السؤال ${i + 1}`, onResult: (frac) => { wScores[q.id] = Math.round((frac || 0) * q.marks); renderSummary(); } });
        cards[i].replaceWith(c);
      });
      renderSummary();
      view.insertBefore(summary, timer.nextSibling);
      summary.scrollIntoView({ behavior: 'smooth' });
    }
  }
  return view;
}

// ======================= حلول الكتاب =======================
export async function TextbookView(params) {
  const { idx, lessons } = await base();
  const p = params.get('p') || '', n = params.get('n') || '', part = params.get('part') || '1';
  const view = h('section', { class: 'view textbook' }, head('حلول تمارين الكتاب', '#/'), TextbookSearch(p, n, part));
  if (!p) { view.append(empty('اختار الجزء واكتب رقم الصفحة ورقم التمرين من كتاب الوزارة.')); return view; }
  const hits = idx.textbook.filter((t) => String(t.part || 1) === part && String(t.page) === p && (!n || String(t.number) === n || String(t.number).endsWith(' ' + n)));
  if (!hits.length) {
    view.append(empty(`ما لقينا الجزء ${part} صفحة ${p}${n ? ` تمرين ${n}` : ''} لسا. عم نضيف حلول الكتاب وحدة ورا وحدة.`,
      h('a', { class: 'btn ghost', href: '#/ask' }, 'اسأل الأستاذ عنه')));
    return view;
  }
  const SUBS = '①②③④⑤⑥⑦⑧⑨⑩', DARK = '❶❷❸❹❺❻❼❽❾❿';
  const subKey = (s) => (!s ? -1 : /^\d/.test(s) ? parseInt(s, 10) : SUBS.includes(s[0]) ? SUBS.indexOf(s[0]) + 1 : DARK.includes(s[0]) ? DARK.indexOf(s[0]) + 1 : 0);
  const key = (t) => [parseInt(String(t.number).replace(/\D+/g, ''), 10) || 0, subKey(t.sub)];
  hits.sort((a, b) => { const ka = key(a), kb = key(b); return ka[0] - kb[0] || ka[1] - kb[1]; });
  for (const t of hits) {
    const L = await content(`lessons/${t.lesson}.json`);
    const item = L.textbook[t.i];
    view.append(h('div', { class: 'card tb-item' },
      h('div', { class: 'row between' }, h('span', { class: 'tag' }, tbLabel(t, t.part)),
        h('a', { class: 'link small', href: `#/lesson/${t.lesson}` }, lessons[t.lesson]?.title)),
      t.sample ? h('div', { class: 'note' }, 'رقم الصفحة تجريبي لحد ما نطابق مع الكتاب.') : null,
      R(item.q), ...Visuals(item.visual), StepsReveal(item.solution),
      h('button', { class: 'chip stuck', onclick: () => openStuck({ kind: 'lesson', lessonId: t.lesson, where: 'textbook', id: String(t.i) }, item) }, '🙋 ما فهمت الحل')));
  }
  return view;
}
