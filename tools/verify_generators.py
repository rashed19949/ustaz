"""يتحقق أن كل سؤال مولَّد جوابه صحيح رياضياً (SymPy) وأن خياراته الأربعة مختلفة.
الاستعمال:  node tools/dump_generated.mjs 300 | python3 tools/verify_generators.py
"""
import json, sys
from sympy import symbols, limit, sympify, oo, Rational, sqrt, summation, simplify, diff, solve  # noqa: F401

x = symbols('x', real=True)
n = symbols('n', integer=True)
M = symbols('M')
items = json.load(sys.stdin)
bad = 0
for it in items:
    c = it['check']
    expr = sympify(c['expr'], locals={'x': x, 'n': n, 'M': M, 'sqrt': sqrt, 'summation': summation, 'Rational': Rational, 'diff': diff, 'solve': solve})
    if 'dir' in c:  # نهاية
        got = limit(expr, x, oo if c['dir'] == 'oo' else -oo)
    else:           # قيمة محسوبة بطريقة مستقلة (مجموع، حدّ…)
        got = simplify(expr.doit())
    want = sympify(c['value'])
    problems = []
    if got != want:
        problems.append(f'limit={got} but answer={want}')
    if it['nchoices'] != 4:
        problems.append(f'{it["nchoices"]} distinct choices')
    if not (0 <= it['answer'] < len(it['choices'])):
        problems.append('answer index out of range')
    if problems:
        bad += 1
        print('FAIL', it['id'], c['expr'], c.get('dir', ''), '|', '; '.join(problems))
print(f'checked {len(items)} generated questions, {bad} failed')
sys.exit(1 if bad else 0)
