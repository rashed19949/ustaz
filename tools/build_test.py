"""يبني نسخة تجريبية ثابتة (بدون PHP) في dist-test/ لتُنشر كصفحة Claude أو على أي استضافة ملفات.
المحتوى يُقرأ مباشرة من content/، و«الأستاذ» يستعمل Claude بدل Gemini، والاشتراك مفتوح.
الاستعمال:  python3 tools/build_test.py
"""
import os
import re
import shutil

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(ROOT, 'public_html')
OUT = os.path.join(ROOT, 'dist-test')

shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT)
for d in ('assets/js', 'content/lessons', 'content/exams', 'icons'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)

def copy(rel):
    shutil.copy(os.path.join(SRC, rel), os.path.join(OUT, rel))

for f in os.listdir(os.path.join(SRC, 'assets/js')):
    copy(f'assets/js/{f}')
for rel in ('content/curriculum.json', 'content/index.json', 'icons/icon.svg'):
    copy(rel)
for sub in ('lessons', 'exams'):
    for f in os.listdir(os.path.join(SRC, 'content', sub)):
        if f.endswith('.json'):
            copy(f'content/{sub}/{f}')

# المكتبات والخطوط تُنشر كملفات الصفحة نفسها، فلا تعتمد على أي موقع خارجي
copy('assets/style.css')
shutil.copytree(os.path.join(SRC, 'assets/vendor'), os.path.join(OUT, 'assets/vendor'),
                ignore=lambda d, names: [n for n in names if n.endswith(('.woff', '.ttf'))])

html = open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()
html = html.replace('<script src="assets/vendor/marked.min.js"></script>',
                    '<script src="assets/vendor/marked.min.js"></script>\n<script>window.USTAZ_STATIC = true;</script>')
html = re.sub(r'<link rel="manifest"[^>]*>\n?', '', html)
html = re.sub(r'<link rel="apple-touch-icon"[^>]*>\n?', '', html)
html = html.replace('<title>أستاذ – رياضيات البكالوريا العلمي</title>',
    '<title>أستاذ – رياضيات البكالوريا العلمي (نسخة تجريبية)</title>\n'
    '<meta name="claude:search" content="منصة عربية لتعلّم رياضيات البكالوريا العلمي في سوريا على الموبايل. '
    'فيها خطة يومية، ودروس على خطوات مع أمثلة محلولة وتمارين تشرح الغلط، وحلول تمارين الكتاب، وأسئلة دورات وامتحان بوقت. '
    'تصميم أخضر وبرتقالي مع شريط تنقل سفلي، مثل تطبيقات الدراسة.">')
assert 'USTAZ_STATIC' in html
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)
files = sorted(os.path.relpath(os.path.join(dp, f), OUT) for dp, _, fs in os.walk(OUT) for f in fs)
print(len(files), 'files'); print('\n'.join(files))
