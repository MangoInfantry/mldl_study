// 문제 데이터 검사: node tools/validate.mjs
import { readFileSync } from "node:fs";
import { z } from "zod";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

const LIMIT = 150; // 해설 항목 하나의 최대 글자 수
const length = (text) => [...text].length;
const filled = z.string().refine((v) => v.trim().length > 0, "비어 있음");
const explained = filled.refine((v) => length(v) <= LIMIT, `${LIMIT}자를 넘음`);
// 보기를 섞기 때문에 위치를 가리키는 표현은 쓸 수 없다.
const positional = /위의 모두|위 모두|보기 모두|①|②|③|④|[1-4]번 보기/;

const schema = z.strictObject({
  id: filled,
  level: z.enum(["초급", "중급"]),
  concept: filled,
  topic: filled,
  question: filled,
  choices: z.array(filled).length(4),
  answer: z.int().min(0).max(3),
  type: z.literal("blank").optional(),
  why: explained, // 정답인 이유
  choiceNotes: z.array(z.string()).length(4), // 보기별 오답 이유. 정답 칸은 ""
  tip: explained, // 한 줄 암기 팁
});

const sections = read("data/sections.json");
const summaries = read("data/concepts.json"); // 개념 → 핵심 한 줄
const errors = [];
const ids = new Set();
const texts = new Set();
const concepts = new Map(); // 개념 → { section, topic, count }
let total = 0;

for (const section of sections) {
  const list = read(`data/${section.file}`);
  for (const q of list) {
    const bad = (msg) => errors.push(`${section.file} ${q.id}: ${msg}`);
    const parsed = schema.safeParse(q);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) bad(`${issue.path.join(".")} ${issue.message}`);
      continue;
    }
    if (ids.has(q.id)) bad("id 중복");
    ids.add(q.id);
    if (texts.has(q.question)) bad("같은 문제가 있음");
    texts.add(q.question);
    if (new Set(q.choices).size !== 4) bad("보기 중복");
    if (q.choices.some((c) => positional.test(c))) bad("위치를 가리키는 보기");
    if (q.type === "blank" && q.question.split("___").length !== 2) bad("빈칸 문제에는 ___가 정확히 1개");

    q.choiceNotes.forEach((note, i) => {
      if (i === q.answer) {
        if (note !== "") bad(`choiceNotes.${i} 정답 칸은 ""`);
      } else if (!explained.safeParse(note).success) {
        bad(`choiceNotes.${i} 오답 이유가 없거나 ${LIMIT}자를 넘음`);
      }
    });
    if (!explained.safeParse(summaries[q.concept]).success) {
      bad(`concepts.json의 핵심 개념이 없거나 ${LIMIT}자를 넘음`);
    }

    const c = concepts.get(q.concept) ?? { section: section.id, topic: q.topic, count: 0 };
    if (c.section !== section.id) bad("같은 개념 이름이 다른 섹션에도 있음");
    if (c.topic !== q.topic) bad("같은 개념의 topic이 서로 다름");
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
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("검사 통과");
