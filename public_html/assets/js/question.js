// بطاقة السؤال: اختيار من متعدد، جواب رقمي، أو حل مكتوب بسلم تصحيح.
import { h, R, Ri, rich } from './core.js';
import { recordAnswer } from './progress.js';
import { openStuck } from './chat.js';
import { Visuals } from './visuals.js';

const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

// يعرض خطوات الحل واحدة واحدة، ومع كل خطوة زر «ليش؟»
export function StepsReveal(solution, { all = false } = {}) {
  const wrap = h('div', { class: 'steps' });
  if (!solution || solution.locked) {
    wrap.append(h('div', { class: 'locked' },
      h('b', {}, '🔒 الحل الكامل للمشتركين'),
      h('p', {}, 'فعّل بطاقة اشتراك لتشوف الحل خطوة بخطوة مع سلم التصحيح.'),
      h('button', { class: 'btn small', onclick: () => window.dispatchEvent(new Event('ustaz:subscribe')) }, 'الاشتراك')));
    return wrap;
  }
  const steps = solution.steps || [];
  let shown = 0;
  const list = h('ol', { class: 'step-list' });
  const next = h('button', { class: 'btn ghost small' }, 'الخطوة التالية ←');
  const allBtn = h('button', { class: 'link small' }, 'اعرض الكل');
  const final = solution.final ? h('div', { class: 'final', hidden: true }, h('span', {}, 'الجواب النهائي: '), Ri(solution.final)) : null;
  const controls = h('div', { class: 'row gap' }, next, allBtn);

  const showOne = () => {
    if (shown >= steps.length) return;
    const s = steps[shown++];
    const why = s.why ? h('div', { class: 'why', hidden: true }, R(s.why)) : null;
    list.append(h('li', {},
      R(s.t),
      why ? h('button', { class: 'why-btn', onclick: () => { why.hidden = !why.hidden; } }, 'ليش؟') : null,
      why));
    if (shown >= steps.length) { controls.remove(); if (final) final.hidden = false; }
  };
  next.onclick = showOne;
  allBtn.onclick = () => { while (shown < steps.length) showOne(); };
  wrap.append(list, controls);
  if (final) wrap.append(final);
  showOne();
  if (all) allBtn.click();
  return wrap;
}

function parseNumber(s) {
  const t = String(s).trim()
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[−–]/g, '-').replace(/٫|,/g, '.').replace(/\s+/g, '');
  const m = t.match(/^(-?\d+(?:\.\d+)?)(?:\/(-?\d+(?:\.\d+)?))?$/);
  if (!m) return NaN;
  return m[2] ? Number(m[1]) / Number(m[2]) : Number(m[1]);
}

/**
 * q: السؤال بصيغة المحتوى. ctx: سياق «علّقت؟». opts.mode: practice | quiz | browse
 * opts.onResult(ok|score) يُستدعى أول مرة يجاوب فيها الطالب.
 */
export function QuestionCard(q, ctx, opts = {}) {
  const mode = opts.mode || 'practice';
  const reviewKey = opts.reviewKey;
  let answered = false;
  const card = h('div', { class: 'qcard' });
  const head = h('div', { class: 'qhead' },
    opts.label ? h('span', { class: 'tag' }, opts.label) : null,
    q.level ? h('span', { class: 'tag lvl' + q.level }, ['', 'سهل', 'متوسط', 'صعب'][q.level]) : null,
    q.marks ? h('span', { class: 'tag' }, `${q.marks} درجة`) : null,
    q.generated ? h('span', { class: 'tag gen' }, 'مولَّد') : null);
  card.append(head, R(q.q, 'qtext'), ...Visuals(q.visual));
  const feedback = h('div', { class: 'feedback' });
  const solBox = h('div', { class: 'solbox', hidden: true });
  let solShown = false;
  const showSolution = (all = false) => {
    if (!solShown) { solBox.append(StepsReveal(q.solution, { all }), ...(q.solution?.locked ? [] : Visuals(q.solution?.visual))); solShown = true; }
    solBox.hidden = false;
  };
  const result = (ok) => {
    if (answered) return;
    answered = true;
    if (reviewKey) recordAnswer(reviewKey, !!ok, opts.reviewRef);
    opts.onResult?.(ok);
  };

  // ----- اختيار من متعدد -----
  if (q.type === 'mcq') {
    const list = h('div', { class: 'choices' });
    const buttons = q.choices.map((c, i) => {
      const b = h('button', { class: 'choice' }, h('span', { class: 'letter' }, LETTERS[i]), Ri(c));
      b.onclick = () => {
        if (mode === 'quiz' && answered) return;
        if (b.classList.contains('wrong')) return;
        const ok = i === q.answer;
        if (mode === 'quiz') {
          buttons.forEach((x) => x.classList.remove('picked'));
          b.classList.add('picked');
          card.picked = i;
          result(ok);
          return;
        }
        b.classList.add(ok ? 'right' : 'wrong');
        feedback.innerHTML = '';
        if (ok) {
          buttons.forEach((x) => { x.disabled = true; });
          feedback.append(h('div', { class: 'ok' }, answered ? '✓ صح هالمرة.' : '✓ صح! برافو.'));
          result(true);
        } else {
          const why = q.mistakes?.[String(i)];
          feedback.append(h('div', { class: 'bad' }, h('b', {}, '✗ مش هاد. '), why ? Ri(why) : 'جرّب مرة تانية، أو خود تلميح.'));
          result(false);
        }
      };
      return b;
    });
    list.append(...buttons);
    card.append(list);
    // بعد تسليم الاختبار: نلوّن الجواب الصح والغلط ونعرض شرح الخطأ
    card.finish = () => {
      buttons.forEach((x) => { x.disabled = true; });
      buttons[q.answer].classList.add('right');
      if (card.picked != null && card.picked !== q.answer) {
        buttons[card.picked].classList.add('wrong');
        const why = q.mistakes?.[String(card.picked)];
        feedback.append(h('div', { class: 'bad' }, h('b', {}, '✗ '), why ? Ri(why) : 'الجواب الصح معلّم بالأخضر.'));
      } else if (card.picked == null) {
        feedback.append(h('div', { class: 'bad' }, 'ما جاوبت على هالسؤال.'));
      } else {
        feedback.append(h('div', { class: 'ok' }, '✓ صح'));
      }
      showSolution();
    };
  }

  // ----- جواب رقمي -----
  if (q.type === 'numeric') {
    const input = h('input', { class: 'num-input', inputmode: 'decimal', dir: 'ltr', placeholder: 'مثلاً: -3 أو 3/4' });
    const go = h('button', { class: 'btn small' }, 'تحقّق');
    go.onclick = () => {
      const v = parseNumber(input.value), want = parseNumber(q.answer);
      if (Number.isNaN(v)) { feedback.innerHTML = ''; feedback.append(h('div', { class: 'bad' }, 'اكتب عدداً صحيحاً أو كسراً مثل 3/4.')); return; }
      const ok = Math.abs(v - want) < 1e-9;
      feedback.innerHTML = '';
      feedback.append(ok ? h('div', { class: 'ok' }, '✓ صح! برافو.') : h('div', { class: 'bad' }, '✗ مش هاد. راجع الإشارة والحدود الأعلى درجة.'));
      input.classList.toggle('right', ok); input.classList.toggle('wrong', !ok);
      if (ok) { input.disabled = true; go.disabled = true; }
      result(ok);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
    card.append(h('div', { class: 'row gap' }, input, go));
  }

  // ----- حل مكتوب -----
  if (q.type === 'written') {
    const start = h('button', { class: 'btn small' }, 'كتبت حلّي، صحّحلي');
    const grade = h('div', { class: 'rubric', hidden: true });
    start.onclick = () => {
      start.remove();
      showSolution(true);
      const rub = q.solution?.rubric;
      if (!rub || q.solution.locked) { result(null); return; }
      const total = rub.reduce((s, r) => s + r.marks, 0);
      const out = h('div', { class: 'score' });
      const boxes = rub.map((r) => {
        const cb = h('input', { type: 'checkbox' });
        cb.onchange = () => {
          const got = rub.reduce((s, x, i) => s + (boxes[i].checked ? x.marks : 0), 0);
          out.textContent = `علامتك التقريبية: ${got} من ${total}`;
        };
        grade.append(h('label', { class: 'rub' }, cb, Ri(r.t), h('span', { class: 'marks' }, `${r.marks}`)));
        return cb;
      });
      const done = h('button', { class: 'btn small' }, 'اعتمد علامتي');
      done.onclick = () => {
        const got = rub.reduce((s, x, i) => s + (boxes[i].checked ? x.marks : 0), 0);
        done.disabled = true;
        boxes.forEach((b) => { b.disabled = true; });
        result(got / total);
      };
      grade.prepend(h('p', { class: 'muted small' }, 'علّم على كل خطوة كتبتها صح بورقتك، متل المصحّح بالضبط:'));
      grade.append(out, done);
      grade.hidden = false;
    };
    card.append(h('p', { class: 'muted small' }, 'حلّ على ورقة، بعدين قارن مع الحل وسلم التصحيح.'), start, grade);
  }

  card.append(feedback);

  // ----- أدوات -----
  if (mode !== 'quiz') {
    const tools = h('div', { class: 'qtools' });
    if (q.hints?.length) {
      let hi = 0;
      const hintBox = h('div', { class: 'hint', hidden: true });
      const hb = h('button', { class: 'chip' }, '💡 تلميح');
      hb.onclick = () => {
        hintBox.hidden = false;
        hintBox.innerHTML = rich(q.hints[Math.min(hi, q.hints.length - 1)]);
        hi++;
        if (hi >= q.hints.length) hb.textContent = '💡 آخر تلميح';
      };
      tools.append(hb);
      card.append(hintBox);
    }
    if (q.type !== 'written') {
      tools.append(h('button', { class: 'chip', onclick: () => showSolution() }, '📝 الحل خطوة بخطوة'));
    }
    if (ctx) tools.append(h('button', { class: 'chip stuck', onclick: () => openStuck(ctx, q) }, '🙋 علّقت؟'));
    card.append(tools);
  }
  card.append(solBox);
  card.reveal = () => showSolution(true);
  return card;
}
