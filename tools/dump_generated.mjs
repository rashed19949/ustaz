// يولّد عينات من كل قالب ويكتبها JSON لتتحقق منها verify_generators.py بـ SymPy
import { generate, TEMPLATE_IDS } from '../public_html/assets/js/generator.js';
const n = Number(process.argv[2] || 200);
const out = [];
for (const id of TEMPLATE_IDS) for (let seed = 1; seed <= n; seed++) {
  const g = generate(id, seed);
  out.push({ id: g.id, check: g.check, choices: g.choices, answer: g.answer, nchoices: new Set(g.choices).size });
}
process.stdout.write(JSON.stringify(out));
