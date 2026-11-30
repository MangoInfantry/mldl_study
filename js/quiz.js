// 출제·섞기·채점 로직. 화면(DOM)에 의존하지 않는다.

export function shuffle(list, rand = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 화면에 보여 줄 보기 순서(원본 인덱스의 배열)를 만든다. */
export function choiceOrder(question, rand = Math.random) {
  return shuffle(question.choices.map((_, i) => i), rand);
}

export function isCorrect(question, originalIndex) {
  return originalIndex === question.answer;
}

function groupBy(list, key) {
  const groups = new Map();
  for (const item of list) {
    if (!groups.has(item[key])) groups.set(item[key], []);
    groups.get(item[key]).push(item);
  }
  return groups;
}

/** { 개념 이름: 그 개념을 묻는 문제들 }. 처음 나온 순서를 유지한다. */
export const byConcept = (questions) => groupBy(questions, 'concept');

/** 같은 개념의 문제 중 하나를 고른다. 안 푼 문제, 최근에 틀린 문제, 적게 푼 문제 순. */
export function pickVariant(variants, records = {}, rand = Math.random) {
  const rank = (q) => {
    const r = records[q.id];
    if (!r) return [0, 0];
    return [r.last ? 2 : 1, r.attempts];
  };
  return shuffle(variants, rand).sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1])[0];
}

export function onePerConcept(questions, records = {}, rand = Math.random) {
  return [...byConcept(questions).values()].map((v) => pickVariant(v, records, rand));
}

/** 같은 개념의 문제가 연달아 나오지 않도록, 개념마다 하나씩 돌아가며 배치한다. */
export function spreadByConcept(questions) {
  const queues = [...byConcept(questions).values()].map((v) => v.slice());
  const result = [];
  while (result.length < questions.length) {
    for (const queue of queues) {
      if (queue.length) result.push(queue.shift());
    }
  }
  return result;
}

/**
 * new: 안 푼 개념, weak: 최근에 틀린 문제가 있음,
 * learning: 맞히는 중, mastered: 서로 다른 문제 2개 이상을 맞힘(문제가 1개면 1개).
 */
export function conceptStatus(variants, records) {
  const solved = variants.map((q) => records[q.id]).filter(Boolean);
  if (!solved.length) return 'new';
  if (solved.some((r) => !r.last)) return 'weak';
  return solved.length >= Math.min(2, variants.length) ? 'mastered' : 'learning';
}

/** 한 개념은 한 번만, 섹션은 번갈아 가며 뽑아서 모의고사를 구성한다. */
export function pickExam(questions, count, rand = Math.random, records = {}) {
  const candidates = onePerConcept(questions, records, rand);
  const pools = shuffle([...groupBy(candidates, 'section').values()], rand).map((g) => shuffle(g, rand));
  const picked = [];
  const target = Math.min(count, candidates.length);
  while (picked.length < target) {
    for (const pool of pools) {
      if (picked.length < target && pool.length) picked.push(pool.pop());
    }
  }
  return shuffle(picked, rand);
}

/** answers: { 문제ID: 고른 원본 인덱스 }. 안 푼 문제는 오답으로 센다. */
export function gradeExam(questions, answers) {
  const bySection = {};
  const wrong = [];
  let correct = 0;
  for (const q of questions) {
    const s = (bySection[q.section] ??= { correct: 0, total: 0 });
    s.total++;
    if (isCorrect(q, answers[q.id])) {
      s.correct++;
      correct++;
    } else {
      wrong.push(q.id);
    }
  }
  const total = questions.length;
  const score = total ? Math.round((correct / total) * 100) : 0;
  return { correct, total, score, bySection, wrong };
}

/** 정답 비율이 가장 낮은 섹션. 같으면 앞 단계, 모두 맞히면 null. order는 섹션 ID의 학습 순서. */
export function recommendSection(bySection, order) {
  let best = null;
  let lowest = 1;
  for (const id of order) {
    const s = bySection[id];
    if (s && s.correct / s.total < lowest) {
      best = id;
      lowest = s.correct / s.total;
    }
  }
  return best;
}

export function sectionStats(questions, records) {
  let solved = 0;
  let correct = 0;
  for (const q of questions) {
    const r = records[q.id];
    if (!r) continue;
    solved++;
    if (r.last) correct++;
  }
  return {
    total: questions.length,
    solved,
    correct,
    progress: questions.length ? Math.round((solved / questions.length) * 100) : 0,
    accuracy: solved ? Math.round((correct / solved) * 100) : 0,
  };
}
