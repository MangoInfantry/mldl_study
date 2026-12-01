// 학습 기록의 형태, 갱신 규칙, 저장된 값 검사. 화면과 저장소에 의존하지 않는다.
import { z } from "zod";
import { choiceOrder, type Rand } from "./quiz";
import type { Question } from "./types";

export const LEGACY_KEY = "ds-quiz-state-v1"; // 예전 앱의 기록. 읽기만 하고 지우지 않는다.
export const STORAGE_KEY = "ds-quiz-state-v2";

export type TestKind = "diag" | "mock";

export const TESTS: Record<TestKind, { name: string; count: number }> = {
  diag: { name: "수준 진단", count: 12 },
  mock: { name: "모의고사", count: 20 },
};

const recordSchema = z.object({ attempts: z.number(), correct: z.number(), last: z.boolean() });
const wrongSchema = z.object({ at: z.number(), picked: z.number().nullable() });

const sessionSchema = z.object({
  title: z.string(),
  ids: z.array(z.string()),
  orders: z.record(z.string(), z.array(z.number())),
  answers: z.record(z.string(), z.number()),
  index: z.number(),
  /** 나가기를 누르면 돌아갈 화면 */
  from: z.string().optional(),
});
const resultSchema = sessionSchema.extend({ at: z.number() });

export const progressSchema = z.object({
  records: z.record(z.string(), recordSchema),
  wrong: z.record(z.string(), wrongSchema),
  bookmarks: z.record(z.string(), z.number()),
  study: sessionSchema.nullable(),
  tests: z.object({ diag: sessionSchema.optional(), mock: sessionSchema.optional() }),
  results: z.object({ diag: resultSchema.optional(), mock: resultSchema.optional() }),
});

export type WrongEntry = z.infer<typeof wrongSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type TestResult = z.infer<typeof resultSchema>;
export type Progress = z.infer<typeof progressSchema>;

export function emptyProgress(): Progress {
  return { records: {}, wrong: {}, bookmarks: {}, study: null, tests: {}, results: {} };
}

/**
 * 예전 앱(v1)의 기록에서 풀이 기록, 오답, 북마크를 옮긴다.
 * 진행 중이던 학습·시험은 형식이 달라 옮기지 않는다. 형식이 다르면 null.
 */
export function fromLegacy(data: unknown): Progress | null {
  const legacy = z
    .object({
      version: z.literal(1),
      records: z.record(z.string(), recordSchema),
      wrong: z.record(z.string(), z.number()).catch({}),
      bookmarks: z.record(z.string(), z.number()).catch({}),
    })
    .safeParse(data);
  if (!legacy.success) return null;
  const { records, wrong, bookmarks } = legacy.data;
  return {
    ...emptyProgress(),
    records,
    bookmarks,
    wrong: Object.fromEntries(Object.entries(wrong).map(([id, at]) => [id, { at, picked: null }])),
  };
}

/** 틀리면 오답노트에 넣고, 맞히면 오답노트에서 뺀다. */
export function recordAnswer(
  state: Pick<Progress, "records" | "wrong">,
  id: string,
  correct: boolean,
  picked: number,
  now = Date.now(),
): Pick<Progress, "records" | "wrong"> {
  const prev = state.records[id] ?? { attempts: 0, correct: 0, last: false };
  const records = {
    ...state.records,
    [id]: { attempts: prev.attempts + 1, correct: prev.correct + (correct ? 1 : 0), last: correct },
  };
  const wrong = { ...state.wrong };
  if (correct) delete wrong[id];
  else wrong[id] = { at: now, picked };
  return { records, wrong };
}

export function toggleBookmark(bookmarks: Record<string, number>, id: string, now = Date.now()) {
  const next = { ...bookmarks };
  if (next[id]) delete next[id];
  else next[id] = now;
  return next;
}

export function createSession(title: string, list: readonly Question[], rand: Rand = Math.random): Session {
  return {
    title,
    ids: list.map((q) => q.id),
    orders: Object.fromEntries(list.map((q) => [q.id, choiceOrder(q, rand)])),
    answers: {},
    index: 0,
  };
}

/** 문제 파일이 바뀌어 더는 보여 줄 수 없는 세션인지 확인한다. */
export function isSessionValid(session: Session, byId: ReadonlyMap<string, Question>) {
  return session.ids.every((id) => {
    const q = byId.get(id);
    return q !== undefined && session.orders[id]?.length === q.choices.length;
  });
}

/** 저장 시각이 최신인 것부터. 문제 파일에서 사라진 ID는 뺀다. */
export function latestIds<T>(
  source: Record<string, T>,
  time: (value: T) => number,
  byId: ReadonlyMap<string, unknown>,
) {
  return Object.keys(source)
    .filter((id) => byId.has(id))
    .sort((a, b) => time(source[b]) - time(source[a]));
}
