// تقدّم الطالب: محفوظ على الجهاز (يعمل بدون نت). المزامنة مع الخادم لاحقاً.
import { store, dayKey, addDays, daysBetween } from './core.js';

const P = () => store.get('progress', { lessons: {} });
const saveP = (p) => store.set('progress', p);

export function lessonState(id) {
  return P().lessons[id] || { stage: 0, sections: [], examples: [], ex: {}, mastery: null };
}
export function updateLesson(id, fn) {
  const p = P();
  const cur = p.lessons[id] || { stage: 0, sections: [], examples: [], ex: {}, mastery: null };
  p.lessons[id] = fn(cur) || cur;
  saveP(p);
  touch();
}
export const STAGES = ['الملخص', 'الشرح', 'الأمثلة', 'التمارين', 'الإتقان'];
export function lessonStatus(id) {
  const s = lessonState(id);
  if (s.mastery?.passed) return 'mastered';
  if (s.stage > 0 || s.sections.length || Object.keys(s.ex).length) return 'started';
  return 'new';
}

// ---------- النشاط والسلسلة ----------
export function touch(units = 1) {
  const a = store.get('activity', {});
  const k = dayKey();
  a[k] = (a[k] || 0) + units;
  store.set('activity', a);
}
export function streak() {
  const a = store.get('activity', {});
  let d = new Date();
  if (!a[dayKey(d)]) d = addDays(d, -1); // اليوم لسا ما بلّش: السلسلة محسوبة لمبارح
  let n = 0;
  while (a[dayKey(d)]) { n++; d = addDays(d, -1); }
  return { days: n, today: !!a[dayKey()] };
}
export function lastDays(n = 7) {
  const a = store.get('activity', {});
  return Array.from({ length: n }, (_, i) => {
    const d = addDays(new Date(), i - n + 1);
    return { key: dayKey(d), on: !!a[dayKey(d)], dow: d.getDay() };
  });
}

// ---------- المراجعة المتباعدة ----------
// الغلط يرجع بعد يوم، والصح بالمراجعة يبعّد الموعد: 1 ← 3 ← 7 ← 16 يوم، ثم يُعتبر محفوظاً.
const STEPS = [1, 3, 7, 16];
export function recordAnswer(itemKey, ok, ref) {
  const r = store.get('review', {});
  const cur = r[itemKey];
  if (!ok) {
    r[itemKey] = { ref, step: 0, due: dayKey(addDays(new Date(), STEPS[0])), wrong: (cur?.wrong || 0) + 1 };
  } else if (cur) {
    const step = cur.step + 1;
    if (step >= STEPS.length) delete r[itemKey];
    else r[itemKey] = { ...cur, step, due: dayKey(addDays(new Date(), STEPS[step])) };
  }
  store.set('review', r);
  touch();
}
export function dueReviews() {
  const r = store.get('review', {});
  const today = dayKey();
  return Object.entries(r).filter(([, v]) => v.due <= today).map(([k, v]) => ({ key: k, ...v }));
}
export const reviewCount = () => Object.keys(store.get('review', {})).length;

// ---------- الملف والخطة ----------
export const profile = () => store.get('profile', null);
export const saveProfile = (p) => store.set('profile', p);

/**
 * خطة اليوم: مراجعة ← الدرس الحالي ← أسئلة دورات للدروس المتقنة، ضمن دقائق اليوم.
 * ترجع {tasks, daysLeft, pace, studyDay}
 */
export function todayPlan(curriculum, index, lessonsMeta) {
  const pr = profile() || { minutes: 60, days: [0, 1, 2, 3, 4, 5, 6] };
  const studyDay = pr.days.includes(new Date().getDay());
  let budget = pr.minutes;
  const tasks = [];

  const due = dueReviews();
  if (due.length) {
    const m = Math.min(10, due.length * 2);
    tasks.push({ kind: 'review', title: `مراجعة أخطائك (${due.length})`, minutes: m, href: '#/review' });
    budget -= m;
  }

  const order = curriculum.units.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u.title })));
  const ready = order.filter((l) => l.status === 'ready');
  const current = ready.find((l) => lessonStatus(l.id) !== 'mastered');
  if (current && budget > 0) {
    const meta = lessonsMeta[current.id] || { learn: 30, practice: 20 };
    const st = lessonState(current.id);
    if (st.stage < 3) {
      tasks.push({ kind: 'learn', title: `تعلّم: ${current.title}`, sub: current.unit, minutes: meta.learn, href: `#/lesson/${current.id}` });
      budget -= meta.learn;
    }
    if (budget > 0) {
      tasks.push({ kind: 'practice', title: `تدرّب: ${current.title}`, sub: 'تمارين ثم اختبار الإتقان', minutes: meta.practice, href: `#/lesson/${current.id}/3` });
      budget -= meta.practice;
    }
  }

  const mastered = ready.filter((l) => lessonStatus(l.id) === 'mastered' && (index.byLesson[l.id] || []).length);
  for (const l of mastered) {
    if (budget <= 5) break;
    tasks.push({ kind: 'exam', title: `أسئلة دورات: ${l.title}`, sub: `${index.byLesson[l.id].length} من أسئلة الدورات`, minutes: 15, href: `#/exams/lesson/${l.id}` });
    budget -= 15;
  }
  if (budget > 10) {
    const gen = [current, ...mastered].find((l) => l && lessonsMeta[l.id]?.gen);
    if (gen) tasks.push({ kind: 'gen', title: 'تمارين بلا نهاية', sub: gen.title, minutes: Math.min(15, budget), href: `#/practice/${gen.id}` });
  }

  const daysLeft = pr.examDate ? daysBetween(new Date(), new Date(pr.examDate)) : null;
  const remaining = order.filter((l) => lessonStatus(l.id) !== 'mastered').length;
  const weeks = daysLeft ? Math.max(1, daysLeft / 7) : null;
  const pace = weeks ? Math.ceil(remaining / weeks) : null;
  return { tasks, daysLeft, pace, remaining, total: order.length, studyDay };
}

// ---------- الامتحانات ----------
export function saveAttempt(a) {
  const list = store.get('attempts', []);
  list.push({ ...a, at: Date.now() });
  store.set('attempts', list.slice(-50));
  touch(3);
}
export const bestAttempt = (examId) => store.get('attempts', [])
  .filter((a) => a.examId === examId).sort((x, y) => y.score / y.total - x.score / x.total)[0];
