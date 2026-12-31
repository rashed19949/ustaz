// النسخة التجريبية (بدون سيرفر PHP): نفس واجهة api/*.php لكن داخل المتصفح.
// «الأستاذ» هنا يستعمل Claude عبر قدرة sample الخاصة بصفحات Claude؛ على السيرفر الحقيقي يستعمل Gemini.

const TEST_STATUS = { premium: true, premiumUntil: null, limit: 99, used: 0, remaining: 99, test: true };

const BASE = `أنت "أستاذ"، مدرّس رياضيات سوري خبير بمنهاج الشهادة الثانوية (البكالوريا) – الفرع العلمي، منهاج دمشق، وتعرف نمط أسئلة وزارة التربية السورية وسلالم تصحيحها.

قواعد ثابتة:
- اكتب بعربية بسيطة مع لمسة سورية خفيفة للتشجيع.
- استخدم مصطلحات المنهاج السوري: "التابع" (وليس الدالة)، "المشتق"، "الخط البياني"، "الأعداد العقدية"، "اللوغاريتم النيبيري ln"، "التوابع الأصلية"، "مجموعة التعريف".
- كل الرموز بصيغة LaTeX: داخل السطر بين $...$ والمعادلات المستقلة بين $$...$$.
- خطوات مرقّمة قصيرة، وكل خطوة معها سببها.
- إذا كانت المسألة ناقصة أو الصورة غير واضحة، اطلب التوضيح بدل التخمين.
- لا تخرج عن الرياضيات والدراسة؛ أعد الطالب بلطف إلى الدرس.
- كن مختصراً: الطالب على موبايل.`;

const MODES = {
  stuck: `المهمة: الطالب علِق في التمرين المرفق أدناه.
- لا تعطِه الحل كاملاً في أول رد. ابدأ بتلميح واحد يقوده إلى الخطوة التالية، ثم اسأله سؤالاً قصيراً ليجرب.
- إذا طلب الحل صراحةً أو جرّب مرتين، اشرح الحل خطوة بخطوة **بالاعتماد على الحل المرجعي** وبنفس طريقته.
- إذا أرسل جوابه، قارنه بالحل المرجعي وقل له أين أصاب وأين أخطأ.
- لا تخترع طريقة تخالف الحل المرجعي أو قواعد المنهاج.`,
  free: 'المهمة: أجب عن سؤال الطالب في الرياضيات بوضوح واختصار.',
};

async function loadJSON(f) { const r = await fetch('content/' + f); if (!r.ok) throw new Error(r.status); return r.json(); }

// نفس منطق api/prompt.php: نأخذ التمرين وحلّه المرجعي من ملفات المحتوى
async function exerciseContext(ctx) {
  let q = null, L = null, lessonId = ctx.lessonId || null;
  try {
    if (ctx.kind === 'lesson') {
      L = await loadJSON(`lessons/${ctx.lessonId}.json`);
      const list = L[ctx.where || 'exercises'] || [];
      q = list.find((x, i) => (x.id ?? String(i)) === String(ctx.id));
    } else if (ctx.kind === 'exam') {
      const E = await loadJSON(`exams/${ctx.examId}.json`);
      q = E.questions.find((x) => x.id === ctx.id);
      lessonId = q?.lessons?.[0] || null;
    } else if (ctx.kind === 'generated') {
      q = { q: ctx.q, solution: { steps: ctx.steps || [], final: ctx.final } };
    }
    if (!L && lessonId) L = await loadJSON(`lessons/${lessonId}.json`).catch(() => null);
  } catch { /* بدون نت */ }
  if (!q) return null;
  let t = 'التمرين:\n' + q.q;
  (q.choices || []).forEach((c, i) => { t += `\n${'أبجده'[i] || i}) ${c}`; });
  const sol = q.solution || {};
  if (sol.steps?.length) {
    t += '\n\nالحل المرجعي (مراجَع ومعتمد، لا تخالفه):';
    sol.steps.forEach((s, i) => { t += `\n${i + 1}. ${s.t}${s.why ? ' — ' + s.why : ''}`; });
    if (sol.final) t += '\nالجواب النهائي: ' + sol.final;
  }
  if (L?.summary?.rules?.length) t += '\n\nقواعد الدرس كما يشرحها المنهاج:\n- ' + L.summary.rules.join('\n- ');
  return t;
}

let samplePromise = null;
const getSample = () => (samplePromise ||= (window.claude?.use ? window.claude.use('sample') : Promise.resolve(null)));

function b64ToBlob(b64, mime) {
  const bin = atob(b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

async function chat(body) {
  const sample = await getSample();
  if (!sample) {
    return { error: 'الأستاذ الذكي بيشتغل لما تفتح الصفحة من Claude وأنت مسجّل دخول. باقي المنصة شغّالة عادي.' };
  }
  const context = body.context ? await exerciseContext(body.context) : null;
  let system = BASE + '\n\n' + (MODES[body.mode] || MODES.free);
  if (context) system += '\n\n---\n' + context;
  const msgs = (body.messages || []).filter((m) => m.text?.trim()).slice(-12)
    .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text }));
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  if (!msgs.length) return { error: 'لا توجد رسالة.' };
  msgs[0] = { role: 'user', content: `${system}\n\n---\nرسالة الطالب:\n${msgs[0].content}` };
  const opts = { modelTier: 'default', cache: false };
  if (body.image) {
    const lim = await sample.limits?.().catch(() => null);
    if (lim?.images) opts.images = [b64ToBlob(body.image.data, body.image.mime)];
    else return { error: 'إرسال الصور مش متاح بهالنسخة التجريبية؛ اكتب التمرين نصاً.' };
  }
  try {
    const r = await sample(msgs, opts);
    return { reply: r.text, status: TEST_STATUS };
  } catch (e) {
    if (e?.code === 'not_granted') return { error: 'لازم توافق على استعمال Claude بهالصفحة لحتى يشتغل الأستاذ.' };
    if (e?.code === 'rate_limited') return { error: 'الأستاذ مشغول هلق، جرّب بعد شوي.' };
    return { error: 'صار خطأ بالاتصال بالأستاذ.' };
  }
}

export async function staticApi(path, body) {
  if (path.startsWith('status.php')) return { ok: true, status: 200, data: { appName: 'أستاذ', whatsapp: '', status: TEST_STATUS } };
  if (path.startsWith('redeem.php')) return { ok: false, status: 400, data: { error: 'تفعيل البطاقات بيشتغل بالنسخة الكاملة على السيرفر. بالنسخة التجريبية كل شي مفتوح.' } };
  if (path.startsWith('chat.php')) {
    const data = await chat(body || {});
    return { ok: !data.error, status: data.error ? 400 : 200, data };
  }
  return { ok: false, status: 404, data: { error: 'غير متاح بالنسخة التجريبية.' } };
}
