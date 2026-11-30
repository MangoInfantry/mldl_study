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

/** 섹션을 번갈아 가며 뽑아서 모의고사 문제를 고르게 구성한다. */
export function pickExam(questions, count, rand = Math.random) {
  const groups = new Map();
  for (const q of questions) {
    if (!groups.has(q.section)) groups.set(q.section, []);
    groups.get(q.section).push(q);
  }
  const pools = shuffle([...groups.values()], rand).map((g) => shuffle(g, rand));
  const picked = [];
  const target = Math.min(count, questions.length);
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
