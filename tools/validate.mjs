// 문제 데이터 검사: node tools/validate.mjs
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const sections = JSON.parse(read('data/sections.json'));
const errors = [];
const ids = new Set();
const texts = new Set();
const concepts = new Map(); // 개념 → { section, topic, count }
const filled = (v) => typeof v === 'string' && v.trim().length > 0;
// 보기를 섞기 때문에 위치를 가리키는 표현은 쓸 수 없다.
const positional = /위의 모두|위 모두|보기 모두|①|②|③|④|[1-4]번 보기/;
const cached = read('sw.js');
const summaries = JSON.parse(read('data/concepts.json')); // 개념 → 핵심 설명
const EXPLAIN_LIMIT = 200; // 화면의 해설: 맞히면 핵심 설명 + 한 줄 해설, 틀리면 쉬운 해설
if (!cached.includes('data/concepts.json')) errors.push('concepts.json: sw.js의 FILES에 없음');
let total = 0;

for (const section of sections) {
  let list;
  try {
    list = JSON.parse(read(`data/${section.file}`));
  } catch (err) {
    errors.push(`${section.file}: ${err.message}`);
    continue;
  }
  if (!cached.includes(`data/${section.file}`)) errors.push(`${section.file}: sw.js의 FILES에 없음`);
  for (const q of list) {
    const bad = (msg) => errors.push(`${section.file} ${q.id}: ${msg}`);
    if (!filled(q.id)) bad('id 없음');
    if (ids.has(q.id)) bad('id 중복');
    ids.add(q.id);
    if (texts.has(q.question)) bad('같은 문제가 있음');
    texts.add(q.question);
    for (const key of ['concept', 'topic', 'question', 'explanation']) if (!filled(q[key])) bad(`${key} 없음`);
    if (!['초급', '중급'].includes(q.level)) bad('level은 초급 또는 중급');
    if (!Array.isArray(q.choices) || q.choices.length !== 4 || !q.choices.every(filled)) bad('보기는 4개의 문자열');
    else if (new Set(q.choices).size !== 4) bad('보기 중복');
    else if (q.choices.some((c) => positional.test(c))) bad('위치를 가리키는 보기');
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad('answer는 0~3');
    if (q.type === 'blank') {
      if (q.question.split('___').length !== 2) bad('빈칸 문제에는 ___가 정확히 1개');
    } else if (q.type !== undefined) bad('type은 blank만 가능');
    if (!filled(q.easy)) bad('easy(틀렸을 때의 쉬운 해설) 없음');
    else if (q.easy.length > EXPLAIN_LIMIT) bad(`쉬운 해설이 ${q.easy.length}자 (최대 ${EXPLAIN_LIMIT}자)`);
    if (!filled(summaries[q.concept])) bad('concepts.json에 핵심 설명 없음');
    else {
      const length = summaries[q.concept].length + q.explanation.length;
      if (length > EXPLAIN_LIMIT) bad(`해설이 ${length}자 (최대 ${EXPLAIN_LIMIT}자)`);
    }
    const c = concepts.get(q.concept) ?? { section: section.id, topic: q.topic, count: 0 };
    if (c.section !== section.id) bad('같은 개념 이름이 다른 섹션에도 있음');
    if (c.topic !== q.topic) bad('같은 개념의 topic이 서로 다름');
    c.count++;
    concepts.set(q.concept, c);
  }
  total += list.length;
  console.log(`${section.title}: ${list.length}문제, 개념 ${new Set(list.map((q) => q.concept)).size}개`);
}

for (const name of Object.keys(summaries)) {
  if (!concepts.has(name)) errors.push(`concepts.json: 문제가 없는 개념 '${name}'`);
}
for (const [name, c] of concepts) {
  if (c.count < 2) errors.push(`개념 '${name}': 문제가 ${c.count}개뿐 (2개 이상 필요)`);
}

console.log(`합계: ${total}문제, 개념 ${concepts.size}개`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('검사 통과');
