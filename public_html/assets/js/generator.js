// مولّد التمارين: قوالب بأرقام تتغيّر، والجواب محسوب بالكود.
// كل قالب يعطي سؤال اختيار من متعدد، والخيارات الخاطئة مأخوذة من أخطاء شائعة
// ومربوطة بشرح الخطأ. يمكن إعادة إنتاج أي سؤال من (القالب + seed).
// الملف يعمل في المتصفح وفي Node (لأداة التحقق tools/verify_generators.py).

// ---------- أدوات ----------
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    nz: (lo, hi) => { let v = 0; while (v === 0) v = lo + Math.floor(next() * (hi - lo + 1)); return v; },
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  };
}

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };

// قيمة نهاية: عدد كسري أو ±∞
const num = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { kind: 'num', n: n / g, d: d / g }; };
const inf = (sign) => ({ kind: 'inf', sign: sign > 0 ? 1 : -1 });
const key = (v) => (v.kind === 'inf' ? (v.sign > 0 ? '+oo' : '-oo') : `${v.n}/${v.d}`);
export function tex(v) {
  if (v.kind === 'inf') return v.sign > 0 ? '$+\\infty$' : '$-\\infty$';
  if (v.d === 1) return `$${v.n}$`;
  return `$${v.n < 0 ? '-' : ''}\\dfrac{${Math.abs(v.n)}}{${v.d}}$`;
}
const fmtFrac = (x) => { const d = 3, n = Math.round(x * d); const g = gcd(n, d); return g === d ? String(n / d) : `${n < 0 ? '-' : ''}\\frac{${Math.abs(n) / g}}{${d / g}}`; };
const sympyVal = (v) => (v.kind === 'inf' ? (v.sign > 0 ? 'oo' : '-oo') : `Rational(${v.n},${v.d})`);

// كثير حدود من معاملات [a_n, ..., a_0] إلى LaTeX و SymPy
function polyTex(c) {
  const deg = c.length - 1;
  let s = '';
  c.forEach((a, i) => {
    const p = deg - i;
    if (a === 0) return;
    const sign = a < 0 ? '-' : (s ? '+' : '');
    const abs = Math.abs(a);
    const coef = abs === 1 && p > 0 ? '' : String(abs);
    const xp = p === 0 ? '' : p === 1 ? 'x' : `x^${p}`;
    s += sign + coef + xp;
  });
  return s || '0';
}
const polySym = (c) => {
  const deg = c.length - 1;
  return c.map((a, i) => `(${a})*x**${deg - i}`).join('+');
};
const lead = (c) => c.find((a) => a !== 0);
const degree = (c) => c.length - 1 - c.findIndex((a) => a !== 0);

// يبني خيارات مختلطة من الجواب + أخطاء، ويضمن 4 خيارات مختلفة
function buildChoices(r, answer, wrongs, fillers) {
  const used = new Set([key(answer)]);
  const items = [{ v: answer, why: null }];
  for (const w of [...wrongs, ...fillers.map((v) => ({ v, why: null }))]) {
    if (items.length >= 4) break;
    if (!w || used.has(key(w.v))) continue;
    used.add(key(w.v));
    items.push(w);
  }
  // احتياط: إذا تطابقت الأخطاء مع الجواب (حالات خاصة بالأرقام) نكمّل بأعداد قريبة
  for (let k = 1; items.length < 4 && k < 50; k++) {
    for (const s of [1, -1]) {
      if (items.length >= 4) break;
      const v = answer.kind === 'num' ? num(answer.n + s * k * answer.d, answer.d) : num(s * k);
      if (!used.has(key(v))) { used.add(key(v)); items.push({ v, why: null }); }
    }
  }
  // خلط بترتيب ثابت حسب الـ seed
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  const mistakes = {};
  items.forEach((it, i) => { if (it.why) mistakes[String(i)] = it.why; });
  return {
    choices: items.map((it) => tex(it.v)),
    answer: items.findIndex((it) => key(it.v) === key(answer)),
    mistakes,
  };
}

// عدد عقدي a+bi بالـ LaTeX، وإشارة حدّ
const sgnT = (v) => (v < 0 ? `-${-v}` : `+${v}`);
function cxTex(a, b) {
  if (b === 0) return String(a);
  const bi = b === 1 ? 'i' : b === -1 ? '-i' : `${b}i`;
  if (a === 0) return bi;
  return `${a}${b > 0 ? '+' : ''}${bi}`;
}
// زاوية p·π/q مختصرة بالـ LaTeX
function angTex(p, q) {
  const g = gcd(p, q), n = p / g, d = q / g;
  if (n === 0) return '0';
  const s = n < 0 ? '-' : '';
  const a = Math.abs(n);
  if (d === 1) return `${s}${a === 1 ? '' : a}\\pi`;
  return `${s}\\frac{${a === 1 ? '' : a}\\pi}{${d}}`;
}

// عاملي وترتيبات وتوافيق (أعداد صحيحة)
const cFact = (n) => { let p = 1; for (let i = 2; i <= n; i++) p *= i; return p; };
const cPerm = (n, k) => { let p = 1; for (let i = 0; i < k; i++) p *= n - i; return p; };
const cBinom = (n, k) => Math.round(cPerm(n, k) / cFact(k));

// كسور الاحتمالات (قيم num)
const N = (a) => (typeof a === 'number' ? num(a) : a);
const fmul = (a, b) => { a = N(a); b = N(b); return num(a.n * b.n, a.d * b.d); };
const fadd = (a, b) => { a = N(a); b = N(b); return num(a.n * b.d + b.n * a.d, a.d * b.d); };
const fsub = (a, b) => { a = N(a); b = N(b); return num(a.n * b.d - b.n * a.d, a.d * b.d); };
const fdiv = (a, b) => { a = N(a); b = N(b); return num(a.n * b.d, a.d * b.n); };
const fpow = (a, k) => { let r = num(1); for (let i = 0; i < k; i++) r = fmul(r, a); return r; };
const ft = (v) => tex(v).slice(1, -1);
const fsym = (v) => `Rational(${v.n},${v.d})`;
const PFR = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6]];
// جدول قانون احتمال بثلاث قيم صحيحة واحتمالات كسرية
function probTable(r) {
  const d = r.pick([4, 5, 6, 8, 10, 12]);
  const a = r.int(1, d - 2), b = r.int(1, d - a - 1), c = d - a - b;
  const x1 = r.int(-4, 2), x2 = x1 + r.int(1, 3), x3 = x2 + r.int(1, 4);
  return { xs: [x1, x2, x3], ps: [num(a, d), num(b, d), num(c, d)] };
}

// ---------- القوالب ----------
const TEMPLATES = {
  // نهاية تابع كسري عند ±∞
  'rational-inf': {
    lesson: 'limits-operations',
    title: 'نهاية تابع كسري عند اللانهاية',
    make(r) {
      const n = r.int(1, 3), m = r.int(1, 3);
      const P = [r.nz(-6, 6), ...Array.from({ length: n }, () => r.int(-7, 7))];
      const Q = [r.nz(-5, 5), ...Array.from({ length: m }, () => r.int(-7, 7))];
      if (Q[Q.length - 1] === 0) Q[Q.length - 1] = r.nz(1, 6); // حد ثابت غير معدوم للخطأ "تعويض الثوابت"
      const s = r.pick([1, -1]);
      const a = P[0], c = Q[0];
      let ans, caseText;
      if (n < m) { ans = num(0); caseText = 'درجة البسط أصغر من درجة المقام، فالنهاية $0$.'; }
      else if (n === m) { ans = num(a, c); caseText = 'الدرجتان متساويتان، فالنهاية خارج قسمة المعاملين.'; }
      else {
        // a·x^n / (c·x^m) = (a/c)·x^(n−m)، وعند −∞ تنقلب الإشارة إذا كان (n−m) فردياً
        const flip = s < 0 && (n - m) % 2 === 1 ? -1 : 1;
        ans = inf(Math.sign(a * c) * flip);
        caseText = `درجة البسط أكبر، فالنهاية لانهائية؛ الإشارة من إشارة $\\frac{${a}}{${c}}$${s < 0 ? ' ومن زوجية فرق الدرجتين ' + (n - m) : ''}.`;
      }
      const dir = s > 0 ? '+\\infty' : '-\\infty';
      const q = `$\\lim_{x\\to${dir}}\\dfrac{${polyTex(P)}}{${polyTex(Q)}}=$`;
      const wrongs = [];
      if (n !== m) wrongs.push({ v: num(a, c), why: 'قسمت المعاملين الأعلى درجة بدون أن تقارن درجتي البسط والمقام.' });
      if (ans.kind !== 'num' || ans.n !== 0) wrongs.push({ v: num(0), why: 'النهاية تكون $0$ فقط إذا كانت درجة البسط أصغر من درجة المقام.' });
      if (ans.kind === 'inf') wrongs.push({ v: inf(-ans.sign), why: 'راجع الإشارة: انظر إلى إشارة المعاملين وإلى زوجية فرق الدرجتين عند $-\\infty$.' });
      wrongs.push({ v: num(P[P.length - 1], Q[Q.length - 1]), why: 'عوّضت الحدود الثابتة، لكن عند اللانهاية الحدود الأعلى درجة هي المسيطرة.' });
      const ch = buildChoices(r, ans, wrongs, [inf(1), inf(-1), num(1), num(-1)]);
      const leadTex = `\\dfrac{${polyTex([a, ...Array(n).fill(0)])}}{${polyTex([c, ...Array(m).fill(0)])}}`;
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `نأخذ الحدّين الأعلى درجة: $\\lim_{x\\to${dir}}${leadTex}$`, why: 'عند اللانهاية الحد الأعلى درجة هو المسيطر.' },
            { t: caseText },
          ],
          final: tex(ans),
        },
        check: { expr: `(${polySym(P)})/(${polySym(Q)})`, dir: s > 0 ? 'oo' : '-oo', value: sympyVal(ans) },
      };
    },
  },

  // نهاية كثير حدود عند −∞ (فخ زوجية الأس)
  'poly-neg-inf': {
    lesson: 'limits-operations',
    title: 'نهاية كثير حدود عند $-\\infty$',
    make(r) {
      const n = r.int(2, 5);
      const C = [r.nz(-5, 5), ...Array.from({ length: n }, () => r.int(-6, 6))];
      const a = C[0];
      const ans = inf(a * (n % 2 === 0 ? 1 : -1));
      const q = `$\\lim_{x\\to-\\infty}\\left(${polyTex(C)}\\right)=$`;
      const wrongs = [
        { v: inf(-ans.sign), why: n % 2 === 0 ? `الأس ${n} زوجي، فـ $x^${n}\\to+\\infty$ عند $-\\infty$؛ ثم انتبه لإشارة المعامل.` : `الأس ${n} فردي، فـ $x^${n}\\to-\\infty$ عند $-\\infty$؛ ثم انتبه لإشارة المعامل.` },
        { v: num(a), why: 'المعامل لا يكون هو النهاية؛ كثير الحدود يسعى إلى $\\pm\\infty$.' },
        { v: num(0), why: 'كثير الحدود غير الثابت لا يسعى إلى الصفر عند اللانهاية.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(1), num(C[C.length - 1])]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$\\lim_{x\\to-\\infty}\\left(${polyTex(C)}\\right)=\\lim_{x\\to-\\infty}${polyTex([a, ...Array(n).fill(0)])}$`, why: 'نهاية كثير الحدود هي نهاية حدّه الأعلى درجة.' },
            { t: `$x^${n}\\to${n % 2 === 0 ? '+' : '-'}\\infty$ لأن الأس ${n % 2 === 0 ? 'زوجي' : 'فردي'}، والضرب بـ $${a}$ يعطي ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: polySym(C), dir: '-oo', value: sympyVal(ans) },
      };
    },
  },

  // الضرب بالمرافق: √(k²x²+px+q) − kx
  'sqrt-conj': {
    lesson: 'limits-operations',
    title: 'عدم تعيين ∞−∞ والمرافق',
    make(r) {
      const k = r.int(1, 3), p = r.nz(-8, 8), qc = r.int(0, 6);
      const ans = num(p, 2 * k);
      const inner = polyTex([k * k, p, qc]);
      const kx = k === 1 ? 'x' : `${k}x`;
      const q = `$\\lim_{x\\to+\\infty}\\left(\\sqrt{${inner}}-${kx}\\right)=$`;
      const wrongs = [
        { v: num(0), why: '$\\infty-\\infty$ ليست صفراً؛ هي حالة عدم تعيين ويجب الضرب بالمرافق.' },
        { v: num(p, k), why: `بعد الضرب بالمرافق يسعى المقام إلى $${2 * k}x$ وليس إلى $${kx}$.` },
        { v: inf(Math.sign(p)), why: 'الفرق بين مقدارين يسعيان إلى $+\\infty$ ليس بالضرورة لانهائياً.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(p), num(1)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$\\sqrt{${inner}}-${kx}=\\dfrac{${polyTex([p, qc])}}{\\sqrt{${inner}}+${kx}}$`, why: 'ضربنا البسط والمقام بالمرافق، فاختفى الحد $x^2$.' },
            { t: `بالقسمة على $x>0$: المقام يسعى إلى $${2 * k}$ والبسط إلى $${p}$`, why: `$\\sqrt{${inner}}=x\\sqrt{${k * k}+\\frac{${p}}{x}+\\frac{${qc}}{x^2}}$ لأن $x>0$.` },
            { t: `النهاية $\\dfrac{${p}}{${2 * k}}$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `sqrt(${polySym([k * k, p, qc])})-(${k})*x`, dir: 'oo', value: sympyVal(ans) },
      };
    },
  },
  // ---------- المتتاليات (الوحدة 1) ----------
  // حدّ من متتالية حسابية معلوم منها حدّان
  'arith-term': {
    lesson: 'seq-general',
    title: 'حدّ من متتالية حسابية',
    make(r) {
      const p = r.int(0, 6), q = p + r.int(2, 5), m = r.int(12, 30);
      const d = r.nz(-7, 7), A = r.int(-20, 25), B = A + (q - p) * d;
      const ans = num(A + (m - p) * d);
      const q1 = `متتالية حسابية فيها $u_{${p}}=${A}$ و $u_{${q}}=${B}$. قيمة $u_{${m}}$ هي:`;
      const wrongs = [
        { v: num(A + (m - p + 1) * d), why: `من $u_{${p}}$ إلى $u_{${m}}$ عدد الخطوات $${m}-${p}=${m - p}$ وليس $${m - p + 1}$.` },
        { v: num(A + m * d), why: `الانطلاق من $u_{${p}}$ وليس من $u_0$: $u_{${m}}=u_{${p}}+(${m}-${p})r$.` },
        { v: num(A - (m - p) * d), why: `انتبه لإشارة الأساس: $r=\\dfrac{u_{${q}}-u_{${p}}}{${q}-${p}}=${d}$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(B + (m - q) * d + d), num(A + (m - p - 1) * d)]);
      return {
        q: q1, ...ch,
        solution: {
          steps: [
            { t: `$u_{${q}}=u_{${p}}+(${q}-${p})r$ إذن $${B}=${A}+${q - p}r$ ومنه $r=${d}$`, why: 'نجد الأساس من الحدّين المعلومين.' },
            { t: `$u_{${m}}=u_{${p}}+(${m}-${p})r=${A}+${m - p}\\times(${d})=${A + (m - p) * d}$`, why: '$u_m=u_p+(m-p)r$' },
          ],
          final: tex(ans),
        },
        check: { expr: `${A}+(${m}-${p})*Rational(${B}-(${A}),${q}-${p})`, value: sympyVal(ans) },
      };
    },
  },

  // مجموع حدود متتالية من متتالية حسابية
  'arith-sum': {
    lesson: 'seq-general',
    title: 'مجموع حدود متتالية حسابية',
    make(r) {
      const a = r.nz(-5, 6), b = r.int(-9, 9);
      const p = r.int(1, 12), q = p + r.int(6, 25);
      const u = (n) => a * n + b, cnt = q - p + 1;
      if (u(p) + u(q) === 0) return TEMPLATES['arith-sum'].make(r); // المجموع صفر يجعل الأخطاء كلها صفراً
      const ans = num(cnt * (u(p) + u(q)), 2);
      const lin = polyTex([a, b]).replace(/x/g, 'n');
      const q1 = `لتكن $u_n=${lin}$. احسب $u_{${p}}+u_{${p + 1}}+\\dots+u_{${q}}$.`;
      const wrongs = [
        { v: num((q - p) * (u(p) + u(q)), 2), why: `عدد الحدود من $u_{${p}}$ إلى $u_{${q}}$ هو $${q}-${p}+1=${cnt}$.` },
        { v: num(cnt * (u(p) + u(q))), why: 'نسيت القسمة على 2 في $S=\\dfrac{n(a+\\ell)}{2}$.' },
        { v: num((q + 1) * (u(0) + u(q)), 2), why: `المجموع يبدأ من $u_{${p}}$ وليس من $u_0$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num((cnt + 1) * (u(p) + u(q)), 2)]);
      return {
        q: q1, ...ch,
        solution: {
          steps: [
            { t: `$u_{n+1}-u_n=${a}$ ثابت، فالمتتالية حسابية أساسها $${a}$.`, why: 'نتأكد من النوع قبل صيغة المجموع.' },
            { t: `عدد الحدود $${q}-${p}+1=${cnt}$، و $u_{${p}}=${u(p)}$، $u_{${q}}=${u(q)}$` },
            { t: `$S=\\dfrac{${cnt}\\,(${u(p)}+${u(q)})}{2}$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `summation(${a}*n+(${b}),(n,${p},${q}))`, value: sympyVal(ans) },
      };
    },
  },

  // مجموع حدود متتالية من متتالية هندسية
  'geom-sum': {
    lesson: 'seq-general',
    title: 'مجموع حدود متتالية هندسية',
    make(r) {
      const qq = r.pick([2, 3, -2, -3]), c = r.pick([1, 2, 3, -1, 5]);
      const p = r.int(0, 3), k = r.int(4, 8), m = p + k - 1;
      const u = (n) => c * qq ** n;
      const S = (first, cnt) => num(first * (1 - qq ** cnt), 1 - qq);
      const ans = S(u(p), k);
      const term = `${c === 1 ? '' : c === -1 ? '-' : c + '\\times'}${qq < 0 ? `(${qq})` : qq}^n`;
      const q1 = `لتكن $u_n=${term}$. احسب $u_{${p}}+u_{${p + 1}}+\\dots+u_{${m}}$.`;
      const wrongs = [
        { v: S(u(p), k - 1), why: `عدد الحدود من $u_{${p}}$ إلى $u_{${m}}$ هو $${m}-${p}+1=${k}$.` },
        { v: S(u(p), k + 1), why: `عدد الحدود $${k}$ وليس $${k + 1}$.` },
        { v: p ? S(c, k) : num(u(p) * (qq ** k - 1), 1 - qq), why: p ? `أول حدّ في المجموع هو $u_{${p}}=${u(p)}$ وليس $u_0$.` : 'انتبه للإشارة: $S=a\\,\\dfrac{1-q^n}{1-q}$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(u(m)), S(u(p), k - 2)]);
      return {
        q: q1, ...ch,
        solution: {
          steps: [
            { t: `$u_{n+1}=${qq < 0 ? `(${qq})` : qq}\\,u_n$: هندسية أساسها $q=${qq}$.` },
            { t: `أول حدّ $u_{${p}}=${u(p)}$ وعدد الحدود $${m}-${p}+1=${k}$`, why: 'نحتاج الحد الأول وعدد الحدود.' },
            { t: `$S=${u(p)}\\times\\dfrac{1-(${qq})^{${k}}}{1-(${qq})}$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `summation(${c}*(${qq})**n,(n,${p},${m}))`, value: sympyVal(ans) },
      };
    },
  },
  // ---------- الاشتقاق (الوحدة 3) ----------
  // f′(a) لكثير حدود من الدرجة الثالثة
  'deriv-poly-at': {
    lesson: 'deriv-usual',
    title: 'العدد المشتق لكثير حدود',
    make(r) {
      const C = [r.nz(-4, 4), r.int(-6, 6), r.int(-8, 8), r.int(-9, 9)];
      const a = r.nz(-3, 3);
      const P = (x) => C[0] * x ** 3 + C[1] * x ** 2 + C[2] * x + C[3];
      const dP = (x) => 3 * C[0] * x ** 2 + 2 * C[1] * x + C[2];
      const ans = num(dP(a));
      const q = `$f(x)=${polyTex(C)}$. احسب $f^\\prime(${a})$.`;
      const wrongs = [
        { v: num(P(a)), why: 'حسبت $f(' + a + ')$ وليس $f^\\prime(' + a + ')$: اشتق أولاً ثم عوّض.' },
        { v: num(C[0] * a ** 2 + C[1] * a + C[2]), why: 'نسيت ضرب كل حد بأسه: $(x^n)^\\prime=nx^{n-1}$.' },
        { v: num(dP(-a)), why: `انتبه للإشارة عند التعويض بـ $x=${a}$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(dP(a) + C[3]), num(-dP(a))]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$f^\\prime(x)=${polyTex([3 * C[0], 2 * C[1], C[2]])}$`, why: 'نشتق حداً حداً، والثابت مشتقه $0$.' },
            { t: `$f^\\prime(${a})=${3 * C[0]}\\times(${a})^2${2 * C[1] < 0 ? '-' : '+'}${Math.abs(2 * C[1])}\\times(${a})${C[2] < 0 ? '-' : '+'}${Math.abs(C[2])}$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `diff(${polySym(C)},x).subs(x,${a})`, value: sympyVal(ans) },
      };
    },
  },

  // f′(a) لتابع كسري (px+q)/(rx+s)
  'deriv-quot-at': {
    lesson: 'deriv-usual',
    title: 'مشتق خارج قسمة',
    make(r) {
      let p, qq, rr, s;
      do { p = r.nz(-5, 5); qq = r.int(-6, 6); rr = r.nz(-3, 3); s = r.int(-6, 6); } while (p * s - qq * rr === 0);
      let a; do { a = r.int(-3, 3); } while (rr * a + s === 0);
      const den = rr * a + s, det = p * s - qq * rr;
      const ans = num(det, den * den);
      const q = `$f(x)=\\dfrac{${polyTex([p, qq])}}{${polyTex([rr, s])}}$. احسب $f^\\prime(${a})$.`;
      const wrongs = [
        { v: num(-det, den * den), why: 'ترتيب البسط في القاعدة: $u^\\prime v-uv^\\prime$، وليس $uv^\\prime-u^\\prime v$.' },
        { v: num(p, rr), why: 'لا نشتق البسط والمقام كلاً على حدة: $\\left(\\frac uv\\right)^\\prime\\ne\\frac{u^\\prime}{v^\\prime}$.' },
        { v: num(det, den), why: 'نسيت تربيع المقام: $\\left(\\frac uv\\right)^\\prime=\\frac{u^\\prime v-uv^\\prime}{v^2}$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(det), num(1, den * den)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$f^\\prime(x)=\\dfrac{${p}(${polyTex([rr, s])})-(${polyTex([p, qq])})\\times${rr < 0 ? `(${rr})` : rr}}{(${polyTex([rr, s])})^2}=\\dfrac{${det}}{(${polyTex([rr, s])})^2}$`, why: '$\\left(\\frac uv\\right)^\\prime=\\frac{u^\\prime v-uv^\\prime}{v^2}$، وحدود $x$ في البسط تختصر.' },
            { t: `عند $x=${a}$: المقام $(${den})^2=${den * den}$، إذن $f^\\prime(${a})$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `diff((${p}*x+(${qq}))/((${rr})*x+(${s})),x).subs(x,${a})`, value: sympyVal(ans) },
      };
    },
  },

  // الترتيب عند المبدأ لمماس قطع مكافئ
  'tangent-intercept': {
    lesson: 'deriv-review',
    title: 'معادلة المماس',
    make(r) {
      const al = r.nz(-3, 3), be = r.int(-5, 5), ga = r.int(-6, 6), x0 = r.nz(-3, 3);
      const f0 = al * x0 * x0 + be * x0 + ga, d0 = 2 * al * x0 + be;
      const ans = num(f0 - d0 * x0);
      const q = `مماس الخط البياني لـ $f(x)=${polyTex([al, be, ga])}$ في النقطة ذات الفاصلة $${x0}$ معادلته $y=mx+p$. ما قيمة $p$؟`;
      const wrongs = [
        { v: num(f0), why: `$f(${x0})$ هي ترتيب نقطة التماس، و $p$ هو ترتيب نقطة تقاطع المماس مع محور التراتيب.` },
        { v: num(f0 + d0 * x0), why: 'خطأ إشارة: $y=f^\\prime(a)(x-a)+f(a)$ يعطي $p=f(a)-a\\,f^\\prime(a)$.' },
        { v: num(d0), why: `$f^\\prime(${x0})$ هو الميل $m$، وليس $p$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(ga), num(-f0)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$f(${x0})=${f0}$ و $f^\\prime(x)=${polyTex([2 * al, be])}$ فـ $f^\\prime(${x0})=${d0}$` },
            { t: `$y=${d0}(x${x0 < 0 ? '+' : '-'}${Math.abs(x0)})${f0 < 0 ? '-' : '+'}${Math.abs(f0)}$`, why: 'معادلة المماس $y=f^\\prime(a)(x-a)+f(a)$.' },
            { t: `بالنشر: $p=${f0}-(${d0})\\times(${x0})$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `((${polySym([al, be, ga])})-diff(${polySym([al, be, ga])},x)*x).subs(x,${x0})`, value: sympyVal(ans) },
      };
    },
  },

  // وسيط ليكون للتابع قيمة حدّية عند نقطة معلومة
  'extremum-param': {
    lesson: 'deriv-applications',
    title: 'قيمة حدّية عند نقطة',
    make(r) {
      let k, a; do { k = r.int(-4, 4); a = r.pick([-2, -1, 1, 2]); } while (k === -3 * a);
      const m = -3 * a * a - 2 * k * a;
      const ans = num(m);
      const kx = k === 0 ? '' : `${k < 0 ? '-' : '+'}${Math.abs(k) === 1 ? '' : Math.abs(k)}x^2`;
      const q = `$f(x)=x^3${kx}+mx$. ما قيمة $m$ التي تجعل للتابع $f$ قيمة حدّية محلياً عند $x=${a}$؟`;
      const wrongs = [
        { v: num(-m), why: `انتبه للإشارة عند حل $f^\\prime(${a})=0$.` },
        { v: num(-(a * a + k * a)), why: `ساويت $f(${a})$ بالصفر؛ الشرط هو $f^\\prime(${a})=0$.` },
        { v: num(-3 * a * a - k * a), why: 'مشتق $kx^2$ هو $2kx$ وليس $kx$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(m + 1), num(3 * a * a)]);
      const b = (-2 * k) / 3 - a;
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$f^\\prime(x)=3x^2${k === 0 ? '' : `${2 * k < 0 ? '-' : '+'}${Math.abs(2 * k)}x`}+m$`, why: 'شرط لازم للقيمة الحدّية عند $a$: $f^\\prime(a)=0$.' },
            { t: `$f^\\prime(${a})=${3 * a * a}${2 * k * a < 0 ? '-' : '+'}${Math.abs(2 * k * a)}+m=0$، إذن $m=${m}$` },
            { t: `تحقّق: الجذر الآخر لـ $f^\\prime$ هو $${fmtFrac(b)}\\ne${a}$، فـ $f^\\prime$ يغيّر إشارته عند $${a}$، والقيمة حدّية فعلاً.` },
          ],
          final: tex(ans),
        },
        check: { expr: `solve(diff(x**3+(${k})*x**2+M*x,x).subs(x,${a}),M)[0]`, value: sympyVal(ans) },
      };
    },
  },
  // مشتق (ax+b)^n عند نقطة: قاعدة التابع المركّب
  'chain-power-at': {
    lesson: 'deriv-composite',
    title: 'مشتق تابع مركّب',
    make(r) {
      let a, b, n, x0, v;
      do { a = r.nz(-3, 3); b = r.int(-4, 4); n = r.int(2, 5); x0 = r.int(-2, 2); v = a * x0 + b; } while (v === 0 || Math.abs(a) === 1 && Math.abs(v) === 1 || Math.abs(n * a * v ** (n - 1)) > 5000);
      const ans = num(n * a * v ** (n - 1));
      const inner = polyTex([a, b]);
      const q = `$f(x)=\\left(${inner}\\right)^{${n}}$. احسب $f^\\prime(${x0})$.`;
      const wrongs = [
        { v: num(n * v ** (n - 1)), why: `نسيت الضرب بمشتق التابع الداخلي $u^\\prime=${a}$.` },
        { v: num(n * a * v ** n), why: 'الأس ينقص واحداً: $(u^n)^\\prime=nu^{n-1}u^\\prime$.' },
        { v: num(v ** n), why: `هذه $f(${x0})$ وليست $f^\\prime(${x0})$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(a * v ** (n - 1)), num(-n * a * v ** (n - 1))]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$f^\\prime(x)=${n}\\left(${inner}\\right)^{${n - 1}}\\times${a < 0 ? `(${a})` : a}$`, why: '$(u^n)^\\prime=n\\,u^{n-1}\\,u^\\prime$ مع $u=' + inner + '$.' },
            { t: `عند $x=${x0}$: $u=${v}$، إذن $f^\\prime(${x0})=${n}\\times(${v})^{${n - 1}}\\times${a < 0 ? `(${a})` : a}$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `diff(((${a})*x+(${b}))**${n},x).subs(x,${x0})`, value: sympyVal(ans) },
      };
    },
  },

  // ---------- نهاية متتالية (الوحدة 4) ----------
  // نهاية متتالية كسرية u_n = P(n)/Q(n)
  'seq-rational-lim': {
    lesson: 'seqlim-theorems',
    title: 'نهاية متتالية كسرية',
    make(r) {
      const p = r.int(1, 2), m = r.int(1, 2);
      const P = [r.nz(-6, 6), ...Array.from({ length: p }, () => r.int(-7, 7))];
      const Q = [r.nz(1, 5), ...Array.from({ length: m }, () => r.int(0, 7))];
      if (Q[Q.length - 1] === 0) Q[Q.length - 1] = r.nz(1, 6);
      const a = P[0], c = Q[0];
      let ans, caseText;
      if (p < m) { ans = num(0); caseText = 'درجة البسط أصغر: النهاية $0$.'; }
      else if (p === m) { ans = num(a, c); caseText = 'الدرجتان متساويتان: النهاية خارج قسمة المعاملين المسيطرين.'; }
      else { ans = inf(Math.sign(a * c)); caseText = `درجة البسط أكبر: $u_n$ يشبه $\\frac{${a}}{${c}}n$، فالنهاية ${tex(ans)}.`; }
      const T = (co) => polyTex(co).replace(/x/g, 'n');
      const q = `$\\lim\\limits_{n\\to\\infty}\\dfrac{${T(P)}}{${T(Q)}}=$`;
      const wrongs = [];
      if (p !== m) wrongs.push({ v: num(a, c), why: 'قارن الدرجتين أولاً قبل قسمة المعاملين.' });
      if (ans.kind !== 'num' || ans.n !== 0) wrongs.push({ v: num(0), why: 'النهاية $0$ فقط إذا كانت درجة البسط أصغر.' });
      if (ans.kind === 'inf') wrongs.push({ v: inf(-ans.sign), why: 'راجع الإشارة: إشارة $\\frac{a}{c}$ تحدد الجهة.' });
      wrongs.push({ v: num(P[P.length - 1], Q[Q.length - 1]), why: 'الحدود الثابتة لا تسيطر عندما يكبر $n$.' });
      const ch = buildChoices(r, ans, wrongs, [inf(1), inf(-1), num(1)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$u_n=f(n)$ مع $f(x)=\\dfrac{${polyTex(P)}}{${polyTex(Q)}}$، فنهايتها نهاية $f$ عند $+\\infty$.`, why: 'مبرهنة $u_n=f(n)$.' },
            { t: caseText },
          ],
          final: tex(ans),
        },
        check: { expr: `(${polySym(P)})/(${polySym(Q)})`, dir: 'oo', value: sympyVal(ans) },
      };
    },
  },

  // نهاية A·q^n + B
  'seq-geom-lim': {
    lesson: 'seqlim-review',
    title: 'نهاية متتالية من النمط A·qⁿ + B',
    make(r) {
      const [qn, qd] = r.pick([[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [4, 5], [3, 2], [2, 1], [5, 4], [4, 3], [5, 2], [3, 1]]);
      const A = r.nz(-5, 5), B = r.int(-6, 6);
      const small = qn < qd;
      const ans = small ? num(B) : inf(Math.sign(A));
      const qT = qd === 1 ? String(qn) : `\\left(\\frac{${qn}}{${qd}}\\right)`;
      const At = A === 1 ? '' : A === -1 ? '-' : `${A}\\times`;
      const Bt = B === 0 ? '' : B > 0 ? `+${B}` : String(B);
      const q = `$\\lim\\limits_{n\\to\\infty}\\left(${At}${qT}^n${Bt}\\right)=$`;
      const wrongs = [
        { v: num(A + B), why: 'القوى $q^n$ لا تسعى إلى $1$ إلا إذا كان $q=1$.' },
        small ? { v: inf(Math.sign(A)), why: `$0<\\frac{${qn}}{${qd}}<1$، فالقوى تصغر نحو $0$.` } : { v: num(B), why: `$\\frac{${qn}}{${qd}}>1$، فالقوى تكبر نحو $+\\infty$.` },
        small ? { v: num(A), why: 'الحد $q^n$ هو الذي يسعى إلى $0$، فيبقى $B$.' } : { v: inf(-Math.sign(A)), why: 'الإشارة من إشارة المعامل $A$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(0), inf(1), inf(-1)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$q=${qd === 1 ? qn : `\\frac{${qn}}{${qd}}`}$ ${small ? 'و $-1<q<1$، إذن $q^n\\to0$.' : 'و $q>1$، إذن $q^n\\to+\\infty$.'}`, why: 'مبرهنة المتتالية الهندسية.' },
            { t: small ? `النهاية $${A}\\times0${Bt}=${B}$.` : `الضرب بـ $${A}$ ${A > 0 ? 'يحافظ على' : 'يقلب'} الإشارة، وإضافة عدد ثابت لا تغيّر النهاية اللانهائية.` },
          ],
          final: tex(ans),
        },
        check: { expr: `(${A})*(Rational(${qn},${qd}))**x+(${B})`, dir: 'oo', value: sympyVal(ans) },
      };
    },
  },

  // مجموع سلسلة هندسية: lim (a + aq + … + aqⁿ)
  'geom-series-lim': {
    lesson: 'seqlim-review',
    title: 'نهاية مجموع حدود هندسية',
    make(r) {
      const [qn, qd] = r.pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [-1, 2], [-1, 3], [-2, 3], [1, 5], [2, 5]]);
      const a = r.pick([1, 2, 3, 4, 5, 6, -2, -3]);
      const ans = num(a * qd, qd - qn);
      const qT = `\\left(${qn < 0 ? '-' : ''}\\frac{${Math.abs(qn)}}{${qd}}\\right)`;
      const inner = `1+${qT}+${qT}^2+\\cdots+${qT}^n`;
      const q = `$\\lim\\limits_{n\\to\\infty}${a === 1 ? `\\left(${inner}\\right)` : `${a}\\left(${inner}\\right)`}=$`;
      const wrongs = [
        { v: num(a * qd, qd + qn), why: 'المجموع $a\\,\\dfrac{1-q^{n+1}}{1-q}\\to\\dfrac{a}{1-q}$ وليس $\\dfrac{a}{1+q}$.' },
        { v: num(a * qn, qd - qn), why: 'المجموع يبدأ من $a$ (أي $q^0$)، لا من $aq$.' },
        { v: num(a), why: 'الحدود تصغر لكنها تضيف شيئاً: المجموع ليس الحد الأول وحده.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [inf(1), num(a * qd, qd)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `مجموع $n+1$ حداً من متتالية هندسية حدها الأول $${a}$ وأساسها $q=${qn < 0 ? '-' : ''}\\frac{${Math.abs(qn)}}{${qd}}$: $S_n=${a}\\times\\dfrac{1-q^{n+1}}{1-q}$.` },
            { t: '$-1<q<1$، إذن $q^{n+1}\\to0$ و $S_n\\to\\dfrac{a}{1-q}$.' },
            { t: `$\\dfrac{${a}}{1-(${qn < 0 ? '-' : ''}\\frac{${Math.abs(qn)}}{${qd}})}$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `summation(${a}*(Rational(${qn},${qd}))**n,(n,0,oo))`, value: sympyVal(ans) },
      };
    },
  },

  // نهاية u_{n+1} = a·u_n + b مع |a| < 1
  'affine-rec-lim': {
    lesson: 'seqlim-monotone',
    title: 'نهاية متتالية u(n+1) = a·u(n) + b',
    make(r) {
      const [an, ad] = r.pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [-1, 2], [-1, 3], [2, 5]]);
      let b = r.nz(-6, 6);
      const u0 = r.int(-4, 8);
      const ans = num(b * ad, ad - an);
      if (ans.n === u0 * ans.d) b += b > 0 ? 1 : -1; // كي لا تكون المتتالية ثابتة
      const res = num(b * ad, ad - an);
      const aT = `${an < 0 ? '-' : ''}\\frac{${Math.abs(an)}}{${ad}}`;
      const q = `$u_0=${u0}$ و $u_{n+1}=${aT}u_n${b > 0 ? '+' : ''}${b}$. هذه المتتالية متقاربة؛ ما نهايتها؟`;
      const wrongs = [
        { v: num(b * ad, ad + an), why: 'حلّ $\\ell=a\\ell+b$ يعطي $\\ell=\\dfrac{b}{1-a}$، وليس $\\dfrac{b}{1+a}$.' },
        { v: num(b), why: 'النهاية ليست $b$: الحد $a\\,u_n$ لا يتلاشى إلا إذا كانت $u_n\\to0$.' },
        { v: num(u0), why: 'النهاية لا تتعلق بالحد الأول هنا: كل الحدود تقترب من الحل نفسه.' },
      ];
      const ch = buildChoices(r, res, wrongs, [num(0), num(-b * ad, ad - an)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: '$f(x)=ax+b$ مستمر، فالنهاية $\\ell$ تحقق $\\ell=f(\\ell)$.', why: 'نتيجة مبرهنة $u_{n+1}=f(u_n)$.' },
            { t: `$\\ell=${aT}\\ell${b > 0 ? '+' : ''}${b}\\iff\\ell\\left(1-(${aT})\\right)=${b}$` },
            { t: `$\\ell=${tex(res).replace(/\$/g, '')}$` },
          ],
          final: tex(res),
        },
        check: { expr: `solve(M-(Rational(${an},${ad})*M+(${b})),M)[0]`, value: sympyVal(res) },
      };
    },
  },

  // متتاليتان متجاورتان بمقدار ثابت: (p+1)tₙ + p(q+1)sₙ ثابت
  'adjacent-invariant-lim': {
    lesson: 'seqlim-adjacent',
    title: 'النهاية المشتركة لمتتاليتين متجاورتين',
    make(r) {
      const p = r.int(1, 2), q = r.int(p + 1, 4);
      const t0 = r.int(0, 4), s0 = t0 + r.int(3, 12);
      const al = p + 1, be = p * (q + 1);
      const K = al * t0 + be * s0;
      const ans = num(K, al + be);
      const fr = (k) => (k === 1 ? '' : `${k}`);
      const q1 = `$t_0=${t0}$، $s_0=${s0}$، $t_{n+1}=\\dfrac{t_n+${fr(p)}s_n}{${p + 1}}$، $s_{n+1}=\\dfrac{t_n+${fr(q)}s_n}{${q + 1}}$. المتتاليتان متجاورتان، والمقدار $${al}t_n+${be}s_n$ ثابت. ما نهايتهما المشتركة؟`;
      const wrongs = [
        { v: num(t0 + s0, 2), why: 'النهاية ليست منتصف $[t_0,s_0]$: الوزنان في المقدار الثابت غير متساويين.' },
        { v: num(K, 1), why: `المقدار الثابت هو $${al}\\ell+${be}\\ell=${al + be}\\ell$، فيجب القسمة على $${al + be}$.` },
        { v: num(al * s0 + be * t0, al + be), why: 'بدّلت الوزنين: المعامل $' + al + '$ لـ $t_n$ و $' + be + '$ لـ $s_n$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(s0), num(t0)]);
      return {
        q: q1, ...ch,
        solution: {
          steps: [
            { t: `المقدار ثابت، فهو يساوي قيمته الابتدائية: $${al}\\times${t0}+${be}\\times${s0}=${K}$.` },
            { t: `بأخذ النهاية (النهاية المشتركة $\\ell$): $${al}\\ell+${be}\\ell=${K}$، أي $${al + be}\\ell=${K}$.`, why: 'المتجاورتان لهما النهاية نفسها.' },
            { t: `$\\ell=\\dfrac{${K}}{${al + be}}$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `solve([M/${p + 1}+x/${q + 1}-M, M+x-1],[M,x])[M]*${t0}+solve([M/${p + 1}+x/${q + 1}-M, M+x-1],[M,x])[x]*${s0}`, value: sympyVal(ans) },
      };
    },
  },

  // ---------- التابع اللوغاريتمي (الوحدة 5) ----------
  // ln(ax + b) = ln(cx + d)
  'ln-eq-linear': {
    lesson: 'ln-def',
    title: 'معادلة لوغاريتمية من النمط ln(ax+b) = ln(cx+d)',
    make(r) {
      let a, c;
      do { a = r.nz(-4, 5); c = r.nz(-4, 5); } while (a === c);
      const x0 = r.int(-3, 6), v = r.int(1, 9);
      const b = v - a * x0, d = v - c * x0;
      const L = polyTex([a, b]), R = polyTex([c, d]);
      const q = `حلّ المعادلة $\\ln(${L})=\\ln(${R})$.`;
      const ans = num(x0);
      const wrongs = [
        { v: num(-x0 || 1), why: 'راجع نقل الحدود: الإشارة انقلبت.' },
        { v: num(v), why: `هذه قيمة ما داخل $\\ln$ عند الحل، لا الحل نفسه.` },
        { v: num(d + b, a - c), why: 'عند نقل الحد الثابت إلى الطرف الآخر تتغيّر إشارته.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(x0 + 1), num(x0 - 1)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `نشترط $${L}>0$ (ويكفي شرط أحد الطرفين في المساواة).`, why: '$\\ln A=\\ln B\\iff A=B$ مع $A>0$.' },
            { t: `$${L}=${R}\\iff ${a - c === 1 ? '' : a - c === -1 ? '-' : a - c}x=${d - b}$، إذن $x=${x0}$.` },
            { t: `التحقق: عند $x=${x0}$ يساوي كل طرف $${v}>0$، فالحل مقبول.` },
          ],
          final: tex(ans),
        },
        check: { expr: `solve(Eq((${a})*x+(${b}),(${c})*x+(${d})),x)[0]`, value: sympyVal(ans) },
      };
    },
  },

  // ln x + ln(x + a) = ln b
  'ln-eq-sum': {
    lesson: 'ln-product',
    title: 'معادلة ln x + ln(x + a) = ln b',
    make(r) {
      let rt, a;
      do { rt = r.int(1, 7); a = r.int(-5, 6); } while (a === 0 || rt + a <= 0);
      const b = rt * (rt + a), other = -(rt + a);
      const inner = a > 0 ? `x+${a}` : `x${a}`;
      const q = `حلّ المعادلة $\\ln x+\\ln(${inner})=\\ln${b}$.`;
      const ans = num(rt);
      const wrongs = [
        { v: num(other), why: `هذا جذر المعادلة التربيعية، لكنه سالب فيجعل $\\ln x$ غير معرّف.` },
        { v: num(b - a), why: '$\\ln x+\\ln(x+a)=\\ln\\left(x(x+a)\\right)$، لا $\\ln(x+x+a)$.' },
        { v: num(rt + a), why: `هذه قيمة $x${a > 0 ? '+' : ''}${a}$ عند الحل.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(rt + 1), num(b)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `مجموعة التعريف: $x>0$ و $${inner}>0$، أي $x>${Math.max(0, -a)}$.` },
            { t: `$\\ln\\left(x(${inner})\\right)=\\ln${b}\\iff x^2${a > 0 ? '+' : ''}${a === 1 ? '' : a === -1 ? '-' : a}x-${b}=0\\iff(x-${rt})(x${other < 0 ? '+' : '-'}${Math.abs(other)})=0$`, why: '$\\ln a+\\ln b=\\ln(ab)$ للأعداد الموجبة.' },
            { t: `الجذر $${other}$ مرفوض لأنه سالب، والحل $x=${rt}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `Max(*solve(x**2+(${a})*x-(${b}),x))`, value: sympyVal(ans) },
      };
    },
  },

  // أصغر n يحقق qⁿ < 10⁻ᵏ
  'ln-power-n': {
    lesson: 'ln-product',
    title: 'إسقاط الأسّ باللوغاريتم',
    make(r) {
      const [p, qd] = r.pick([[1, 2], [2, 3], [3, 4], [4, 5], [9, 10], [1, 3], [2, 5]]);
      const k = r.int(2, 3);
      const exact = (k * Math.log(10)) / -Math.log(p / qd);
      const n0 = Math.floor(exact) + 1;
      const q = `ما أصغر عدد طبيعي $n$ يحقق $\\left(\\frac{${p}}{${qd}}\\right)^n<10^{-${k}}$؟`;
      const ans = num(n0);
      const wrongs = [
        { v: num(Math.floor(exact)), why: `$n>${exact.toFixed(2)}$ يعني أصغر عدد صحيح **أكبر** من هذا العدد.` },
        { v: num(k), why: 'الأسّ لا ينتقل كما هو: نحتاج $n\\ln q<-k\\ln10$.' },
        { v: num(n0 + 1), why: `جرّب $n=${n0}$: يحقق المتراجحة أيضاً.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(n0 + 2), num(n0 - 2)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `نأخذ $\\ln$ (متزايد): $n\\ln\\frac{${p}}{${qd}}<-${k}\\ln10$.` },
            { t: `$\\ln\\frac{${p}}{${qd}}<0$، فينقلب الاتجاه عند القسمة: $n>\\dfrac{-${k}\\ln10}{\\ln\\frac{${p}}{${qd}}}\\approx${exact.toFixed(2)}$.`, why: 'القسمة على عدد سالب تقلب المتراجحة.' },
            { t: `أصغر عدد طبيعي: $n=${n0}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `floor(-${k}*log(10)/log(Rational(${p},${qd})))+1`, value: sympyVal(ans) },
      };
    },
  },

  // f′(x₀) لـ f(x) = ln(ax² + bx + c)
  'ln-deriv-at': {
    lesson: 'ln-composite',
    title: 'مشتق ln(u) عند نقطة',
    make(r) {
      let a, b, c, x0, u;
      do { a = r.int(1, 3); b = r.int(-5, 5); c = r.int(1, 8); x0 = r.int(-3, 3); u = a * x0 * x0 + b * x0 + c; } while (u <= 0 || 2 * a * x0 + b === 0);
      const du = 2 * a * x0 + b;
      const P = polyTex([a, b, c]);
      const q = `$f(x)=\\ln(${P})$. احسب $f^\\prime(${x0})$.`;
      const ans = num(du, u);
      const wrongs = [
        { v: num(1, u), why: `نسيت ضرب $\\frac1u$ بـ $u^\\prime$: $\\left(\\ln u\\right)^\\prime=\\frac{u^\\prime}{u}$.` },
        { v: num(u, du), why: 'قلبت الكسر: البسط هو $u^\\prime$.' },
        { v: num(du), why: 'نسيت القسمة على $u$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(-du, u), num(du, u + 1)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$f^\\prime(x)=\\dfrac{u^\\prime(x)}{u(x)}=\\dfrac{${polyTex([2 * a, b])}}{${P}}$`, why: '$u>0$ في جوار النقطة.' },
            { t: `عند $x=${x0}$: $u=${u}$ و $u^\\prime=${du}$، إذن $f^\\prime(${x0})=\\dfrac{${du}}{${u}}$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `diff(log((${a})*x**2+(${b})*x+(${c})),x).subs(x,${x0})`, value: sympyVal(ans) },
      };
    },
  },

  // lim ln(1 + ax)/(bx) عند 0
  'ln-limit-ratio': {
    lesson: 'ln-limits',
    title: 'نهاية من النمط ln(1 + ax)/(bx)',
    make(r) {
      const a = r.nz(-6, 6), b = r.nz(1, 6);
      const ans = num(a, b);
      const aT = a === 1 ? '' : a === -1 ? '-' : a, bT = b === 1 ? '' : b;
      const q = `$\\lim\\limits_{x\\to0}\\dfrac{\\ln(1${a > 0 ? '+' : ''}${aT}x)}{${bT}x}=$`;
      const wrongs = [
        { v: num(1, b), why: `مع $u=${aT}x$ يظهر العامل $${a}$: $\\dfrac{\\ln(1+u)}{u}\\times\\dfrac{${a}}{${b}}$.` },
        { v: num(b, a), why: 'قلبت النسبة.' },
        { v: num(1), why: `$\\frac{\\ln(1+x)}{x}\\to1$، لكن هنا المعاملان $${a}$ و $${b}$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(0), inf(1)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `نكتب $\\dfrac{\\ln(1${a > 0 ? '+' : ''}${aT}x)}{${bT}x}=\\dfrac{${a}}{${b}}\\times\\dfrac{\\ln(1+u)}{u}$ مع $u=${aT}x\\to0$.` },
            { t: `$\\dfrac{\\ln(1+u)}{u}\\to1$، فالنهاية $\\dfrac{${a}}{${b}}$ = ${tex(ans)}`, why: 'النهاية المرجعية $\\lim_{u\\to0}\\frac{\\ln(1+u)}{u}=1$.' },
          ],
          final: tex(ans),
        },
        check: { expr: `limit(log(1+(${a})*x)/((${b})*x),x,0)`, value: sympyVal(ans) },
      };
    },
  },

  // ---------- التابع الأسّي (الوحدة 6) ----------
  // e^{ax+b} = e^{cx+d}
  'exp-eq-linear': {
    lesson: 'exp-def',
    title: 'معادلة أسّية من النمط e^(ax+b) = e^(cx+d)',
    make(r) {
      let a, c, b, d, x0;
      do { a = r.nz(-4, 5); c = r.nz(-4, 5); } while (a === c);
      x0 = r.int(-4, 5); b = r.int(-6, 6); d = (a - c) * x0 + b;
      const L = polyTex([a, b]), R = polyTex([c, d]);
      const q = `حلّ المعادلة $e^{${L}}=e^{${R}}$.`;
      const ans = num(x0);
      const wrongs = [
        { v: num(d + b, a - c), why: 'عند نقل الحد الثابت تتغيّر إشارته.' },
        { v: num(-x0 || 2), why: 'راجع الإشارة عند القسمة.' },
        { v: num(d - b, a + c), why: `الأسّان متساويان: $${L}=${R}$، فنطرح $${c === 1 ? '' : c === -1 ? '-' : c}x$ من الطرفين.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(x0 + 1), num(x0 - 1)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$\\exp$ متزايد تماماً، فالمعادلة تكافئ $${L}=${R}$.`, why: '$e^u=e^v\\iff u=v$.' },
            { t: `$${a - c === 1 ? '' : a - c === -1 ? '-' : a - c}x=${d - b}$، إذن $x=${x0}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `solve(Eq((${a})*x+(${b}),(${c})*x+(${d})),x)[0]`, value: sympyVal(ans) },
      };
    },
  },

  // f′(x₀) لـ (ax+b)e^{k(x-x₀)}
  'exp-deriv-at': {
    lesson: 'exp-study',
    title: 'مشتق جداء بتابع أسّي عند نقطة',
    make(r) {
      const a = r.nz(-4, 4), b = r.int(-5, 5), k = r.nz(-3, 3), x0 = r.int(-2, 2);
      const val = a + k * (a * x0 + b);
      const P = polyTex([a, b]);
      const kx = polyTex([k, -k * x0]);
      const q = `$f(x)=(${P})e^{${kx}}$. احسب $f^\\prime(${x0})$.`;
      const ans = num(val);
      const wrongs = [
        { v: num(a), why: 'نسيت الحد $u\\,v^\\prime$ في مشتق الجداء.' },
        { v: num(k * (a * x0 + b)), why: 'نسيت الحد $u^\\prime v$.' },
        { v: num(a + a * x0 + b), why: `مشتق $e^{${kx}}$ هو $${k}e^{${kx}}$، لا $e^{${kx}}$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(val + 1), num(-val || 3)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$f^\\prime(x)=${a}e^{${kx}}+(${P})\\times${k < 0 ? `(${k})` : k}e^{${kx}}$`, why: '$(uv)^\\prime=u^\\prime v+uv^\\prime$ و $\\left(e^w\\right)^\\prime=w^\\prime e^w$.' },
            { t: `عند $x=${x0}$: الأسّ $0$ فـ $e^0=1$، و $f^\\prime(${x0})=${a}+${k < 0 ? `(${k})` : k}\\times(${a * x0 + b})$ = ${tex(ans)}` },
          ],
          final: tex(ans),
        },
        check: { expr: `diff(((${a})*x+(${b}))*exp((${k})*(x-(${x0}))),x).subs(x,${x0})`, value: sympyVal(ans) },
      };
    },
  },

  // lim (e^{ax} − 1)/(bx) عند 0
  'exp-limit-ratio': {
    lesson: 'exp-limits',
    title: 'نهاية من النمط (e^(ax) − 1)/(bx)',
    make(r) {
      const a = r.nz(-5, 6), b = r.nz(1, 6);
      const ans = num(a, b);
      const aT = a === 1 ? '' : a === -1 ? '-' : a, bT = b === 1 ? '' : b;
      const q = `$\\lim\\limits_{x\\to0}\\dfrac{e^{${aT}x}-1}{${bT}x}=$`;
      const wrongs = [
        { v: num(1, b), why: `مع $u=${aT}x$ يظهر العامل $${a}$.` },
        { v: num(b, a), why: 'قلبت النسبة.' },
        { v: num(0), why: '$\\frac00$ حالة عدم تعيين، ليست $0$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(1), inf(1)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$\\dfrac{e^{${aT}x}-1}{${bT}x}=\\dfrac{${a}}{${b}}\\times\\dfrac{e^u-1}{u}$ مع $u=${aT}x\\to0$.` },
            { t: `$\\dfrac{e^u-1}{u}\\to1$، فالنهاية $\\dfrac{${a}}{${b}}$ = ${tex(ans)}`, why: 'العدد المشتق لـ $\\exp$ عند $0$.' },
          ],
          final: tex(ans),
        },
        check: { expr: `limit((exp((${a})*x)-1)/((${b})*x),x,0)`, value: sympyVal(ans) },
      };
    },
  },

  // (m^s)^{px+q} = (m^t)^{rx+u}
  'pow-eq-base': {
    lesson: 'exp-ax',
    title: 'معادلة أسّية بأساسين من عائلة واحدة',
    make(r) {
      const [m, s, t] = r.pick([[2, 2, 3], [2, 1, 2], [3, 1, 2], [2, 3, 2], [5, 1, 2], [3, 2, 1], [2, 2, 1]]);
      let p, q, rr, u, x0;
      do { p = r.nz(-3, 3); rr = r.nz(-3, 3); x0 = r.int(-3, 4); q = r.int(-4, 4); } while (s * p === t * rr || (s * (p * x0 + q) - t * rr * x0) % t !== 0);
      u = (s * (p * x0 + q) - t * rr * x0) / t;
      const A = m ** s, B = m ** t;
      const q1 = `حلّ المعادلة $${A}^{${polyTex([p, q])}}=${B}^{${polyTex([rr, u])}}$.`;
      const ans = num(x0);
      const wrongs = [
        { v: num(u - q, p - rr), why: `لا نساوي الأسّين مباشرة: الأساسان $${A}$ و $${B}$ مختلفان. نكتبهما بدلالة $${m}$ أولاً.` },
        { v: num(-x0 || 1), why: 'راجع الإشارات.' },
        { v: num(x0 + 1), why: 'تحقّق بالتعويض.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(x0 - 1), num(x0 + 2)]);
      return {
        q: q1, ...ch,
        solution: {
          steps: [
            { t: `$${A}=${m}^{${s}}$ و $${B}=${m}^{${t}}$، فالمعادلة $${m}^{${s}(${polyTex([p, q])})}=${m}^{${t}(${polyTex([rr, u])})}$.`, why: '$(a^u)^v=a^{uv}$.' },
            { t: `$\\exp_{${m}}$ متزايد تماماً: $${s}(${polyTex([p, q])})=${t}(${polyTex([rr, u])})$، إذن $x=${x0}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `solve(Eq((${s})*((${p})*x+(${q})),(${t})*((${rr})*x+(${u}))),x)[0]`, value: sympyVal(ans) },
      };
    },
  },

  // y′ = ay + b مع f(0) = y₀: أوجد k
  'diffeq-affine-k': {
    lesson: 'diff-eq',
    title: 'الحل الخاص لمعادلة y′ = ay + b',
    make(r) {
      const a = r.nz(-4, 4), b = r.int(-8, 8), y0 = r.int(-5, 5);
      const c = num(-b, a), k = num(y0 * a + b, a);
      const aT = a === 1 ? '' : a === -1 ? '-' : a;
      const q = `حلول $y^\\prime=${aT}y${b > 0 ? '+' : ''}${b === 0 ? '' : b}$ هي $f(x)=ke^{${aT}x}+c$. إذا كان $f(0)=${y0}$، فما قيمة $k$؟`;
      const wrongs = [
        { v: num(y0), why: `$f(0)=k+c$، فيجب طرح $c=-\\frac ba$.` },
        { v: num(y0 * a - b, a), why: 'انتبه لإشارة $c=-\\frac ba$.' },
        { v: c, why: 'هذه قيمة $c$، لا $k$.' },
      ];
      const ch = buildChoices(r, k, wrongs, [num(y0 + 1), num(-y0 || 2)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `الحلول $ke^{ax}-\\frac ba$، فـ $c=-\\dfrac{${b}}{${a}}$ = ${tex(c)}` },
            { t: `$f(0)=k+c=${y0}$، إذن $k=${y0}-(${tex(c).replace(/\$/g, '')})$ = ${tex(k)}` },
          ],
          final: tex(k),
        },
        check: { expr: `Rational(${y0})-Rational(${-b},${a})`, value: sympyVal(k) },
      };
    },
  },

  // ===== الوحدة 7: التكامل =====
  // التابع الأصلي لكثير حدود الذي يحقق F(x₀)=y₀، ثم قيمته عند x₁
  'antideriv-cond': {
    lesson: 'antiderivatives',
    title: 'تابع أصلي بشرط F(x₀) = y₀',
    make(r) {
      const a = r.int(-2, 2), b = r.int(-3, 3), c = r.int(-5, 5), y0 = r.int(-5, 5);
      if (a === 0 && b === 0) return this.make(r);
      const x0 = r.pick([-1, 0, 1]), x1 = r.pick([x0 + 1, x0 + 2, x0 - 1]);
      const P = (x) => a * x ** 3 + b * x ** 2 + c * x;   // أصلي لـ 3a x² + 2b x + c
      const f = (x) => 3 * a * x * x + 2 * b * x + c;
      const fc = [3 * a, 2 * b, c];
      const ans = num(y0 + P(x1) - P(x0));
      const q = `$F$ هو التابع الأصلي لـ $f(x)=${polyTex(fc)}$ على $\\mathbb R$ الذي يحقق $F(${x0})=${y0}$. احسب $F(${x1})$.`;
      const wrongs = [
        { v: num(y0 + P(x1)), why: `نسيت تعيين الثابت: $F(x)=${polyTex([a, b, c, 0])}+k$ والشرط $F(${x0})=${y0}$ يعطي $k=${y0 - P(x0)}$.` },
        { v: num(P(x1) - P(x0)), why: `هذا $F(${x1})-F(${x0})$؛ أضف القيمة المعطاة $F(${x0})=${y0}$.` },
        { v: num(y0 + f(x1) - f(x0)), why: 'عوّضت في $f$ بدلاً من تابعه الأصلي.' },
        { v: num(y0 - P(x1) + P(x0)), why: 'انتبه للإشارة: $F(x_1)=F(x_0)+\\big(P(x_1)-P(x_0)\\big)$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(ans.n + 1), num(ans.n - 2)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `كل التوابع الأصلية: $F(x)=${polyTex([a, b, c, 0])}+k$.`, why: 'أصلي $x^n$ هو $\\frac{x^{n+1}}{n+1}$.' },
            { t: `$F(${x0})=${P(x0)}+k=${y0}$، إذن $k=${y0 - P(x0)}$.` },
            { t: `$F(${x1})=${P(x1)}+(${y0 - P(x0)})$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `${y0}+integrate(${polySym(fc)},(x,${x0},${x1}))`, value: sympyVal(ans) },
      };
    },
  },

  // أصلي c(ax+b)^n هو k(ax+b)^{n+1}: ما قيمة k؟
  'antideriv-linear-power': {
    lesson: 'antideriv-rules',
    title: 'أصلي (ax+b)ⁿ: لا تنسَ العامل 1/a',
    make(r) {
      const a = r.pick([2, 3, 4, 5, -2, -3]), b = r.nz(-5, 5), n = r.int(2, 5), c = r.pick([1, 2, 3, 4, 6]);
      const ans = num(c, a * (n + 1));
      const L = polyTex([a, b]);
      const q = `$F(x)=k\\,(${L})^{${n + 1}}$ تابع أصلي لـ $f(x)=${c === 1 ? '' : c}(${L})^{${n}}$. ما قيمة $k$؟`;
      const wrongs = [
        { v: num(c, n + 1), why: `نسيت العامل $\\frac1a$: مشتق $(${L})^{${n + 1}}$ يحوي العامل $${a}$ من مشتق $${L}$.` },
        { v: num(c * a, n + 1), why: `يجب **القسمة** على $${a}$ لا الضرب به.` },
        { v: num(c, a * n), why: `نرفع القوة إلى $${n + 1}$ ونقسم على $${n + 1}$ لا على $${n}$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(c, a), num(-c, a * (n + 1))]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$F^\\prime(x)=k\\cdot${n + 1}\\cdot(${a})\\,(${L})^{${n}}$.`, why: 'مشتق $u^{m}$ هو $m\\,u^\\prime u^{m-1}$.' },
            { t: `نريد $${(n + 1) * a}k=${c}$، إذن $k=\\dfrac{${c}}{${(n + 1) * a}}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `solve(Eq(diff(M*(${a}*x+(${b}))**${n + 1},x).subs(x,Rational(${1 - b},${a})),${c}),M)[0]`, value: sympyVal(ans) },
      };
    },
  },

  // ∫_p^q (αx² + βx + γ) dx
  'integral-poly': {
    lesson: 'integral-def',
    title: 'تكامل محدد لكثير حدود',
    make(r) {
      const al = r.pick([0, 3, -3, 6]), be = r.int(-4, 4), ga = r.int(-5, 5);
      if (al === 0 && be === 0) return this.make(r);
      let p = r.int(-2, 1), q = r.int(p + 1, 3);
      const fc = [al, be, ga];
      const F = (x) => num(2 * al * x ** 3 + 3 * be * x ** 2 + 6 * ga * x, 6);   // αx³/3 + βx²/2 + γx
      const sub = (u, v) => num(u.n * v.d - v.n * u.d, u.d * v.d);
      const ans = sub(F(q), F(p));
      const G = (x) => al * x ** 3 + be * x ** 2 + ga * x;
      const f = (x) => al * x * x + be * x + ga;
      const wrongs = [
        { v: sub(F(p), F(q)), why: 'الترتيب: $F(\\text{الحد الأعلى})-F(\\text{الحد الأدنى})$.' },
        { v: num(G(q) - G(p)), why: 'عند رفع القوة يجب القسمة على الأسّ الجديد: أصلي $x^2$ هو $\\frac{x^3}3$.' },
        { v: num(f(q) - f(p)), why: 'نعوّض في **التابع الأصلي** $F$، لا في $f$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(ans.n + ans.d, ans.d)]);
      // F(x) = (α/3)x³ + (β/2)x² + γx بمعاملات كسرية
      const Ft = [[num(al, 3), 'x^3'], [num(be, 2), 'x^2'], [num(ga), 'x']].filter(([c]) => c.n !== 0).map(([c, xp], i) => {
        const sign = c.n < 0 ? '-' : (i ? '+' : '');
        const abs = Math.abs(c.n);
        const coef = c.d === 1 ? (abs === 1 ? '' : String(abs)) : `\\frac{${abs}}{${c.d}}`;
        return sign + coef + xp;
      }).join('');
      return {
        q: `احسب $\\displaystyle\\int_{${p}}^{${q}}\\left(${polyTex(fc)}\\right)dx$.`, ...ch,
        solution: {
          steps: [
            { t: `تابع أصلي: $F(x)=${Ft || '0'}$.`, why: 'أصلي $x^n$ هو $\\frac{x^{n+1}}{n+1}$.' },
            { t: `$F(${q})-F(${p})$ = ${tex(F(q)).replace(/\$$/, '')}-\\left(${tex(F(p)).replace(/\$/g, '')}\\right)$` },
          ],
          final: tex(ans),
        },
        check: { expr: `integrate(${polySym(fc)},(x,${p},${q}))`, value: sympyVal(ans) },
      };
    },
  },

  // ∫₀¹ (ax+b)eˣ dx = b·e + (a−b): ما قيمة الحد الثابت؟
  'integral-parts-xexp': {
    lesson: 'integral-techniques',
    title: 'تكامل بالتجزئة: (ax+b)eˣ',
    make(r) {
      const a = r.nz(-4, 4), b = r.int(-5, 5);
      if (b === a) return this.make(r);
      const ans = num(a - b);
      const L = polyTex([a, b]);
      const q = `$\\displaystyle\\int_0^1(${L})e^x\\,dx$ يُكتب بالشكل $pe+q$ حيث $p$ و $q$ عددان صحيحان. ما قيمة $q$؟`;
      const wrongs = [
        { v: num(-b), why: `لا تنسَ الحد $-\\int_0^1${a === 1 ? '' : a === -1 ? '-' : a}e^xdx$ الناتج عن التجزئة.` },
        { v: num(a + b), why: 'انتبه للإشارة: $\\big[uv\\big]_0^1-\\int u^\\prime v$.' },
        { v: num(b - a), why: 'راجع إشارة الحد $\\big[uv\\big]$ عند $x=0$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(a), num(b)]);
      return {
        q, ...ch,
        solution: {
          steps: [
            { t: `$u=${L}$، $v^\\prime=e^x$: $u^\\prime=${a}$، $v=e^x$.`, why: 'كثير الحدود يُشتق.' },
            { t: `$\\big[(${L})e^x\\big]_0^1-\\int_0^1(${a})e^x\\,dx=(${a + b})e-(${b})-(${a})(e-1)$.` },
            { t: `$=${b}e+${a - b < 0 ? `(${a - b})` : a - b}$، إذن $p=${b}$ و $q=${a - b}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `simplify(integrate((${a}*x+(${b}))*exp(x),(x,0,1))-(${b})*E)`, value: sympyVal(ans) },
      };
    },
  },

  // مساحة السطح بين k(x−p)(q−x) ومحور الفواصل
  'area-parabola': {
    lesson: 'integral-area',
    title: 'مساحة بين قطع مكافئ ومحور الفواصل',
    make(r) {
      const k = r.pick([1, 2, 3, -1, -2, -3]), p = r.int(-3, 1), q = p + r.int(1, 3);
      const d = q - p;
      const ans = num(Math.abs(k) * d ** 3, 6);
      const f1 = p === 0 ? 'x' : `(x${p > 0 ? '-' + p : '+' + -p})`, f2 = q === 0 ? '(-x)' : `(${q}-x)`;
      const ftex = `${k === 1 ? '' : k === -1 ? '-' : k}${f1}${f2}`;
      const q2 = `احسب مساحة السطح المحصور بين خط $f(x)=${ftex}$ ومحور الفواصل.`;
      const wrongs = [
        { v: num(k * d ** 3, 6), why: 'التابع سالب بين الجذرين، والمساحة موجبة دائماً: خذ القيمة المطلقة للتكامل.' },
        { v: num(d ** 3, 6), why: `لا تنسَ المعامل $${k}$.` },
        { v: num(Math.abs(k) * d ** 3, 3), why: 'راجع حساب التكامل: $\\int_p^q(x-p)(q-x)dx=\\frac{(q-p)^3}6$.' },
        { v: num(Math.abs(k) * d ** 2, 2), why: 'المساحة تكامل، لا جداء بسيط.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(Math.abs(k) * d ** 3 + 6, 6)]);
      return {
        q: q2, ...ch,
        solution: {
          steps: [
            { t: `الخط يقطع محور الفواصل عند $x=${p}$ و $x=${q}$، و $f$ ${k > 0 ? 'موجب' : 'سالب'} بينهما.` },
            { t: `$\\int_{${p}}^{${q}}${f1}${f2}\\,dx=\\dfrac{(q-p)^3}6=\\dfrac{${d}^3}6=\\dfrac{${d ** 3}}6$.`, why: 'انشر ثم كامل، أو استعمل هذه النتيجة.' },
            { t: `المساحة $=${Math.abs(k)}\\times\\dfrac{${d ** 3}}6$${k < 0 ? ' (نأخذ القيمة المطلقة للتكامل)' : ''}.` },
          ],
          final: tex(ans),
        },
        check: { expr: `Abs(integrate((${k})*(x-(${p}))*((${q})-x),(x,${p},${q})))`, value: sympyVal(ans) },
      };
    },
  },

  // ===== الجزء الثاني – الوحدة 1: الأشعة في الفراغ =====
  'vec-midpoint': {
    lesson: 'vec-frame',
    title: 'إحداثيات منتصف قطعة في الفراغ',
    make(r) {
      const A = [r.int(-6, 6), r.int(-6, 6), r.int(-6, 6)], B = [r.int(-6, 6), r.int(-6, 6), r.int(-6, 6)];
      const i = r.int(0, 2), nm = ['الفاصلة', 'الترتيب', 'الراقم'][i], ax = 'xyz'[i];
      if (A[i] === B[i]) return this.make(r);
      const ans = num(A[i] + B[i], 2);
      const P = (p) => `(${p.join(',')})`;
      const wrongs = [
        { v: num(B[i] - A[i], 2), why: 'المنتصف نصف **المجموع**، لا نصف الفرق.' },
        { v: num(A[i] + B[i]), why: 'لا تنسَ القسمة على $2$.' },
        { v: num(B[i] - A[i]), why: `هذه مركّبة $\\overrightarrow{AB}$ على المحور $${ax}$، لا إحداثية المنتصف.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(A[i] + B[i] + 1, 2)]);
      return {
        q: `$A${P(A)}$ و $B${P(B)}$. ما ${nm} ($${ax}$) لمنتصف $[AB]$؟`, ...ch,
        solution: { steps: [{ t: `$${ax}_I=\\dfrac{${ax}_A+${ax}_B}2=\\dfrac{${A[i]}+(${B[i]})}2$.`, why: 'إحداثيات المنتصف = متوسط الإحداثيات.' }], final: tex(ans) },
        check: { expr: `Rational(${A[i]}+(${B[i]}),2)`, value: sympyVal(ans) },
      };
    },
  },

  'vec-fourth-vertex': {
    lesson: 'vec-frame',
    title: 'الرأس الرابع لمتوازي أضلاع',
    make(r) {
      const A = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)], B = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)], C = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)];
      const i = r.int(0, 2), ax = 'xyz'[i], nm = ['فاصلة', 'ترتيب', 'راقم'][i];
      const d = A[i] + C[i] - B[i];
      if (new Set([d, B[i] + C[i] - A[i], A[i] + B[i] - C[i]]).size < 3) return this.make(r);
      const ans = num(d);
      const P = (p) => `(${p.join(',')})`;
      const wrongs = [
        { v: num(B[i] + C[i] - A[i]), why: 'هذا الرأس الذي يجعل $ABDC$ متوازي أضلاع (ترتيب آخر للرؤوس). في $ABCD$: $\\overrightarrow{AB}=\\overrightarrow{DC}$.' },
        { v: num(A[i] + B[i] - C[i]), why: 'راجع العلاقة: $\\overrightarrow{AD}=\\overrightarrow{BC}$.' },
        { v: num(A[i] + C[i], 2), why: 'هذا مركز متوازي الأضلاع (منتصف $[AC]$).' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(d + 1), num(d - 2)]);
      return {
        q: `$A${P(A)}$، $B${P(B)}$، $C${P(C)}$، و $ABCD$ متوازي أضلاع. ما ${nm} $D$ ($${ax}_D$)؟`, ...ch,
        solution: {
          steps: [
            { t: '$ABCD$ متوازي أضلاع $\\iff\\overrightarrow{AD}=\\overrightarrow{BC}$، أي $D=A+\\overrightarrow{BC}$.' },
            { t: `$${ax}_D=${A[i]}+(${C[i]}-(${B[i]}))$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `${A[i]}+(${C[i]})-(${B[i]})`, value: sympyVal(ans) },
      };
    },
  },

  'vec-colinear-param': {
    lesson: 'vec-dependence',
    title: 'شعاعان مرتبطان خطياً: المركّبة المجهولة',
    make(r) {
      const u = [r.nz(-4, 4), r.nz(-4, 4), r.nz(-4, 4)], k = r.pick([2, 3, -2, -3, -1]);
      const ans = num(k * u[2]);
      const wrongs = [
        { v: num(u[2], k), why: `النسبة $k=${k}$ تضرب مركّبات $\\vec u$ لنحصل على مركّبات $\\vec v$، لا العكس.` },
        { v: num(-k * u[2]), why: 'انتبه للإشارة: النسبة نفسها في المركّبات الثلاث.' },
        { v: num(k + u[2]), why: 'الارتباط الخطي **تناسب** (ضرب) لا جمع.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(k * u[2] + 1)]);
      return {
        q: `$\\vec u(${u.join(',')})$ و $\\vec v(${k * u[0]},${k * u[1]},a)$ مرتبطان خطياً. ما قيمة $a$؟`, ...ch,
        solution: {
          steps: [
            { t: `$\\vec v=k\\vec u$: من المركّبة الأولى $k=\\dfrac{${k * u[0]}}{${u[0]}}=${k}$ (وتؤكدها الثانية).`, why: 'الارتباط الخطي = تناسب المركّبات.' },
            { t: `$a=k\\times(${u[2]})$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `solve(Eq(a,Rational(${k * u[0]},${u[0]})*(${u[2]})),a)[0]`, value: sympyVal(ans) },
      };
    },
  },

  'vec-distance': {
    lesson: 'vec-distance',
    title: 'المسافة بين نقطتين في معلم متجانس',
    make(r) {
      const Q = r.pick([[1, 2, 2, 3], [2, 3, 6, 7], [1, 4, 8, 9], [4, 4, 7, 9], [2, 6, 9, 11], [2, 2, 1, 3], [6, 6, 7, 11], [3, 4, 12, 13]]);
      const perm = r.pick([[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1]]);
      const dl = perm.map((j) => Q[j] * r.pick([1, -1]));
      const A = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)], B = A.map((v, j) => v + dl[j]);
      const ans = num(Q[3]);
      const P = (p) => `(${p.join(',')})`;
      const wrongs = [
        { v: num(Q[3] * Q[3]), why: `هذا $AB^2$؛ خذ الجذر التربيعي.` },
        { v: num(Q[0] + Q[1] + Q[2]), why: 'لا نجمع فروق الإحداثيات مباشرة: نجمع **مربّعاتها** ثم نأخذ الجذر.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(Q[3] + 1), num(Q[3] - 1)]);
      return {
        q: `في معلم متجانس: $A${P(A)}$ و $B${P(B)}$. احسب $AB$.`, ...ch,
        solution: {
          steps: [
            { t: `$\\overrightarrow{AB}(${dl.join(',')})$.` },
            { t: `$AB^2=${dl.map((v) => `(${v})^2`).join('+')}=${Q[3] * Q[3]}$.`, why: 'مبرهنة 6: فيثاغورث مرتين.' },
          ],
          final: tex(ans),
        },
        check: { expr: `sqrt(${dl.map((v) => `(${v})**2`).join('+')})`, value: sympyVal(ans) },
      };
    },
  },

  'bary-coord': {
    lesson: 'vec-barycenter',
    title: 'إحداثية مركز أبعاد متناسبة',
    make(r) {
      const n = r.pick([3, 4]);
      const pts = Array.from({ length: n }, () => [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)]);
      const w = Array.from({ length: n }, () => r.pick([1, 2, 3, -1]));
      const S = w.reduce((s, v) => s + v, 0);
      if (S === 0 || w.every((v) => v === w[0])) return this.make(r);
      const i = r.int(0, 2), ax = 'xyz'[i];
      const top = pts.reduce((s, p, j) => s + w[j] * p[i], 0);
      const ans = num(top, S);
      const names = 'ABCD';
      const wrongs = [
        { v: num(pts.reduce((s, p) => s + p[i], 0), n), why: 'هذا المتوسط العادي؛ يجب الضرب بالأثقال.' },
        { v: num(top), why: 'لا تنسَ القسمة على مجموع الأثقال.' },
        { v: num(top, n), why: `نقسم على مجموع الأثقال $${S}$ لا على عدد النقاط.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(top + 1, S)]);
      const list = pts.map((p, j) => `$(${names[j]}(${p.join(',')}),${w[j]})$`).join('، ');
      return {
        q: `$G$ مركز الأبعاد المتناسبة للنقاط المثقّلة: ${list}. ما $${ax}_G$؟`, ...ch,
        solution: {
          steps: [
            { t: `مجموع الأثقال $${S}\\ne0$.` },
            { t: `$${ax}_G=\\dfrac{${pts.map((p, j) => `(${w[j]})(${p[i]})`).join('+')}}{${S}}$.`, why: 'مبرهنة 7 مع $M=O$.' },
          ],
          final: tex(ans),
        },
        check: { expr: `Rational(${top},${S})`, value: sympyVal(ans) },
      };
    },
  },
  // ===== الجزء الثاني – الوحدة 2: الجداء السلمي في الفراغ =====
  'dot2d-coords': {
    lesson: 'dot-plane',
    title: 'جداء سلمي بالمركّبات في المستوي',
    make(r) {
      const u = [r.int(-6, 6), r.int(-6, 6)], v = [r.int(-6, 6), r.int(-6, 6)];
      if (u.every((t) => t === 0) || v.every((t) => t === 0)) return this.make(r);
      const d = u[0] * v[0] + u[1] * v[1];
      const ans = num(d);
      const wrongs = [
        { v: num(u[0] * v[0] - u[1] * v[1]), why: 'الجداء السلمي مجموع الجداءين: $xx\'+yy\'$، لا فرقهما.' },
        { v: num(u[0] * v[1] + u[1] * v[0]), why: 'نضرب المركّبة الأولى بالأولى والثانية بالثانية، لا تصالبياً.' },
        { v: num(u[0] * v[1] - u[1] * v[0]), why: 'هذا المحدّد $xy\'-yx\'$ (يختبر الارتباط الخطي)، لا الجداء السلمي.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(d + 2), num(d - 3)]);
      return {
        q: `في معلم متجانس: $\\vec u(${u.join(',')})$ و $\\vec v(${v.join(',')})$. احسب $\\vec u\\cdot\\vec v$.`, ...ch,
        solution: { steps: [{ t: `$\\vec u\\cdot\\vec v=(${u[0]})(${v[0]})+(${u[1]})(${v[1]})$.`, why: 'العبارة التحليلية في معلم متجانس: $xx\'+yy\'$.' }], final: tex(ans) },
        check: { expr: `(${u[0]})*(${v[0]})+(${u[1]})*(${v[1]})`, value: sympyVal(ans) },
      };
    },
  },

  'dist-point-line': {
    lesson: 'dot-plane',
    title: 'بُعد نقطة عن مستقيم',
    make(r) {
      const [p, q, h] = r.pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [5, 12, 13], [12, 5, 13], [8, 6, 10]]);
      const a = p * r.pick([1, -1]), b = q * r.pick([1, -1]), c = r.int(-9, 9);
      const A = [r.int(-5, 5), r.int(-5, 5)];
      const s = a * A[0] + b * A[1] + c;
      if (s === 0) return this.make(r);
      const ans = num(Math.abs(s), h);
      const term = (k, x) => (k === 0 ? '' : `${k > 0 ? '+' : '-'}${Math.abs(k) === 1 ? '' : Math.abs(k)}${x}`);
      const line = `${a}x${term(b, 'y')}${c === 0 ? '' : (c > 0 ? '+' : '') + c}=0`.replace(/^1x/, 'x').replace(/^-1x/, '-x');
      const wrongs = [
        { v: num(Math.abs(s)), why: `نسيت القسمة على $\\sqrt{a^2+b^2}=${h}$.` },
        { v: num(Math.abs(s), h * h), why: 'نقسم على $\\sqrt{a^2+b^2}$ لا على $a^2+b^2$.' },
        ...(s < 0 ? [{ v: num(s, h), why: 'البُعد لا يكون سالباً: خذ القيمة المطلقة.' }] : [{ v: num(Math.abs(s), p + q), why: 'نقسم على $\\sqrt{a^2+b^2}$ لا على $|a|+|b|$.' }]),
      ];
      const ch = buildChoices(r, ans, wrongs, [num(Math.abs(s) + 1, h)]);
      return {
        q: `في معلم متجانس، احسب بُعد النقطة $A(${A.join(',')})$ عن المستقيم $d:${line}$.`, ...ch,
        solution: {
          steps: [
            { t: `$\\text{dist}(A,d)=\\dfrac{|(${a})(${A[0]})+(${b})(${A[1]})+(${c})|}{\\sqrt{${a * a}+${b * b}}}=\\dfrac{|${s}|}{${h}}$.`, why: 'مبرهنة 2.' },
          ],
          final: tex(ans),
        },
        check: { expr: `Abs((${a})*(${A[0]})+(${b})*(${A[1]})+(${c}))/sqrt(${a * a + b * b})`, value: sympyVal(ans) },
      };
    },
  },

  'dot3d-coords': {
    lesson: 'dot-space',
    title: 'جداء سلمي بالمركّبات في الفراغ',
    make(r) {
      const u = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)], v = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)];
      if (u.filter((t) => t !== 0).length < 2 || v.filter((t) => t !== 0).length < 2) return this.make(r);
      const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      const ans = num(d);
      const wrongs = [
        { v: num(u[0] * v[0] + u[1] * v[1]), why: 'لا تنسَ المركّبة الثالثة $zz\'$.' },
        { v: num(Math.abs(u[0] * v[0]) + Math.abs(u[1] * v[1]) + Math.abs(u[2] * v[2])), why: 'انتبه للإشارات: لا نأخذ القيم المطلقة.' },
        { v: num(u[0] * v[0] - u[1] * v[1] - u[2] * v[2]), why: 'نجمع الجداءات الثلاثة كلها.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(d + 1), num(d - 2)]);
      return {
        q: `في معلم متجانس: $\\vec u(${u.join(',')})$ و $\\vec v(${v.join(',')})$. احسب $\\vec u\\cdot\\vec v$.`, ...ch,
        solution: { steps: [{ t: `$(${u[0]})(${v[0]})+(${u[1]})(${v[1]})+(${u[2]})(${v[2]})=${d}$.`, why: 'مبرهنة 3: $xx\'+yy\'+zz\'$.' }, ...(d === 0 ? [{ t: 'الجداء معدوم: الشعاعان متعامدان.' }] : [])], final: tex(ans) },
        check: { expr: `(${u[0]})*(${v[0]})+(${u[1]})*(${v[1]})+(${u[2]})*(${v[2]})`, value: sympyVal(ans) },
      };
    },
  },

  'dot-norms': {
    lesson: 'dot-space',
    title: 'الحساب بالقواعد: أطوال وجداء معلوم',
    make(r) {
      const a = r.int(2, 6), b = r.int(1, 5), s = r.int(-8, 8);
      const k = r.pick([1, 2, 3]), m = r.pick([1, -1]);
      // (u + m v)·(u - k v) = a² + (m - k) s - m k b²
      const val = a * a + (m - k) * s - m * k * b * b;
      const ans = num(val);
      const sg = m > 0 ? '+' : '-';
      const wrongs = [
        { v: num(a * a - m * k * b * b), why: 'لا تهمل الحدّين المختلطين: فيهما $\\vec u\\cdot\\vec v$.' },
        { v: num(a + (m - k) * s - m * k * b), why: '$\\vec u\\cdot\\vec u=\\|\\vec u\\|^2$ لا $\\|\\vec u\\|$.' },
        { v: num(a * a + (m + k) * s - m * k * b * b), why: 'انتبه لإشارة الحدّين المختلطين عند النشر.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(val + 2), num(val - 4)]);
      const kv = k === 1 ? '\\vec v' : `${k}\\vec v`;
      return {
        q: `$\\|\\vec u\\|=${a}$ و $\\|\\vec v\\|=${b}$ و $\\vec u\\cdot\\vec v=${s}$. احسب $(\\vec u${sg}\\vec v)\\cdot(\\vec u-${kv})$.`, ...ch,
        solution: {
          steps: [
            { t: `ننشر: $\\vec u\\cdot\\vec u-${k === 1 ? '' : k}\\vec u\\cdot\\vec v${sg}\\vec v\\cdot\\vec u${m > 0 ? '-' : '+'}${k === 1 ? '' : k}\\vec v\\cdot\\vec v$.`, why: 'التوزيع (مبرهنة 4).' },
            { t: `$=${a * a}+(${m - k})(${s})${m * k > 0 ? '-' : '+'}${Math.abs(m * k) * b * b}=${val}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `${a}**2+(${m - k})*(${s})-(${m * k})*${b}**2`, value: sympyVal(ans) },
      };
    },
  },

  'ortho-param': {
    lesson: 'dot-orthogonality',
    title: 'وسيط يجعل شعاعين متعامدين',
    make(r) {
      const u = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)], v = [r.int(-5, 5), r.pick([-4, -3, -2, -1, 1, 2, 3, 4]), r.int(-5, 5)];
      const pos = 1;
      const rest = u[0] * v[0] + u[2] * v[2];
      if (u[0] === 0 && u[2] === 0) return this.make(r);
      const ans = num(-rest, v[pos]);
      const wrongs = [
        { v: num(rest, v[pos]), why: 'انتبه للإشارة عند نقل الحدود: $\\alpha y\'=-(\\ldots)$.' },
        { v: num(-rest), why: `لا تنسَ القسمة على معامل $\\alpha$ وهو $${v[pos]}$.` },
        { v: num(-(u[0] * v[0] - u[2] * v[2]), v[pos]), why: 'اجمع الجداءات كلها بإشاراتها.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(-rest + 1, v[pos])]);
      return {
        q: `عيّن العدد $\\alpha$ ليكون الشعاعان $\\vec u(${u[0]},\\alpha,${u[2]})$ و $\\vec v(${v.join(',')})$ متعامدين.`, ...ch,
        solution: {
          steps: [
            { t: `$\\vec u\\cdot\\vec v=(${u[0]})(${v[0]})+(${v[1]})\\alpha+(${u[2]})(${v[2]})=${rest}+(${v[1]})\\alpha=0$.`, why: 'التعامد $\\iff$ جداء سلمي معدوم.' },
          ],
          final: `$\\alpha=$ ${tex(ans)}`,
        },
        check: { expr: `Rational(-(${rest}),${v[pos]})`, value: sympyVal(ans) },
      };
    },
  },

  'plane-through-point': {
    lesson: 'plane-equation',
    title: 'معادلة مستوٍ: الحد الثابت',
    make(r) {
      const n = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)], A = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)];
      if (n.filter((t) => t !== 0).length < 2) return this.make(r);
      const d = -(n[0] * A[0] + n[1] * A[1] + n[2] * A[2]);
      const ans = num(d);
      const term = (k, x, first) => (k === 0 ? '' : `${k < 0 ? '-' : first ? '' : '+'}${Math.abs(k) === 1 ? '' : Math.abs(k)}${x}`);
      const lhs = term(n[0], 'x', true) + term(n[1], 'y', !n[0]) + term(n[2], 'z', !n[0] && !n[1]);
      const wrongs = [
        { v: num(-d), why: 'الحد الثابت $d=-(ax_0+by_0+cz_0)$: انتبه للإشارة.' },
        { v: num(-(n[0] * A[0] + n[1] * A[1])), why: 'لا تنسَ الحد $cz_0$.' },
        { v: num(-(A[0] + A[1] + A[2])), why: 'اضرب كل إحداثية بالمعامل المقابل لها.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(d + 2), num(d - 1)]);
      return {
        q: `المستوي المار بـ $A(${A.join(',')})$ ويقبل $\\vec n(${n.join(',')})$ شعاعاً ناظماً معادلته $${lhs}+d=0$. ما قيمة $d$؟`, ...ch,
        solution: {
          steps: [
            { t: `$A$ تحقق المعادلة: $(${n[0]})(${A[0]})+(${n[1]})(${A[1]})+(${n[2]})(${A[2]})+d=0$.`, why: 'كل نقطة من المستوي تحقق معادلته.' },
            { t: `$d=${d}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `-((${n[0]})*(${A[0]})+(${n[1]})*(${A[1]})+(${n[2]})*(${A[2]}))`, value: sympyVal(ans) },
      };
    },
  },

  'dist-point-plane': {
    lesson: 'plane-equation',
    title: 'بُعد نقطة عن مستوٍ',
    make(r) {
      const Q = r.pick([[1, 2, 2, 3], [2, 3, 6, 7], [1, 4, 8, 9], [4, 4, 7, 9], [2, 6, 9, 11], [2, 2, 1, 3], [6, 6, 7, 11], [3, 4, 12, 13]]);
      const perm = r.pick([[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1]]);
      const n = perm.map((j) => Q[j] * r.pick([1, -1])), d = r.int(-10, 10), A = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)];
      const s = n[0] * A[0] + n[1] * A[1] + n[2] * A[2] + d;
      if (s === 0) return this.make(r);
      const ans = num(Math.abs(s), Q[3]);
      const term = (k, x, first) => (k === 0 ? '' : `${k < 0 ? '-' : first ? '' : '+'}${Math.abs(k) === 1 ? '' : Math.abs(k)}${x}`);
      const eqn = term(n[0], 'x', true) + term(n[1], 'y', false) + term(n[2], 'z', false) + (d === 0 ? '' : (d > 0 ? '+' : '') + d);
      const wrongs = [
        { v: num(Math.abs(s)), why: `نسيت القسمة على $\\|\\vec n\\|=${Q[3]}$.` },
        { v: num(Math.abs(s), Q[3] * Q[3]), why: 'نقسم على $\\sqrt{a^2+b^2+c^2}$ لا على $a^2+b^2+c^2$.' },
        { v: num(Math.abs(s - d), Q[3]), why: 'لا تنسَ الحد الثابت $d$ في البسط.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(Math.abs(s) + 1, Q[3])]);
      return {
        q: `في معلم متجانس، احسب بُعد النقطة $A(${A.join(',')})$ عن المستوي $\\mathcal P:${eqn}=0$.`, ...ch,
        solution: {
          steps: [
            { t: `$\\|\\vec n\\|=\\sqrt{${n.map((t) => `(${t})^2`).join('+')}}=${Q[3]}$.` },
            { t: `$\\text{dist}(A,\\mathcal P)=\\dfrac{|${s}|}{${Q[3]}}$.`, why: 'مبرهنة 6.' },
          ],
          final: tex(ans),
        },
        check: { expr: `Abs(${n.map((t, i) => `(${t})*(${A[i]})`).join('+')}+(${d}))/sqrt(${n.map((t) => `(${t})**2`).join('+')})`, value: sympyVal(ans) },
      };
    },
  },

  'sphere-radius': {
    lesson: 'plane-equation',
    title: 'نصف قطر كرة من معادلتها',
    make(r) {
      const c = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)], R = r.int(1, 6);
      const k = c[0] ** 2 + c[1] ** 2 + c[2] ** 2 - R * R;
      if (c.every((t) => t === 0)) return this.make(r);
      const term = (q, x) => (q === 0 ? '' : `${q > 0 ? '+' : '-'}${Math.abs(q)}${x}`);
      const eqn = `x^2+y^2+z^2${term(-2 * c[0], 'x')}${term(-2 * c[1], 'y')}${term(-2 * c[2], 'z')}${k === 0 ? '' : (k > 0 ? '+' : '') + k}=0`;
      const ans = num(R);
      const wrongs = [
        { v: num(R * R), why: 'هذا $r^2$؛ خذ الجذر التربيعي.' },
        { v: num(Math.round(Math.sqrt(Math.abs(k))) ** 2 === Math.abs(k) && k !== 0 ? Math.round(Math.sqrt(Math.abs(k))) : R + 2), why: 'لا يكفي الحد الثابت: أكمل المربّعات أولاً.' },
        { v: num(Math.abs(c[0]) + Math.abs(c[1]) + Math.abs(c[2])), why: 'هذه ليست قاعدة؛ أكمل المربّعات.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(R + 1)]);
      return {
        q: `ما نصف قطر الكرة $${eqn}$؟`, ...ch,
        solution: {
          steps: [
            { t: `نكمل المربّعات: $${c.map((v, i) => (v === 0 ? `${'xyz'[i]}^2` : `(${'xyz'[i]}${v > 0 ? '-' : '+'}${Math.abs(v)})^2`)).join('+')}=${c.map((v) => v * v).join('+')}${k === 0 ? '' : (k > 0 ? '-' : '+') + Math.abs(k)}=${R * R}$.`, why: '$x^2-2ax=(x-a)^2-a^2$.' },
            { t: `المركز $(${c.join(',')})$ و $r^2=${R * R}$.` },
          ],
          final: tex(ans),
        },
        check: { expr: `sqrt((${c[0]})**2+(${c[1]})**2+(${c[2]})**2-(${k}))`, value: sympyVal(ans) },
      };
    },
  },
  // ===== الجزء الثاني – الوحدة 3: المستقيمات والمستويات في الفراغ =====
  'bary-t': {
    lesson: 'lp-barycentric',
    title: 'الوسيط t لمركز أبعاد نقطتين',
    make(r) {
      const a = r.pick([-3, -2, -1, 1, 2, 3, 4, 5]), b = r.pick([-3, -2, -1, 1, 2, 3, 4]);
      if (a + b === 0) return this.make(r);
      const ans = num(b, a + b);
      const wrongs = [
        { v: num(a, a + b), why: 'هذا ثقل $A$ مقسوماً على المجموع؛ $t$ هو ثقل $B$ مقسوماً على المجموع.' },
        { v: num(b, a), why: 'نقسم على **مجموع** الثقلين لا على ثقل $A$.' },
        { v: num(b), why: 'لا تنسَ القسمة على مجموع الثقلين.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(-b, a + b)]);
      return {
        q: `$M$ مركز الأبعاد المتناسبة للنقطتين $(A,${a})$ و $(B,${b})$. ما العدد $t$ الذي يحقق $\\overrightarrow{AM}=t\\overrightarrow{AB}$؟`, ...ch,
        solution: { steps: [{ t: `$(${a}+${b})\\overrightarrow{AM}=${b}\\,\\overrightarrow{AB}$ (التعريف مع النقطة $A$).` }, { t: `$t=\\dfrac{${b}}{${a + b}}$.` }], final: tex(ans) },
        check: { expr: `Rational(${b},${a + b})`, value: sympyVal(ans) },
      };
    },
  },

  'param-t': {
    lesson: 'lp-parametric',
    title: 'وسيط نقطة على مستقيم',
    make(r) {
      const A = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)], u = [r.pick([-3, -2, -1, 1, 2, 3]), r.int(-3, 3), r.int(-3, 3)];
      const t = r.int(-4, 4);
      if (t === 0) return this.make(r);
      const P = A.map((v, i) => v + t * u[i]);
      const ans = num(t);
      const lineTex = A.map((v, i) => `${'xyz'[i]}=${u[i] === 0 ? '' : u[i] === 1 ? 't' : u[i] === -1 ? '-t' : u[i] + 't'}${u[i] === 0 ? v : v === 0 ? '' : (v > 0 ? '+' : '') + v}`).join(',\\ ');
      const wrongs = [
        { v: num(P[0] - A[0]), why: `نقسم الفرق $x_P-x_0$ على معامل $t$ وهو $${u[0]}$.` },
        { v: num(-t), why: 'انتبه للإشارة عند حلّ المعادلة.' },
        { v: num(P[0] + A[0], u[0]), why: 'نطرح $x_0$ من $x_P$ لا نجمعه.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(t + 1), num(t - 2)]);
      return {
        q: `المستقيم $d:\\ ${lineTex}$، $t\\in\\mathbb R$. النقطة $P(${P.join(',')})$ تنتمي إلى $d$. ما قيمة الوسيط $t$ الموافقة لها؟`, ...ch,
        solution: {
          steps: [
            { t: `من الفاصلة: $${u[0] === 1 ? '' : u[0] === -1 ? '-' : u[0]}t${A[0] === 0 ? '' : (A[0] > 0 ? '+' : '') + A[0]}=${P[0]}$، أي $t=${t}$.` },
            { t: `نتحقّق من الإحداثيتين الأخريين: $(${u[1]})(${t})+(${A[1]})=${P[1]}$ و $(${u[2]})(${t})+(${A[2]})=${P[2]}$ ✓.`, why: 'كل نقطة من $d$ توافق قيمة وحيدة للوسيط.' },
          ],
          final: tex(ans),
        },
        check: { expr: `Rational(${P[0]}-(${A[0]}),${u[0]})`, value: sympyVal(ans) },
      };
    },
  },

  'line-plane-t': {
    lesson: 'lp-intersections',
    title: 'تقاطع مستقيم ومستوٍ',
    make(r) {
      const A = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)], u = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)], n = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)];
      const nu = n[0] * u[0] + n[1] * u[1] + n[2] * u[2];
      if (nu === 0 || n.filter((v) => v !== 0).length < 2 || u.filter((v) => v !== 0).length < 2) return this.make(r);
      const d = r.int(-6, 6);
      const nA = n[0] * A[0] + n[1] * A[1] + n[2] * A[2] + d;
      const ans = num(-nA, nu);
      const term = (k, x, first) => (k === 0 ? '' : `${k < 0 ? '-' : first ? '' : '+'}${Math.abs(k) === 1 ? '' : Math.abs(k)}${x}`);
      const eqn = (term(n[0], 'x', true) + term(n[1], 'y', !n[0]) + term(n[2], 'z', !n[0] && !n[1])) + (d === 0 ? '' : (d > 0 ? '+' : '') + d) + '=0';
      const comp = (i) => `${'xyz'[i]}=${u[i] === 0 ? A[i] : `${u[i] === 1 ? '' : u[i] === -1 ? '-' : u[i]}t${A[i] === 0 ? '' : (A[i] > 0 ? '+' : '') + A[i]}`}`;
      const wrongs = [
        { v: num(nA, nu), why: 'انتبه للإشارة: $(\\vec n\\cdot\\vec u)\\,t=-(\\ldots)$.' },
        { v: num(-nA), why: `لا تنسَ القسمة على معامل $t$ وهو $\\vec n\\cdot\\vec u=${nu}$.` },
        { v: num(-(nA - d), nu), why: 'لا تنسَ الحد الثابت في معادلة المستوي.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(-nA + 1, nu)]);
      return {
        q: `المستقيم $d:\\ ${[0, 1, 2].map(comp).join(',\\ ')}$ يقطع المستوي $\\mathcal P:${eqn}$. ما قيمة الوسيط $t$ عند نقطة التقاطع؟`, ...ch,
        solution: {
          steps: [
            { t: `نعوّض التمثيل الوسيطي في معادلة المستوي: $(${nu})\\,t+(${nA})=0$.`, why: `معامل $t$ هو $\\vec n\\cdot\\vec u=${nu}\\ne0$، فالتقاطع نقطة وحيدة.` },
          ],
          final: tex(ans),
        },
        check: { expr: `Rational(-(${nA}),${nu})`, value: sympyVal(ans) },
      };
    },
  },

  'system3': {
    lesson: 'lp-three-planes',
    title: 'جملة ثلاث معادلات بثلاثة مجاهيل',
    make(r) {
      const X = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)];
      const rows = [0, 1, 2].map(() => [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)]);
      const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
      if (det(rows) === 0 || rows.some((rw) => rw.filter((v) => v !== 0).length < 2) || rows[0][0] === 0) return this.make(r);
      const b = rows.map((rw) => rw[0] * X[0] + rw[1] * X[1] + rw[2] * X[2]);
      const i = r.int(0, 2), nm = 'xyz'[i];
      const ans = num(X[i]);
      const term = (k, x, first) => (k === 0 ? '' : `${k < 0 ? '-' : first ? '' : '+'}${Math.abs(k) === 1 ? '' : Math.abs(k)}${x}`);
      const eq = (rw, k) => `${term(rw[0], 'x', true)}${term(rw[1], 'y', !rw[0])}${term(rw[2], 'z', !rw[0] && !rw[1])}=${b[k]}`;
      const wrongs = [
        { v: num(-X[i]), why: 'خطأ في الإشارة: تحقّق بالتعويض في المعادلات الثلاث.' },
        { v: num(X[(i + 1) % 3]), why: `هذه قيمة $${'xyz'[(i + 1) % 3]}$ لا $${nm}$.` },
        { v: num(X[(i + 2) % 3]), why: `هذه قيمة $${'xyz'[(i + 2) % 3]}$ لا $${nm}$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(X[i] + 1), num(X[i] - 1)]);
      return {
        q: `حلّ الجملة $\\begin{cases}${rows.map(eq).join('\\\\')}\\end{cases}$. ما قيمة $${nm}$؟`, ...ch,
        solution: {
          steps: [
            { t: 'طريقة غاوس: نحذف $x$ من المعادلتين الثانية والثالثة بالاستفادة من الأولى، ثم نحذف $y$ من الثالثة.', why: 'الجملة الناتجة تكافئ الأصلية.' },
            { t: `الحلّ الوحيد: $(x,y,z)=(${X.join(',')})$. تحقّق: ${rows.map((rw, k) => `$(${rw[0]})(${X[0]})+(${rw[1]})(${X[1]})+(${rw[2]})(${X[2]})=${b[k]}$`).join('، ')}.` },
          ],
          final: tex(ans),
        },
        check: { expr: `solve([${rows.map((rw, k) => `(${rw[0]})*x+(${rw[1]})*M+(${rw[2]})*n-(${b[k]})`).join(',')}],[x,M,n],dict=True)[0][${['x', 'M', 'n'][i]}]`, value: sympyVal(ans) },
      };
    },
  },
  // ---------- الأعداد العقدية (الجزء الثاني، الوحدة 4) ----------
  'cx-mul': {
    lesson: 'cx-set',
    title: 'الجزء الحقيقي أو التخيلي لجداء عددين عقديين',
    make(r) {
      const a = r.nz(-5, 5), b = r.nz(-5, 5), c = r.nz(-5, 5), d = r.nz(-5, 5);
      const isRe = r.next() < 0.5, P = isRe ? '\\text{Re}' : '\\text{Im}';
      const re = a * c - b * d, im = a * d + b * c;
      const ans = num(isRe ? re : im);
      const wrongs = isRe
        ? [{ v: num(a * c + b * d), why: 'نسيت أن $i^2=-1$: الحدّ $bd\\,i^2$ يصير $-bd$.' },
           { v: num(a * c), why: 'الجزء الحقيقي لجداء **ليس** جداء الجزأين الحقيقيين: انشر الجداء كاملاً.' },
           { v: num(im), why: 'هذا الجزء التخيلي (معامل $i$)، والمطلوب الجزء الحقيقي.' }]
        : [{ v: num(a * d - b * c), why: 'انتبه للإشارة: الجزء التخيلي $ad+bc$.' },
           { v: num(b * d), why: 'الجزء التخيلي لجداء **ليس** جداء الجزأين التخيليين.' },
           { v: num(re), why: 'هذا الجزء الحقيقي، والمطلوب معامل $i$.' }];
      const ch = buildChoices(r, ans, wrongs, [num(a + c), num(b + d)]);
      return {
        q: `$z_1=${cxTex(a, b)}$ و $z_2=${cxTex(c, d)}$. احسب $${P}(z_1z_2)$.`, ...ch,
        solution: { steps: [
          { t: `$z_1z_2=(${cxTex(a, b)})(${cxTex(c, d)})=${a * c}${sgnT(a * d)}i${sgnT(b * c)}i${sgnT(b * d)}i^2$.` },
          { t: `$i^2=-1$: $z_1z_2=${cxTex(re, im)}$.` }], final: tex(ans) },
        check: { expr: `${isRe ? 're' : 'im'}(((${a})+(${b})*I)*((${c})+(${d})*I))`, value: sympyVal(ans) },
      };
    },
  },

  'cx-div': {
    lesson: 'cx-conjugate',
    title: 'الشكل الجبري لخارج قسمة (الضرب بالمرافق)',
    make(r) {
      const a = r.int(-6, 6), b = r.int(-6, 6), c = r.nz(-4, 4), d = r.nz(-4, 4);
      if (a === 0 && b === 0) return this.make(r);
      const isRe = r.next() < 0.5, P = isRe ? '\\text{Re}' : '\\text{Im}', D = c * c + d * d;
      const reN = a * c + b * d, imN = b * c - a * d;
      const ans = num(isRe ? reN : imN, D);
      const wrongs = isRe
        ? [{ v: num(a, c), why: 'لا نقسم الجزأين الحقيقيين على بعضهما: نضرب البسط والمقام بمرافق المقام.' },
           { v: num(a * c - b * d, D), why: 'ضربتَ بالمقام نفسه $c+di$ في البسط بدل مرافقه $c-di$.' },
           c * c !== d * d ? { v: num(reN, c * c - d * d), why: '$(c+di)(c-di)=c^2+d^2$ وليس $c^2-d^2$.' } : null]
        : [{ v: num(b, d), why: 'لا نقسم الجزأين التخيليين على بعضهما: نضرب بمرافق المقام.' },
           { v: num(a * d + b * c, D), why: 'ضربتَ بالمقام نفسه بدل مرافقه، فتغيّرت الإشارة.' },
           c * c !== d * d ? { v: num(imN, c * c - d * d), why: '$(c+di)(c-di)=c^2+d^2$ وليس $c^2-d^2$.' } : null];
      const ch = buildChoices(r, ans, wrongs, [num(-(isRe ? reN : imN), D), num(isRe ? imN : reN, D)]);
      return {
        q: `اكتب $Z=\\dfrac{${cxTex(a, b)}}{${cxTex(c, d)}}$ بالشكل الجبري. ما $${P}(Z)$؟`, ...ch,
        solution: { steps: [
          { t: `نضرب البسط والمقام بمرافق المقام $${cxTex(c, -d)}$: المقام يصير $${c}^2+${Math.abs(d)}^2=${D}$.` },
          { t: `البسط: $(${cxTex(a, b)})(${cxTex(c, -d)})=${cxTex(reN, imN)}$.` },
          { t: `$Z=\\dfrac{${reN}}{${D}}${imN < 0 ? '-' : '+'}\\dfrac{${Math.abs(imN)}}{${D}}i$.` }], final: tex(ans) },
        check: { expr: `${isRe ? 're' : 'im'}(((${a})+(${b})*I)/((${c})+(${d})*I))`, value: sympyVal(ans) },
      };
    },
  },

  'cx-arg': {
    lesson: 'cx-trig',
    title: 'زاوية عدد عقدي من الشكل الجبري',
    make(r) {
      const k = r.int(1, 5), K = k === 1 ? '' : String(k);
      // [الجزء الحقيقي, التخيلي, نسخة SymPy, t حيث arg = tπ, الزاوية المرجعية]
      const S = `${K}\\sqrt3`;
      const opts = [
        [`${k}`, `${k}`, `${k}+${k}*I`, [1, 4]], [`-${k}`, `${k}`, `-${k}+${k}*I`, [3, 4]], [`-${k}`, `-${k}`, `-${k}-${k}*I`, [-3, 4]], [`${k}`, `-${k}`, `${k}-${k}*I`, [-1, 4]],
        [`${k}`, '0', `${k}`, [0, 1]], [`-${k}`, '0', `-${k}`, [1, 1]], ['0', `${k}`, `${k}*I`, [1, 2]], ['0', `-${k}`, `-${k}*I`, [-1, 2]],
        [S, `${k}`, `${k}*sqrt(3)+${k}*I`, [1, 6]], [`-${S}`, `${k}`, `-${k}*sqrt(3)+${k}*I`, [5, 6]], [`-${S}`, `-${k}`, `-${k}*sqrt(3)-${k}*I`, [-5, 6]], [S, `-${k}`, `${k}*sqrt(3)-${k}*I`, [-1, 6]],
        [`${k}`, S, `${k}+${k}*sqrt(3)*I`, [1, 3]], [`-${k}`, S, `-${k}+${k}*sqrt(3)*I`, [2, 3]], [`-${k}`, `-${S}`, `-${k}-${k}*sqrt(3)*I`, [-2, 3]], [`${k}`, `-${S}`, `${k}-${k}*sqrt(3)*I`, [-1, 3]],
      ];
      const [x, y, sym, [tn, td]] = r.pick(opts);
      const ans = num(tn, td), ref = num(Math.abs(tn) > td / 2 ? td - Math.abs(tn) : Math.abs(tn), td);
      const zt = y === '0' ? x : x === '0' ? `${y === `${k}` ? K : y === `-${k}` ? `-${K}` : y}i` : `${x}${y.startsWith('-') ? '' : '+'}${y === `${k}` && k === 1 ? '' : y === `-${k}` && k === 1 ? '-' : y}i`.replace(/sqrt3i/g, 'sqrt3\\,i');
      const wrongs = [
        { v: num(-tn, td), why: 'هذه زاوية المرافق $\\bar z$: انتبه لإشارة الجزء التخيلي.' },
        { v: ref, why: 'هذه الزاوية المرجعية فقط: حدّد الربع من إشارتي الجزأين.' },
        { v: num(td - 2 * tn, 2 * td), why: 'بدّلت بين $\\cos\\theta$ و $\\sin\\theta$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(1, 4), num(-1, 2), num(2, 3), num(1, 6), num(-3, 4), num(1, 1)]);
      return {
        q: `زاوية العدد $z=${zt}$ هي $t\\pi$ حيث $t\\in]-1,1]$. ما $t$؟`, ...ch,
        solution: { steps: [
          { t: `$|z|=\\sqrt{(${x})^2+(${y})^2}$، ثم $\\cos\\theta=\\dfrac{\\text{Re}(z)}{|z|}$ و $\\sin\\theta=\\dfrac{\\text{Im}(z)}{|z|}$.` },
          { t: `صورة $z$ ${tn === 0 ? 'على نصف المحور الحقيقي الموجب' : tn === td ? 'على نصف المحور الحقيقي السالب' : 'في الربع الذي تحدّده إشارتا الجزأين'}، فـ $\\theta=${tn === 0 ? '0' : `${tex(ans).slice(1, -1)}\\pi`}$.` }], final: tex(ans) },
        check: { expr: `arg(${sym})/pi`, value: sympyVal(ans) },
      };
    },
  },

  'cx-mod-power': {
    lesson: 'cx-modulus',
    title: 'طويلة قوة عدد عقدي',
    make(r) {
      const [a, b] = r.pick([[1, 1], [1, -1], [1, 2], [2, 1], [2, -1], [3, 4], [4, 3], [1, 3], [2, 2], [1, -2], [3, -4], [-1, 1]]);
      const s = a * a + b * b, root = Math.round(Math.sqrt(s)), perfect = root * root === s;
      const n = perfect ? r.int(2, 6) : r.pick([2, 4, 6]);
      const ans = num(perfect ? root ** n : s ** (n / 2));
      const wrongs = [
        { v: num(s ** n), why: '$|z|=\\sqrt{a^2+b^2}$ وليس $a^2+b^2$.' },
        { v: num(Math.abs(a) ** n + Math.abs(b) ** n), why: 'الطويلة لا «توزَّع» على الجزأين: احسب $|z|$ أولاً ثم ارفعه للقوة.' },
        perfect ? { v: num(n * root), why: '$|z^n|=|z|^n$: قوة لا جداء.' } : { v: num(n * s), why: '$|z^n|=|z|^n$: قوة لا جداء.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(perfect ? root ** (n - 1) : s ** (n / 2 - 1))]);
      return {
        q: `احسب $\\left|(${cxTex(a, b)})^{${n}}\\right|$.`, ...ch,
        solution: { steps: [{ t: `$|${cxTex(a, b)}|=\\sqrt{${a * a}+${b * b}}=${perfect ? root : `\\sqrt{${s}}`}$.` }, { t: `$|z^{${n}}|=|z|^{${n}}=${perfect ? `${root}^{${n}}` : `(\\sqrt{${s}})^{${n}}=${s}^{${n / 2}}`}$.` }], final: tex(ans) },
        check: { expr: `Abs(((${a})+(${b})*I)**${n})`, value: sympyVal(ans) },
      };
    },
  },

  'cx-exp-arg': {
    lesson: 'cx-exp',
    title: 'زاوية جداء وقسمة بالشكل الأسي',
    make(r) {
      const q = r.pick([3, 4, 6]), m = r.int(2, 4);
      let p1, p2; do { p1 = r.nz(-q + 1, q); p2 = r.nz(-q + 1, q); } while (gcd(p1, q) !== 1 && gcd(p2, q) !== 1);
      const red = (t) => { let v = ((t % (2 * q)) + 2 * q) % (2 * q); if (v > q) v -= 2 * q; return num(v, q); };
      const raw = m * p1 - p2, ans = red(raw);
      const wrongs = [
        { v: num(raw, q), why: 'اختصر الزاوية إلى المجال $]-\\pi,\\pi]$ بطرح أو جمع مضاعفات $2\\pi$.' },
        { v: red(m * p1 + p2), why: 'في القسمة **نطرح** زاوية المقام.' },
        { v: red(p1 - p2), why: 'لا تنسَ ضرب زاوية $z_1$ بـ ' + m + ' (دستور دوموافر).' },
      ];
      const ch = buildChoices(r, ans, wrongs, [red(m * p1), red(-raw), red(raw + q)]);
      const r1 = r.pick([1, 2, 3]), r2 = r.pick([1, 2, 3]);
      const A = (p) => angTex(p, q);
      return {
        q: `$z_1=${r1 === 1 ? '' : r1}e^{i${A(p1)}}$ و $z_2=${r2 === 1 ? '' : r2}e^{i${A(p2)}}$. زاوية $Z=\\dfrac{z_1^{${m}}}{z_2}$ هي $t\\pi$ حيث $t\\in]-1,1]$. ما $t$؟`, ...ch,
        solution: { steps: [
          { t: `$\\arg Z=${m}\\arg z_1-\\arg z_2=${m}\\times\\left(${A(p1)}\\right)-\\left(${A(p2)}\\right)=${angTex(raw, q)}$.` },
          { t: `نختصر إلى $]-\\pi,\\pi]$: $${angTex(raw, q)}\\equiv${tex(ans).slice(1, -1)}\\pi\\ (2\\pi)$.` }], final: tex(ans) },
        check: { expr: `arg(exp(I*pi*Rational(${p1},${q}))**${m}/exp(I*pi*Rational(${p2},${q})))/pi`, value: sympyVal(ans) },
      };
    },
  },

  'cx-quad': {
    lesson: 'cx-quadratic',
    title: 'حلّ معادلة من الدرجة الثانية مميّزها سالب',
    make(r) {
      const p = r.int(-5, 5), qv = r.int(1, 6), b = -2 * p, c = p * p + qv * qv;
      const isIm = r.next() < 0.5;
      const ans = num(isIm ? qv : p);
      const wrongs = isIm
        ? [{ v: num(qv * qv), why: '$-\\Delta=4q^2$: خذ الجذر التربيعي ثم اقسم على $2a$.' },
           { v: num(2 * qv), why: 'لا تنسَ القسمة على $2a=2$.' },
           { v: num(-qv), why: 'المطلوب الحلّ الذي جزؤه التخيلي **موجب**.' }]
        : [{ v: num(-p), why: 'الجزء الحقيقي $-\\dfrac{b}{2a}$: انتبه للإشارة.' },
           { v: num(b), why: 'لا تنسَ القسمة على $2a=2$ وتغيير الإشارة.' },
           { v: num(qv), why: 'هذا الجزء التخيلي للحلّ.' }];
      const ch = buildChoices(r, ans, wrongs, [num(p + qv), num(c)]);
      const eq = polyTex([1, b, c]).replace(/x/g, 'z');
      const D = b * b - 4 * c;
      return {
        q: `$z_1$ و $z_2$ حلّا المعادلة $${eq}=0$ في $\\mathbb C$ مع $\\text{Im}(z_1)>0$. ما $${isIm ? '\\text{Im}' : '\\text{Re}'}(z_1)$؟`, ...ch,
        solution: { steps: [
          { t: `$\\Delta=${b}^2-4\\times${c}=${D}<0$، و $\\Delta=(${2 * qv}i)^2$.` },
          { t: `$z=\\dfrac{${-b}\\pm${2 * qv}i}{2}$، أي $z_1=${cxTex(p, qv)}$ و $z_2=${cxTex(p, -qv)}$ (مترافقان).` }], final: tex(ans) },
        check: { expr: isIm ? `Abs(im(solve(z**2+(${b})*z+(${c}),z)[0]))` : `re(solve(z**2+(${b})*z+(${c}),z)[0])`, value: sympyVal(ans) },
      };
    },
  },

  // ---------- تطبيقات الأعداد العقدية في الهندسة (الجزء الثاني، الوحدة 5) ----------
  'cxg-centroid': {
    lesson: 'cxg-vectors',
    title: 'مركز ثقل مثلث بالأعداد العقدية',
    make(r) {
      const P = [0, 1, 2].map(() => [r.int(-6, 6), r.int(-6, 6)]);
      const isRe = r.next() < 0.5, k = isRe ? 0 : 1, S = P.reduce((s, p) => s + p[k], 0);
      const ans = num(S, 3);
      const wrongs = [
        { v: num(S), why: 'لا تنسَ القسمة على $3$: مركز الثقل متوسّط الأعداد الثلاثة.' },
        { v: num(S, 2), why: 'نقسم على عدد النقاط $3$ لا على $2$ (هذا للمنتصف).' },
        { v: num(P.reduce((s, p) => s + p[1 - k], 0), 3), why: isRe ? 'هذا الجزء التخيلي، والمطلوب الحقيقي.' : 'هذا الجزء الحقيقي، والمطلوب التخيلي.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(-S, 3)]);
      const nm = ['a', 'b', 'c'];
      return {
        q: `$${P.map((p, i) => `${nm[i]}=${cxTex(p[0], p[1])}`).join('$، $')}$. ما $${isRe ? '\\text{Re}' : '\\text{Im}'}(z_G)$ حيث $G$ مركز ثقل $ABC$؟`, ...ch,
        solution: { steps: [{ t: `$z_G=\\dfrac{a+b+c}3$.` }, { t: `$${isRe ? '\\text{Re}' : '\\text{Im}'}(z_G)=\\dfrac{${P.map((p) => `(${p[k]})`).join('+')}}{3}=\\dfrac{${S}}{3}$.` }], final: tex(ans) },
        check: { expr: `${isRe ? 're' : 'im'}((${P.map((p) => `((${p[0]})+(${p[1]})*I)`).join('+')})/3)`, value: sympyVal(ans) },
      };
    },
  },

  'cxg-dist': {
    lesson: 'cxg-use',
    title: 'المسافة بين نقطتين: $AB=|b-a|$',
    make(r) {
      const [dx0, dy0] = r.pick([[3, 4], [4, 3], [6, 8], [8, 6], [5, 12], [12, 5], [0, 5], [7, 0], [9, 12], [8, 15]]);
      const dx = dx0 * r.pick([1, -1]), dy = dy0 * r.pick([1, -1]);
      const ax = r.int(-6, 6), ay = r.int(-6, 6), bx = ax + dx, by = ay + dy;
      const D = Math.round(Math.hypot(dx, dy));
      const ans = num(D);
      const wrongs = [
        { v: num(dx * dx + dy * dy), why: '$AB=\\sqrt{(\\Delta x)^2+(\\Delta y)^2}$: لا تنسَ الجذر.' },
        { v: num(Math.abs(dx) + Math.abs(dy)), why: 'المسافة ليست مجموع فرقي الإحداثيات: استعمل الطويلة.' },
        { v: num(Math.abs(Math.abs(dx) - Math.abs(dy))), why: 'المسافة ليست فرق فرقي الإحداثيات: $AB=|b-a|=\\sqrt{(\\Delta x)^2+(\\Delta y)^2}$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(D + 1), num(D - 1)]);
      return {
        q: `$a=${cxTex(ax, ay)}$ و $b=${cxTex(bx, by)}$. احسب المسافة $AB$.`, ...ch,
        solution: { steps: [{ t: `$b-a=${cxTex(dx, dy)}$.` }, { t: `$AB=|b-a|=\\sqrt{${dx * dx}+${dy * dy}}=${D}$.` }], final: tex(ans) },
        check: { expr: `Abs(((${bx})+(${by})*I)-((${ax})+(${ay})*I))`, value: sympyVal(ans) },
      };
    },
  },

  'cxg-angle': {
    lesson: 'cxg-use',
    title: 'الزاوية $(\\overrightarrow{AB},\\overrightarrow{AC})$ من خارج قسمة',
    make(r) {
      // c-a = w(b-a)؛ w من قائمة أعداد زاويتها معروفة
      const [w, wt, t] = r.pick([[[0, 1], 'i', [1, 2]], [[0, -1], '-i', [-1, 2]], [[0, 2], '2i', [1, 2]], [[-1, 0], '-1', [1, 1]], [[2, 0], '2', [0, 1]],
        [[1, 1], '1+i', [1, 4]], [[1, -1], '1-i', [-1, 4]], [[-1, 1], '-1+i', [3, 4]], [[-2, -2], '-2-2i', [-3, 4]], [[0, -3], '-3i', [-1, 2]]]);
      const ax = r.int(-4, 4), ay = r.int(-4, 4), ux = r.nz(-3, 3), uy = r.int(-3, 3);
      const bx = ax + ux, by = ay + uy, cx = ax + w[0] * ux - w[1] * uy, cy = ay + w[0] * uy + w[1] * ux;
      const ans = num(t[0], t[1]);
      const wrongs = [
        { v: num(-t[0], t[1]), why: 'الترتيب مهم: $(\\overrightarrow{AB},\\overrightarrow{AC})=\\arg\\frac{c-a}{b-a}$ لا $\\arg\\frac{b-a}{c-a}$.' },
        { v: num(t[0] === 0 ? 1 : 0, 1), why: 'احسب خارج القسمة أولاً ثم زاويته.' },
        { v: num(1, 2), why: 'لا تفترض أن الزاوية قائمة: احسب $\\frac{c-a}{b-a}$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(1, 4), num(-1, 2), num(3, 4), num(1, 1)]);
      return {
        q: `$a=${cxTex(ax, ay)}$، $b=${cxTex(bx, by)}$، $c=${cxTex(cx, cy)}$. إذا كان $(\\overrightarrow{AB},\\overrightarrow{AC})=t\\pi$ مع $t\\in]-1,1]$، فما $t$؟`, ...ch,
        solution: { steps: [
          { t: `$b-a=${cxTex(ux, uy)}$ و $c-a=${cxTex(cx - ax, cy - ay)}$.` },
          { t: `$\\dfrac{c-a}{b-a}=${wt}$، وزاويته $${tex(ans).slice(1, -1)}\\pi$.` }], final: tex(ans) },
        check: { expr: `arg((((${cx})+(${cy})*I)-((${ax})+(${ay})*I))/(((${bx})+(${by})*I)-((${ax})+(${ay})*I)))/pi`, value: sympyVal(ans) },
      };
    },
  },

  'cxg-rot': {
    lesson: 'cxg-transforms',
    title: 'صورة نقطة بدوران ربع دورة أو نصف دورة',
    make(r) {
      const zx = r.int(-5, 5), zy = r.int(-5, 5), wx = r.int(-3, 3), wy = r.int(-3, 3);
      const [kind, th] = r.pick([['q', '\\frac\\pi2'], ['m', '-\\frac\\pi2'], ['h', '\\pi']]);
      const dx = zx - wx, dy = zy - wy;
      const [rx, ry] = kind === 'q' ? [-dy, dx] : kind === 'm' ? [dy, -dx] : [-dx, -dy];
      const X = wx + rx, Yv = wy + ry, isRe = r.next() < 0.5;
      const ans = num(isRe ? X : Yv);
      const [ox, oy] = kind === 'q' ? [-zy, zx] : kind === 'm' ? [zy, -zx] : [-zx, -zy];
      const [bx, by] = kind === 'q' ? [wx + dy, wy - dx] : kind === 'm' ? [wx - dy, wy + dx] : [wx + dx, wy + dy];
      const wrongs = [
        { v: num(isRe ? ox : oy), why: 'دوّرتَ حول $O$: الصيغة $z^\\prime-\\omega=e^{i\\theta}(z-\\omega)$ والمركز $\\omega$.' },
        { v: num(isRe ? rx : ry), why: 'لا تنسَ إضافة $\\omega$ في النهاية: $z^\\prime=\\omega+e^{i\\theta}(z-\\omega)$.' },
        kind === 'h' ? { v: num(isRe ? zx : zy), why: 'الدوران بزاوية $\\pi$ يعكس $z-\\omega$.' } : { v: num(isRe ? bx : by), why: 'اتجاه الدوران معكوس: $e^{i\\pi/2}=i$ و $e^{-i\\pi/2}=-i$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(isRe ? Yv : X)]);
      const e = kind === 'q' ? 'i' : kind === 'm' ? '(-i)' : '(-1)';
      const eS = kind === 'q' ? 'I' : kind === 'm' ? '(-I)' : '(-1)';
      return {
        q: `صورة $M(${cxTex(zx, zy)})$ بالدوران الذي مركزه $\\Omega(${cxTex(wx, wy)})$ وزاويته $${th}$ هي $M^\\prime(z^\\prime)$. ما $${isRe ? '\\text{Re}' : '\\text{Im}'}(z^\\prime)$؟`, ...ch,
        solution: { steps: [
          { t: `$z^\\prime=\\omega+e^{i${th}}(z-\\omega)$، و $e^{i${th}}=${e.replace(/[()]/g, '')}$.` },
          { t: `$z-\\omega=${cxTex(dx, dy)}$، و $${e}(${cxTex(dx, dy)})=${cxTex(rx, ry)}$.` },
          { t: `$z^\\prime=${cxTex(wx, wy)}+(${cxTex(rx, ry)})=${cxTex(X, Yv)}$.` }], final: tex(ans) },
        check: { expr: `${isRe ? 're' : 'im'}(((${wx})+(${wy})*I)+${eS}*(((${zx})+(${zy})*I)-((${wx})+(${wy})*I)))`, value: sympyVal(ans) },
      };
    },
  },

  'cxg-hom': {
    lesson: 'cxg-transforms',
    title: 'صورة نقطة بتحاكٍ',
    make(r) {
      const zx = r.int(-5, 5), zy = r.int(-5, 5), wx = r.int(-3, 3), wy = r.int(-3, 3), k = r.pick([-3, -2, -1, 2, 3, 4]);
      const X = wx + k * (zx - wx), Yv = wy + k * (zy - wy), isRe = r.next() < 0.5;
      const ans = num(isRe ? X : Yv);
      const wrongs = [
        { v: num(isRe ? k * zx : k * zy), why: 'هذا تحاكٍ مركزه $O$: المركز هنا $\\omega$.' },
        { v: num(isRe ? k * (zx - wx) : k * (zy - wy)), why: 'لا تنسَ إضافة $\\omega$: $z^\\prime=\\omega+k(z-\\omega)$.' },
        { v: num(isRe ? k * zx - wx : k * zy - wy), why: 'اضرب $k$ في $(z-\\omega)$ كاملاً ثم أضف $\\omega$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(isRe ? Yv : X)]);
      return {
        q: `صورة $M(${cxTex(zx, zy)})$ بالتحاكي الذي مركزه $\\Omega(${cxTex(wx, wy)})$ ونسبته $${k}$ هي $M^\\prime(z^\\prime)$. ما $${isRe ? '\\text{Re}' : '\\text{Im}'}(z^\\prime)$؟`, ...ch,
        solution: { steps: [
          { t: `$z^\\prime-\\omega=${k}(z-\\omega)$، و $z-\\omega=${cxTex(zx - wx, zy - wy)}$.` },
          { t: `$z^\\prime=${cxTex(wx, wy)}+${k < 0 ? `(${k})` : k}(${cxTex(zx - wx, zy - wy)})=${cxTex(X, Yv)}$.` }], final: tex(ans) },
        check: { expr: `${isRe ? 're' : 'im'}(((${wx})+(${wy})*I)+(${k})*(((${zx})+(${zy})*I)-((${wx})+(${wy})*I)))`, value: sympyVal(ans) },
      };
    },
  },

  // ---------- التحليل التوافقي (الجزء الثاني، الوحدة 6) ----------
  'cnt-perm': {
    lesson: 'cnt-lists',
    title: 'ترتيبات دون تكرار $P_n^r$',
    make(r) {
      const n = r.int(5, 12), k = r.int(2, 4);
      const P = cPerm(n, k), Cc = P / cFact(k);
      const ctx = r.pick([
        [`مجلس من ${n} أعضاء. بكم طريقة نختار ${['', '', 'رئيساً ونائباً له', 'رئيساً ونائباً وأمين سرّ', 'رئيساً ونائباً وأمين سرّ وأمين صندوق'][k]}؟`, 'المناصب مختلفة، فالترتيب مهم، ولا يشغل الشخص منصبين'],
        [`سباق فيه ${n} متسابقاً و${k === 2 ? 'جائزتان مختلفتان للمركزين الأوّلين' : `${k} جوائز مختلفة للمراكز ${k} الأولى`} (بلا تساوٍ). كم نتيجة ممكنة؟`, 'المراكز مرتّبة ولا يحتلّ المتسابق مركزين'],
        [`صندوق فيه ${n} كرة مرقّمة، نسحب ${k === 2 ? 'كرتين' : `${k} كرات`} على التتالي **دون إعادة** ونسجّل الأرقام بالترتيب. كم نتيجة؟`, 'السحب دون إعادة مع تسجيل الترتيب'],
      ]);
      const ans = num(P);
      const wrongs = [
        { v: num(Cc), why: 'قسمتَ على $r!$: هذا عدد التوافيق، لكن الترتيب هنا **مهم**.' },
        { v: num(n ** k), why: 'هذا مع التكرار، والعنصر هنا لا يتكرّر.' },
        { v: num(n * k), why: 'لا نضرب $n$ بـ $r$: نملأ الخانات بخيارات تتناقص.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(cPerm(n, k - 1))]);
      return {
        q: ctx[0], ...ch,
        solution: { steps: [{ t: `${ctx[1]}: ترتيب طوله $${k}$ من $${n}$.` }, { t: `$P_{${n}}^{${k}}=${Array.from({ length: k }, (_, i) => n - i).join('\\times')}=${P}$.` }], final: tex(ans) },
        check: { expr: `factorial(${n})/factorial(${n - k})`, value: sympyVal(ans) },
      };
    },
  },

  'cnt-rep': {
    lesson: 'cnt-lists',
    title: 'قوائم مع تكرار $n^r$',
    make(r) {
      const [n, k, txt] = r.pick([
        [10, r.int(2, 4), (k) => `كم رمزاً من ${k === 2 ? 'خانتين' : `${k} خانات`}، كلٌّ منها رقم من $0$ إلى $9$، يمكن تكوينه؟`],
        [2, r.int(3, 7), (k) => `نُلقي قطعة نقود ${k} مرات. كم نتيجة ممكنة؟`],
        [6, r.int(2, 4), (k) => `نُلقي حجر نرد ${k === 2 ? 'مرتين' : `${k} مرات`} ونسجّل النتائج بالترتيب. كم نتيجة ممكنة؟`],
        [5, r.int(2, 4), (k) => `كم «كلمة» من ${k === 2 ? 'حرفين' : `${k} حروف`} (لها معنى أو لا) يمكن تكوينها من حروف SYRIA؟`],
        [4, r.int(2, 4), (k) => `صندوق فيه 4 كرات مرقّمة، نسحب ${k === 2 ? 'كرتين' : `${k} كرات`} على التتالي **مع إعادة** ونسجّل الأرقام. كم نتيجة؟`],
      ]);
      const ans = num(n ** k);
      const wrongs = [
        { v: num(cPerm(n, Math.min(k, n))), why: 'هذا دون تكرار، والتكرار هنا مسموح.' },
        { v: num(n * k), why: 'نضرب عدد الخيارات في كل خانة: $n\\times n\\times\\dots$، لا $n\\times r$.' },
        { v: num(k ** n), why: 'انتبه: الأساس عدد الخيارات $n$، والأس عدد الخانات $r$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(n ** (k - 1))]);
      return {
        q: txt(k), ...ch,
        solution: { steps: [{ t: `في كل خانة من الخانات $${k}$ لدينا $${n}$ خيارات (التكرار مسموح).` }, { t: `$${n}^{${k}}=${n ** k}$.` }], final: tex(ans) },
        check: { expr: `${n}**${k}`, value: sympyVal(ans) },
      };
    },
  },

  'cnt-comb': {
    lesson: 'cnt-combinations',
    title: 'اختيار دفعة واحدة: $\\binom nr$',
    make(r) {
      const n = r.int(6, 15), k = r.int(2, Math.min(5, n - 2));
      const Cc = cBinom(n, k);
      const q = r.pick([
        `بكم طريقة نختار لجنة من ${k === 2 ? 'شخصين' : `${k} أشخاص`} (دون مناصب) من ${n} شخصاً؟`,
        `نسحب ${k === 2 ? 'كرتين' : `${k} كرات`} **في آن معاً** من صندوق فيه ${n} كرة مرقّمة. كم نتيجة ممكنة؟`,
        `كم مجموعة جزئية من ${k === 2 ? 'عنصرين' : `${k} عناصر`} لمجموعة فيها ${n} عنصراً؟`,
      ]);
      const ans = num(Cc);
      const wrongs = [
        { v: num(cPerm(n, k)), why: 'الترتيب هنا غير مهم: اقسم على $r!$.' },
        { v: num(n ** k), why: 'لا تكرار ولا ترتيب: هذا عدد القوائم مع التكرار.' },
        { v: num(cBinom(n, k - 1)), why: 'انتبه للعدد السفلي: نختار $r$ عنصراً.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(n * k)]);
      return {
        q, ...ch,
        solution: { steps: [{ t: `اختيار دون ترتيب: $\\binom{${n}}{${k}}=\\dfrac{P_{${n}}^{${k}}}{${k}!}=\\dfrac{${cPerm(n, k)}}{${cFact(k)}}$.` }, { t: `$=${Cc}$.` }], final: tex(ans) },
        check: { expr: `binomial(${n},${k})`, value: sympyVal(ans) },
      };
    },
  },

  'cnt-comb2': {
    lesson: 'cnt-combinations',
    title: 'لجنة من فئتين: $\\binom{M}{a}\\binom{W}{b}$',
    make(r) {
      const M = r.int(5, 12), W = r.int(4, 10), a = r.int(1, 3), b = r.int(1, 3);
      const ans = num(cBinom(M, a) * cBinom(W, b));
      const wrongs = [
        { v: num(cBinom(M + W, a + b)), why: 'هذا يسمح بأي توزيع للرجال والنساء؛ المطلوب عدد محدّد من كل فئة.' },
        { v: num(cBinom(M, a) + cBinom(W, b)), why: 'المرحلتان متتاليتان (المبدأ الأساسي): نضرب لا نجمع.' },
        { v: num(cPerm(M, a) * cPerm(W, b)), why: 'أعضاء اللجنة بلا مناصب: الترتيب غير مهم.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(cBinom(M, b) * cBinom(W, a))]);
      return {
        q: `مجموعة فيها ${M} رجال و${W} نساء. كم لجنة مكوّنة من ${['', 'رجل واحد', 'رجلين', '3 رجال'][a]} و${['', 'امرأة واحدة', 'امرأتين', '3 نساء'][b]}؟`, ...ch,
        solution: { steps: [{ t: `نختار الرجال: $\\binom{${M}}{${a}}=${cBinom(M, a)}$، ثم النساء: $\\binom{${W}}{${b}}=${cBinom(W, b)}$.` }, { t: `المبدأ الأساسي: $${cBinom(M, a)}\\times${cBinom(W, b)}$.` }], final: tex(ans) },
        check: { expr: `binomial(${M},${a})*binomial(${W},${b})`, value: sympyVal(ans) },
      };
    },
  },

  'cnt-coef': {
    lesson: 'cnt-binomial',
    title: 'أمثال حدّ في منشور ذي الحدين',
    make(r) {
      const n = r.int(4, 8), k = r.int(1, n - 1), p = r.pick([1, 2, 3]), q = r.pick([1, 2, -1, -2, 3]);
      if (p === 1 && Math.abs(q) === 1 && r.next() < 0.5) return this.make(r);
      const ans = num(cBinom(n, k) * p ** (n - k) * q ** k);
      const wrongs = [
        { v: num(cBinom(n, k)), why: 'لا تنسَ قوى العددين: $T_k=\\binom nk a^{n-k}b^k$.' },
        { v: num(cBinom(n, k) * p ** k * q ** (n - k)), why: 'بدّلت الأسّين: أسّ $qx$ هو $k$ وأسّ $p$ هو $n-k$.' },
        { v: num(cBinom(n, k) * q ** k), why: 'نسيت قوة الحدّ الثابت $p^{n-k}$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [num(cBinom(n, k - 1) * p ** (n - k + 1) * q ** (k - 1))]);
      const inner = `${p}${q < 0 ? '-' : '+'}${Math.abs(q) === 1 ? '' : Math.abs(q)}x`;
      return {
        q: `ما أمثال $x^{${k}}$ في منشور $(${inner})^{${n}}$؟`, ...ch,
        solution: { steps: [{ t: `$T_{${k}}=\\binom{${n}}{${k}}\\,${p}^{${n - k}}\\,(${q}x)^{${k}}$.` }, { t: `$=${cBinom(n, k)}\\times${p ** (n - k)}\\times${q < 0 ? `(${q ** k})` : q ** k}\\,x^{${k}}$.` }], final: tex(ans) },
        check: { expr: `expand((${p}+(${q})*x)**${n}).coeff(x,${k})`, value: sympyVal(ans) },
      };
    },
  },

  'prob-total': {
    lesson: 'prob-conditional',
    title: 'الاحتمال الكلي بشجرة',
    make(r) {
      const A = num(...r.pick(PFR)), b = num(...r.pick(PFR));
      let c = num(...r.pick(PFR));
      if (c.n === b.n && c.d === b.d) c = fsub(1, b);
      const ab = fmul(A, b), ac = fmul(fsub(1, A), c), ans = fadd(ab, ac);
      const wrongs = [
        { v: ab, why: 'نسيت المسار الثاني $U_2\\to R$.' },
        { v: fdiv(fadd(b, c), 2), why: 'المتوسط يجب أن يكون **موزوناً** باحتمالَي الصندوقين.' },
        { v: fmul(b, c), why: 'لا نضرب الاحتمالين الشرطيين؛ نضرب على كل مسار ثم نجمع المسارين.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [fadd(fmul(A, c), fmul(fsub(1, A), b))]);
      return {
        q: `نختار الصندوق $U_1$ باحتمال $${ft(A)}$ وإلا فالصندوق $U_2$، ثم نسحب منه كرة. احتمال أن تكون الكرة حمراء $${ft(b)}$ من $U_1$ و $${ft(c)}$ من $U_2$. ما احتمال سحب كرة حمراء $R$؟`, ...ch,
        solution: { steps: [{ t: `الاحتمال الكلي: $\\mathbb P(R)=\\mathbb P(U_1)\\mathbb P(R|U_1)+\\mathbb P(U_2)\\mathbb P(R|U_2)=${ft(A)}\\times${ft(b)}+${ft(fsub(1, A))}\\times${ft(c)}$.` }, { t: `$=${ft(ab)}+${ft(ac)}$.` }], final: tex(ans) },
        check: { expr: `${fsym(A)}*${fsym(b)}+(1-${fsym(A)})*${fsym(c)}`, value: sympyVal(ans) },
      };
    },
  },

  'prob-bayes': {
    lesson: 'prob-conditional',
    title: 'قلب الشرط: $\\mathbb P(U_1|R)$',
    make(r) {
      const A = num(...r.pick(PFR)), b = num(...r.pick(PFR));
      let c = num(...r.pick(PFR));
      if (c.n === b.n && c.d === b.d) c = fsub(1, b);
      const ab = fmul(A, b), tot = fadd(ab, fmul(fsub(1, A), c)), ans = fdiv(ab, tot);
      const wrongs = [
        { v: b, why: 'هذا $\\mathbb P(R|U_1)$؛ المطلوب الشرط المعاكس $\\mathbb P(U_1|R)$.' },
        { v: ab, why: 'هذا $\\mathbb P(U_1\\cap R)$؛ اقسم على $\\mathbb P(R)$.' },
        { v: A, why: 'معرفة أن الكرة حمراء تغيّر احتمال الصندوق.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [fdiv(fmul(fsub(1, A), c), tot)]);
      return {
        q: `نختار الصندوق $U_1$ باحتمال $${ft(A)}$ وإلا فالصندوق $U_2$، ثم نسحب منه كرة. $\\mathbb P(R|U_1)=${ft(b)}$ و $\\mathbb P(R|U_2)=${ft(c)}$ حيث $R$: «الكرة حمراء». كانت الكرة حمراء: ما احتمال أنها من $U_1$؟`, ...ch,
        solution: { steps: [{ t: `$\\mathbb P(U_1\\cap R)=${ft(A)}\\times${ft(b)}=${ft(ab)}$، و $\\mathbb P(R)=${ft(ab)}+${ft(fsub(1, A))}\\times${ft(c)}=${ft(tot)}$.` }, { t: `$\\mathbb P(U_1|R)=\\dfrac{${ft(ab)}}{${ft(tot)}}$.` }], final: tex(ans) },
        check: { expr: `${fsym(A)}*${fsym(b)}/(${fsym(A)}*${fsym(b)}+(1-${fsym(A)})*${fsym(c)})`, value: sympyVal(ans) },
      };
    },
  },

  'prob-indep': {
    lesson: 'prob-conditional',
    title: 'حدثان مستقلّان: $\\mathbb P(A\\cup B)$',
    make(r) {
      const p = num(...r.pick(PFR)), q = num(...r.pick(PFR));
      const pq = fmul(p, q), ans = fsub(fadd(p, q), pq);
      const wrongs = [
        { v: fadd(p, q), why: 'الحدثان ليسا منفصلين: اطرح $\\mathbb P(A\\cap B)$.' },
        { v: pq, why: 'هذا $\\mathbb P(A\\cap B)$ لا $\\mathbb P(A\\cup B)$.' },
        { v: fsub(1, pq), why: 'المتمّم الصحيح: $1-\\mathbb P(A^\\prime)\\mathbb P(B^\\prime)$.' },
      ];
      const ch = buildChoices(r, ans, wrongs, [fmul(fsub(1, p), fsub(1, q))]);
      return {
        q: `$A$ و $B$ حدثان **مستقلّان** مع $\\mathbb P(A)=${ft(p)}$ و $\\mathbb P(B)=${ft(q)}$. احسب $\\mathbb P(A\\cup B)$.`, ...ch,
        solution: { steps: [{ t: `الاستقلال: $\\mathbb P(A\\cap B)=${ft(p)}\\times${ft(q)}=${ft(pq)}$.` }, { t: `$\\mathbb P(A\\cup B)=${ft(p)}+${ft(q)}-${ft(pq)}$ (أو $1-${ft(fsub(1, p))}\\times${ft(fsub(1, q))}$).` }], final: tex(ans) },
        check: { expr: `${fsym(p)}+${fsym(q)}-${fsym(p)}*${fsym(q)}`, value: sympyVal(ans) },
      };
    },
  },

  'prob-expect': {
    lesson: 'prob-random-vars',
    title: 'التوقّع من جدول قانون الاحتمال',
    make(r) {
      const { xs, ps } = probTable(r);
      const E = ps.reduce((a, p, i) => fadd(a, fmul(xs[i], p)), num(0));
      const E2 = ps.reduce((a, p, i) => fadd(a, fmul(xs[i] * xs[i], p)), num(0));
      const wrongs = [
        { v: num(xs[0] + xs[1] + xs[2], 3), why: 'القيم ليست متساوية الاحتمال: نضرب كل قيمة باحتمالها.' },
        { v: E2, why: 'هذا $\\mathbb E(X^2)$.' },
        { v: ps.reduce((a, p, i) => fadd(a, fmul(Math.abs(xs[i]), p)), num(0)), why: 'انتبه لإشارة القيم السالبة.' },
      ];
      const ch = buildChoices(r, E, wrongs, [fadd(E, num(1, 2))]);
      return {
        q: `قانون احتمال $X$: ${xs.map((x, i) => `$\\mathbb P(X=${x})=${ft(ps[i])}$`).join('، ')}. احسب $\\mathbb E(X)$.`, ...ch,
        solution: { steps: [{ t: `$\\mathbb E(X)=\\sum x_ip_i=${xs.map((x, i) => `(${x})\\times${ft(ps[i])}`).join('+')}$.` }], final: tex(E) },
        check: { expr: xs.map((x, i) => `(${x})*${fsym(ps[i])}`).join('+'), value: sympyVal(E) },
      };
    },
  },

  'prob-var': {
    lesson: 'prob-random-vars',
    title: 'التباين: $\\mathbb V=\\mathbb E(X^2)-\\mathbb E(X)^2$',
    make(r) {
      const { xs, ps } = probTable(r);
      const E = ps.reduce((a, p, i) => fadd(a, fmul(xs[i], p)), num(0));
      const E2 = ps.reduce((a, p, i) => fadd(a, fmul(xs[i] * xs[i], p)), num(0));
      const V = fsub(E2, fmul(E, E));
      if (V.n === 0) return this.make(r);
      const wrongs = [
        { v: E2, why: 'نسيت طرح $\\big(\\mathbb E(X)\\big)^2$.' },
        { v: fsub(E2, E), why: 'نطرح **مربّع** التوقّع لا التوقّع.' },
        { v: fadd(E2, fmul(E, E)), why: 'الإشارة: $\\mathbb V=\\mathbb E(X^2)-\\mathbb E(X)^2$.' },
      ];
      const ch = buildChoices(r, V, wrongs, [fmul(V, 2)]);
      return {
        q: `قانون احتمال $X$: ${xs.map((x, i) => `$\\mathbb P(X=${x})=${ft(ps[i])}$`).join('، ')}. احسب $\\mathbb V(X)$.`, ...ch,
        solution: { steps: [{ t: `$\\mathbb E(X)=${ft(E)}$، و $\\mathbb E(X^2)=${xs.map((x, i) => `${x * x}\\times${ft(ps[i])}`).join('+')}=${ft(E2)}$.` }, { t: `$\\mathbb V(X)=${ft(E2)}-\\left(${ft(E)}\\right)^2$.` }], final: tex(V) },
        check: { expr: `(${xs.map((x, i) => `(${x * x})*${fsym(ps[i])}`).join('+')})-(${xs.map((x, i) => `(${x})*${fsym(ps[i])}`).join('+')})**2`, value: sympyVal(V) },
      };
    },
  },

  'prob-joint': {
    lesson: 'prob-independence',
    title: 'جدول زوج مستقل: $p_{i,j}=p_i\\,p_j^\\prime$',
    make(r) {
      const p = num(...r.pick(PFR)), q = num(...r.pick(PFR)), a = r.int(0, 3), b = r.int(0, 3);
      const pq = fmul(p, q);
      if (r.next() < 0.5) {
        const wrongs = [
          { v: fadd(p, q), why: 'في الاستقلال نضرب الهامشين لا نجمعهما.' },
          { v: fsub(1, pq), why: 'هذا احتمال المتمّم.' },
          { v: fmul(fsub(1, p), q), why: 'استعمل $\\mathbb P(X=' + a + ')$ نفسه لا متمّمه.' },
        ];
        const ch = buildChoices(r, pq, wrongs, [fmul(p, fsub(1, q))]);
        return {
          q: `$X$ و $Y$ متحوّلان **مستقلّان**، $\\mathbb P(X=${a})=${ft(p)}$ و $\\mathbb P(Y=${b})=${ft(q)}$. احسب $p_{${a},${b}}=\\mathbb P\\big((X=${a})\\cap(Y=${b})\\big)$.`, ...ch,
          solution: { steps: [{ t: `الاستقلال: $p_{${a},${b}}=${ft(p)}\\times${ft(q)}$.` }], final: tex(pq) },
          check: { expr: `${fsym(p)}*${fsym(q)}`, value: sympyVal(pq) },
        };
      }
      const wrongs = [
        { v: pq, why: 'المجهول هو الهامش $\\mathbb P(Y=' + b + ')$: نقسم لا نضرب.' },
        { v: fmul(pq, fmul(p, p)), why: 'من $p_{i,j}=p_ip_j^\\prime$ نقسم على $p_i$ مرة واحدة.' },
        { v: fdiv(p, pq), why: 'اقسم $p_{i,j}$ على $p_i$، لا العكس.' },
      ];
      const ch = buildChoices(r, q, wrongs, [fsub(1, q)]);
      return {
        q: `$X$ و $Y$ مستقلّان، $\\mathbb P(X=${a})=${ft(p)}$ و $p_{${a},${b}}=\\mathbb P\\big((X=${a})\\cap(Y=${b})\\big)=${ft(pq)}$. احسب $\\mathbb P(Y=${b})$.`, ...ch,
        solution: { steps: [{ t: `$p_{${a},${b}}=\\mathbb P(X=${a})\\,\\mathbb P(Y=${b})$ ⇐ $\\mathbb P(Y=${b})=\\dfrac{${ft(pq)}}{${ft(p)}}$.` }], final: tex(q) },
        check: { expr: `${fsym(pq)}/${fsym(p)}`, value: sympyVal(q) },
      };
    },
  },

  'prob-binom': {
    lesson: 'prob-binomial',
    title: 'القانون الحدّاني: $\\mathbb P(X=k)$',
    make(r) {
      const n = r.int(3, 6), k = r.int(0, n), p = num(...r.pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [1, 6]]));
      const q = fsub(1, p), Cnk = cBinom(n, k);
      const ans = fmul(Cnk, fmul(fpow(p, k), fpow(q, n - k)));
      const wrongs = [
        { v: fmul(fpow(p, k), fpow(q, n - k)), why: `نسيت عدد الطرق $\\binom{${n}}{${k}}$ لاختيار مواضع النجاحات.` },
        { v: fmul(Cnk, fmul(fpow(p, n - k), fpow(q, k))), why: 'بدّلت الأسّين: أسّ $p$ هو عدد النجاحات $k$.' },
        { v: fmul(Cnk, fpow(p, k)), why: `لا تنسَ احتمال الإخفاقات $q^{${n - k}}$.` },
      ];
      const ch = buildChoices(r, ans, wrongs, [fmul(k, fmul(p, fpow(q, n - 1)))]);
      return {
        q: `يصيب رامٍ الهدف باحتمال $${ft(p)}$ في كل رمية، والرميات مستقلّة. يرمي $${n}$ رميات، و $X$ عدد الإصابات. احسب $\\mathbb P(X=${k})$.`, ...ch,
        solution: { steps: [{ t: `$X\\sim\\mathcal B\\left(${n},${ft(p)}\\right)$: $\\mathbb P(X=${k})=\\binom{${n}}{${k}}\\left(${ft(p)}\\right)^{${k}}\\left(${ft(q)}\\right)^{${n - k}}$.` }, { t: `$=${Cnk}\\times${ft(fpow(p, k))}\\times${ft(fpow(q, n - k))}$.` }], final: tex(ans) },
        check: { expr: `binomial(${n},${k})*${fsym(p)}**${k}*(1-${fsym(p)})**${n - k}`, value: sympyVal(ans) },
      };
    },
  },

  'prob-atleast': {
    lesson: 'prob-binomial',
    title: '«مرة على الأقل»: $1-q^n$',
    make(r) {
      const n = r.int(2, 6), p = num(...r.pick([[1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [2, 5], [2, 3]]));
      const q = fsub(1, p), ans = fsub(1, fpow(q, n));
      const wrongs = [
        { v: fpow(q, n), why: 'هذا احتمال المتمّم «ولا مرة».' },
        { v: fsub(1, fpow(p, n)), why: 'المتمّم هو «لا نجاح إطلاقاً»: $q^n$ لا $p^n$.' },
        { v: fmul(n, fmul(p, fpow(q, n - 1))), why: 'هذا «مرة واحدة فقط».' },
      ];
      const ch = buildChoices(r, ans, wrongs, [fmul(n, p)]);
      const ctx = p.n === 1 && p.d === 6 ? `نلقي حجر نرد متوازناً $${n}$ مرات. ما احتمال ظهور الوجه $6$ مرة واحدة على الأقل؟`
        : p.n === 1 && p.d === 2 ? `نلقي قطعة نقود متوازنة $${n}$ مرات. ما احتمال ظهور $H$ مرة واحدة على الأقل؟`
          : `احتمال نجاح تجربة $${ft(p)}$، ونكرّرها $${n}$ مرات على نحو مستقل. ما احتمال نجاحها مرة واحدة على الأقل؟`;
      return {
        q: ctx, ...ch,
        solution: { steps: [{ t: `المتمّم: «لا نجاح في المرات كلها»: $\\left(${ft(q)}\\right)^{${n}}=${ft(fpow(q, n))}$.` }, { t: `$\\mathbb P(X\\ge1)=1-${ft(fpow(q, n))}$.` }], final: tex(ans) },
        check: { expr: `1-(1-${fsym(p)})**${n}`, value: sympyVal(ans) },
      };
    },
  },
};

export function templatesFor(lessonId) {
  return Object.entries(TEMPLATES).filter(([, t]) => t.lesson === lessonId).map(([id, t]) => ({ id, title: t.title }));
}

export function generate(templateId, seed) {
  const t = TEMPLATES[templateId];
  if (!t) return null;
  const out = t.make(rng(seed));
  return { id: `gen:${templateId}:${seed}`, type: 'mcq', generated: true, template: templateId, seed, ...out };
}

export const TEMPLATE_IDS = Object.keys(TEMPLATES);
