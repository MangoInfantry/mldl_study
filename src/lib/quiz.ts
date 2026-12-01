// 출제·섞기·채점 로직. 화면(DOM)에 의존하지 않는다.
import type { Question } from "./types";

export type Rand = () => number;
export type LearningRecord = { attempts: number; correct: number; last: boolean };
export type Records = Record<string, LearningRecord>;
export type ConceptStatus = "new" | "weak" | "learning" | "mastered";
export type SectionScore = { correct: number; total: number };

export function shuffle<T>(list: readonly T[], rand: Rand = Math.random): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 화면에 보여 줄 보기 순서(원본 인덱스의 배열)를 만든다. */
export function choiceOrder(question: Pick<Question, "choices">, rand: Rand = Math.random) {
  return shuffle(question.choices.map((_, i) => i), rand);
}

export function isCorrect(question: Pick<Question, "answer">, originalIndex: number | undefined) {
  return originalIndex === question.answer;
}

function groupBy<T>(list: readonly T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of list) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

/** { 개념 이름: 그 개념을 묻는 문제들 }. 처음 나온 순서를 유지한다. */
export const byConcept = <T extends { concept: string }>(list: readonly T[]) =>
  groupBy(list, (q) => q.concept);

/** 같은 개념의 문제 중 하나를 고른다. 안 푼 문제, 최근에 틀린 문제, 적게 푼 문제 순. */
export function pickVariant<T extends { id: string }>(
  variants: readonly T[],
  records: Records = {},
  rand: Rand = Math.random,
): T {
  const rank = (q: T): [number, number] => {
    const r = records[q.id];
    return r ? [r.last ? 2 : 1, r.attempts] : [0, 0];
  };
  return shuffle(variants, rand).sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1])[0];
}

export function onePerConcept<T extends { id: string; concept: string }>(
  list: readonly T[],
  records: Records = {},
  rand: Rand = Math.random,
) {
  return [...byConcept(list).values()].map((v) => pickVariant(v, records, rand));
}

/** 같은 개념의 문제가 연달아 나오지 않도록, 개념마다 하나씩 돌아가며 배치한다. */
export function spreadByConcept<T extends { concept: string }>(list: readonly T[]) {
  const queues = [...byConcept(list).values()].map((v) => v.slice());
  const result: T[] = [];
  while (result.length < list.length) {
    for (const queue of queues) {
      const next = queue.shift();
      if (next) result.push(next);
    }
  }
  return result;
}

/** 문제를 무작위 순서로. 같은 개념의 문제는 서로 떨어뜨린다. */
export const randomIds = <T extends { id: string; concept: string }>(
  list: readonly T[],
  rand: Rand = Math.random,
) => spreadByConcept(shuffle(list, rand)).map((q) => q.id);

/**
 * new: 안 푼 개념, weak: 최근에 틀린 문제가 있음,
 * learning: 맞히는 중, mastered: 서로 다른 문제 2개 이상을 맞힘(문제가 1개면 1개).
 */
export function conceptStatus(variants: readonly { id: string }[], records: Records): ConceptStatus {
  const solved = variants.map((q) => records[q.id]).filter(Boolean);
  if (!solved.length) return "new";
  if (solved.some((r) => !r.last)) return "weak";
  return solved.length >= Math.min(2, variants.length) ? "mastered" : "learning";
}

/** 개념 단위 진행 상황. */
export function conceptProgress(list: readonly { id: string; concept: string }[], records: Records) {
  const groups = [...byConcept(list).values()];
  return {
    total: groups.length,
    mastered: groups.filter((v) => conceptStatus(v, records) === "mastered").length,
  };
}

/** 한 개념은 한 번만, 섹션은 번갈아 가며 뽑아서 시험을 구성한다. */
export function pickExam<T extends { id: string; concept: string; section: string }>(
  list: readonly T[],
  count: number,
  rand: Rand = Math.random,
  records: Records = {},
) {
  const candidates = onePerConcept(list, records, rand);
  const pools = shuffle([...groupBy(candidates, (q) => q.section).values()], rand).map((g) =>
    shuffle(g, rand),
  );
  const picked: T[] = [];
  const target = Math.min(count, candidates.length);
  while (picked.length < target) {
    for (const pool of pools) {
      const next = picked.length < target ? pool.pop() : undefined;
      if (next) picked.push(next);
    }
  }
  return shuffle(picked, rand);
}

/** answers: { 문제ID: 고른 원본 인덱스 }. 안 푼 문제는 오답으로 센다. */
export function gradeExam(
  list: readonly Pick<Question, "id" | "section" | "answer">[],
  answers: Record<string, number>,
) {
  const bySection: Record<string, SectionScore> = {};
  const wrong: string[] = [];
  let correct = 0;
  for (const q of list) {
    const s = (bySection[q.section] ??= { correct: 0, total: 0 });
    s.total++;
    if (isCorrect(q, answers[q.id])) {
      s.correct++;
      correct++;
    } else {
      wrong.push(q.id);
    }
  }
  const total = list.length;
  const score = total ? Math.round((correct / total) * 100) : 0;
  return { correct, total, score, bySection, wrong };
}

/** 정답 비율이 가장 낮은 섹션. 같으면 앞 단계, 모두 맞히면 null. order는 섹션 ID의 학습 순서. */
export function recommendSection(bySection: Record<string, SectionScore>, order: readonly string[]) {
  let best: string | null = null;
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
