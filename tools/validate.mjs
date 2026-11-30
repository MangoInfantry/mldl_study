// 문제 데이터 검사: node tools/validate.mjs
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const sections = JSON.parse(read('data/sections.json'));
const errors = [];
const ids = new Set();
const texts = new Set();
const filled = (v) => typeof v === 'string' && v.trim().length > 0;
// 보기를 섞기 때문에 위치를 가리키는 표현은 쓸 수 없다.
const positional = /위의 모두|위 모두|보기 모두|①|②|③|④|[1-4]번 보기/;
const cached = read('sw.js');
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
    for (const key of ['topic', 'question', 'explanation']) if (!filled(q[key])) bad(`${key} 없음`);
    if (!['초급', '중급'].includes(q.level)) bad('level은 초급 또는 중급');
    if (!Array.isArray(q.choices) || q.choices.length !== 4 || !q.choices.every(filled)) bad('보기는 4개의 문자열');
    else if (new Set(q.choices).size !== 4) bad('보기 중복');
    else if (q.choices.some((c) => positional.test(c))) bad('위치를 가리키는 보기');
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad('answer는 0~3');
    if (!Array.isArray(q.choiceNotes) || q.choiceNotes.length !== 4) bad('choiceNotes는 4개');
    else if (q.choiceNotes.some((n, i) => i !== q.answer && !filled(n))) bad('오답 설명 누락');
  }
  total += list.length;
  console.log(`${section.title}: ${list.length}문제`);
}

console.log(`합계: ${total}문제`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('검사 통과');
