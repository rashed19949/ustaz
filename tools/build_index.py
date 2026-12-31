"""يفحص ملفات المحتوى ويبني content/index.json.

الاستعمال:  python3 tools/build_index.py
يتوقف بخطأ إذا وجد مشكلة (سؤال بلا جواب، خيار غير موجود، درس غير معروف، سلم لا يساوي العلامة...).
شغّله بعد كل تعديل على المحتوى وقبل الرفع.
"""
import glob
import hashlib
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public_html', 'content')
errors = []


def err(where, msg):
    errors.append(f'{where}: {msg}')


def load(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:  # noqa: BLE001
        err(os.path.relpath(path, ROOT), f'JSON غير صالح: {e}')
        return None


def check_question(where, q, lesson_ids):
    t = q.get('type')
    if t not in ('mcq', 'numeric', 'written'):
        err(where, f'نوع غير معروف: {t}')
    if not q.get('q'):
        err(where, 'نص السؤال فارغ')
    if t == 'mcq':
        ch = q.get('choices') or []
        if len(ch) < 2:
            err(where, 'أقل من خيارين')
        if not isinstance(q.get('answer'), int) or not (0 <= q['answer'] < len(ch)):
            err(where, 'رقم الجواب خارج الخيارات (الترقيم يبدأ من 0)')
        for k in (q.get('mistakes') or {}):
            if not k.isdigit() or int(k) >= len(ch):
                err(where, f'شرح خطأ لخيار غير موجود: {k}')
            elif int(k) == q.get('answer'):
                err(where, 'شرح خطأ مربوط بالجواب الصحيح')
    if t == 'numeric' and not str(q.get('answer', '')).strip():
        err(where, 'سؤال رقمي بلا جواب')
    sol = q.get('solution') or {}
    if not sol.get('steps'):
        err(where, 'لا يوجد حل مكتوب (solution.steps)')
    if t == 'written':
        rub = sol.get('rubric') or []
        if not rub:
            err(where, 'سؤال مكتوب بلا سلم تصحيح (solution.rubric)')
        elif q.get('marks') is not None and sum(r.get('marks', 0) for r in rub) != q['marks']:
            err(where, f'مجموع سلم التصحيح {sum(r.get("marks", 0) for r in rub)} لا يساوي علامة السؤال {q["marks"]}')
    for lid in q.get('lessons', []):
        if lid not in lesson_ids:
            err(where, f'درس غير موجود في المنهاج: {lid}')


curriculum = load(os.path.join(ROOT, 'curriculum.json'))
lesson_ids, ready = set(), []
for u in curriculum['units']:
    for l in u['lessons']:
        if l['id'] in lesson_ids:
            err('curriculum.json', f'معرّف درس مكرر: {l["id"]}')
        lesson_ids.add(l['id'])
        if l.get('status') == 'ready':
            ready.append(l['id'])

textbook = []
for lid in ready:
    path = os.path.join(ROOT, 'lessons', f'{lid}.json')
    if not os.path.exists(path):
        err('curriculum.json', f'الدرس {lid} مكتوب ready لكن ملفه غير موجود')
        continue
    L = load(path)
    if not L:
        continue
    if L.get('id') != lid:
        err(f'lessons/{lid}.json', 'المعرّف داخل الملف لا يطابق اسم الملف')
    ex_ids = set()
    for x in L.get('exercises', []):
        if x['id'] in ex_ids:
            err(f'lessons/{lid}.json', f'تمرين مكرر {x["id"]}')
        ex_ids.add(x['id'])
        check_question(f'lessons/{lid}.json#{x["id"]}', x, lesson_ids)
    for m in L.get('mastery', {}).get('exercises', []):
        if m not in ex_ids:
            err(f'lessons/{lid}.json', f'اختبار الإتقان يشير إلى تمرين غير موجود: {m}')
    VIS_TYPES = {'sequence', 'function', 'chain', 'bars', 'gauss', 'cobweb', 'domino', 'primes', 'epsilon', 'approach', 'ivt', 'secant', 'slope', 'seqeps', 'lnprod', 'area', 'antideriv', 'space', 'geo', 'tree', 'cells', 'pascal', 'ptree', 'psquare', 'dist', 'joint'}
    holders = [('summary', L.get('summary') or {})] + [(f"section:{x.get('id')}", x) for x in L.get('sections', [])] \
        + [(f'example{i + 1}', x) for i, x in enumerate(L.get('examples', []))]
    for where, holder in holders:
        vs = holder.get('visual')
        for v in (vs if isinstance(vs, list) else [vs] if vs else []):
            if v.get('type') not in VIS_TYPES:
                err(f'lessons/{lid}.json#{where}', f'نوع رسم غير معروف: {v.get("type")}')
    for i, t in enumerate(L.get('textbook', [])):
        if not t.get('solution', {}).get('steps'):
            err(f'lessons/{lid}.json#textbook{i}', 'تمرين كتاب بلا حل')
        part = t.get('part') or (L.get('book') or {}).get('part') or 1
        textbook.append({'part': part, 'page': t.get('page'), 'number': t.get('number'), 'sub': t.get('sub'),
                         'lesson': lid, 'i': i, 'sample': bool(t.get('sample'))})

exams, by_lesson, freq = [], {}, {}
for path in sorted(glob.glob(os.path.join(ROOT, 'exams', '*.json'))):
    if os.path.basename(path) == 'index.json':
        continue
    E = load(path)
    if not E:
        continue
    where = f'exams/{os.path.basename(path)}'
    total = 0
    for q in E.get('questions', []):
        check_question(f'{where}#{q.get("id")}', q, lesson_ids)
        total += q.get('marks', 0)
        if E.get('kind') == 'book':  # اختبارات الكتاب ليست دورات: لا تدخل «الأكثر تكراراً»
            continue
        for lid in q.get('lessons', []):
            by_lesson.setdefault(lid, []).append({'exam': E['id'], 'q': q['id']})
            freq.setdefault(lid, set()).add(E['id'])
    exams.append({k: E.get(k) for k in ('id', 'title', 'year', 'session', 'kind', 'sample', 'duration')} | {
        'count': len(E.get('questions', [])), 'marks': total})

exams.sort(key=lambda e: (2 if e.get('sample') else 1 if e.get('kind') == 'book' else 0, -(e['year'] or 0), e['title']))  # الدورات، ثم اختبارات الكتاب، ثم العيّنات
n_papers = len([e for e in exams if e.get('kind') != 'book'])
frequency = sorted(
    [{'lesson': lid, 'papers': len(p), 'questions': len(by_lesson[lid])} for lid, p in freq.items()],
    key=lambda r: (-r['papers'], -r['questions']))

# حماية: «\\n» حرفية داخل نص (جدول markdown انكسر بسلسلة خام)
for path in glob.glob(os.path.join(ROOT, 'lessons', '*.json')) + glob.glob(os.path.join(ROOT, 'exams', '*.json')):
    if '\\\\n|' in open(path, encoding='utf-8').read():
        err(os.path.relpath(path, ROOT), 'سطر جدول فيه \\n حرفية بدل سطر جديد')

if errors:
    print('وُجدت مشاكل في المحتوى:')
    for e in errors:
        print(' -', e)
    sys.exit(1)

index = {'ready': ready, 'exams': exams, 'papers': n_papers, 'byLesson': by_lesson,
         'frequency': frequency, 'textbook': textbook}
blob = json.dumps(index, ensure_ascii=False, sort_keys=True)
index['version'] = hashlib.sha1(blob.encode()).hexdigest()[:10]
with open(os.path.join(ROOT, 'index.json'), 'w', encoding='utf-8') as f:
    json.dump(index, f, ensure_ascii=False, indent=1)
print(f'OK: {len(ready)} درس جاهز، {n_papers} ورقة امتحان، {len(exams) - n_papers} اختبار من الكتاب، {len(textbook)} تمرين كتاب. version={index["version"]}')
