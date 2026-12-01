"use client";

import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import {
  createSession,
  emptyProgress,
  fromLegacy,
  isSessionValid,
  LEGACY_KEY,
  progressSchema,
  recordAnswer,
  STORAGE_KEY,
  TESTS,
  toggleBookmark,
  type Progress,
  type Session,
  type TestKind,
} from "@/lib/progress";
import { isCorrect, pickExam } from "@/lib/quiz";
import { questionById, questions } from "@/lib/questions";

type Actions = {
  toggleBookmark: (id: string) => void;
  startStudy: (title: string, ids: string[]) => void;
  answerStudy: (picked: number) => void;
  nextStudy: () => void;
  endStudy: () => void;
  startTest: (kind: TestKind) => void;
  answerTest: (kind: TestKind, picked: number) => void;
  moveTest: (kind: TestKind, index: number) => void;
  submitTest: (kind: TestKind) => void;
};

type Status = { hydrated: boolean; saveFailed: boolean };

export type AppState = Progress & Status & Actions;

const readJson = (key: string): unknown => {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};

/** 저장된 값을 검사해서 읽는다. 새 기록이 없으면 예전 앱의 기록을 옮긴다. */
export const progressStorage: PersistStorage<Progress> = {
  getItem: () => {
    const saved = progressSchema.safeParse(readJson(STORAGE_KEY));
    const progress = saved.success ? saved.data : fromLegacy(readJson(LEGACY_KEY));
    return progress ? { state: progress, version: 0 } : null;
  },
  setItem: (_name, value) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value.state));
    } catch {
      // setState는 저장을 다시 부르므로, 처음 실패했을 때만 알린다.
      if (!useAppStore.getState().saveFailed) useAppStore.setState({ saveFailed: true });
    }
  },
  removeItem: () => window.localStorage.removeItem(STORAGE_KEY),
};

/** 문제 파일이 바뀌어 쓸 수 없게 된 세션은 버린다. */
const keepValid = <T extends Session>(session: T | null | undefined) =>
  session && isSessionValid(session, questionById) ? session : undefined;

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      ...emptyProgress(),
      hydrated: false,
      saveFailed: false,

      toggleBookmark: (id) => set((s) => ({ bookmarks: toggleBookmark(s.bookmarks, id) })),

      startStudy: (title, ids) => {
        const list = ids.flatMap((id) => questionById.get(id) ?? []);
        if (list.length) set({ study: createSession(title, list) });
      },
      answerStudy: (picked) =>
        set((s) => {
          const study = s.study;
          const q = study && questionById.get(study.ids[study.index]);
          if (!study || !q || q.id in study.answers) return s;
          return {
            study: { ...study, answers: { ...study.answers, [q.id]: picked } },
            ...recordAnswer(s, q.id, isCorrect(q, picked), picked),
          };
        }),
      // index가 문제 수와 같아지면 풀이 완료 화면이다.
      nextStudy: () =>
        set((s) =>
          s.study ? { study: { ...s.study, index: Math.min(s.study.index + 1, s.study.ids.length) } } : s,
        ),
      endStudy: () => set({ study: null }),

      startTest: (kind) =>
        set((s) => {
          const list = pickExam(questions, TESTS[kind].count, Math.random, s.records);
          return { tests: { ...s.tests, [kind]: createSession(TESTS[kind].name, list) } };
        }),
      answerTest: (kind, picked) =>
        set((s) => {
          const test = s.tests[kind];
          if (!test) return s;
          const id = test.ids[test.index];
          return { tests: { ...s.tests, [kind]: { ...test, answers: { ...test.answers, [id]: picked } } } };
        }),
      moveTest: (kind, index) =>
        set((s) => {
          const test = s.tests[kind];
          if (!test || index < 0 || index >= test.ids.length) return s;
          return { tests: { ...s.tests, [kind]: { ...test, index } } };
        }),
      submitTest: (kind) =>
        set((s) => {
          const test = s.tests[kind];
          if (!test) return s;
          // 답을 고른 문제만 기록한다. 틀리면 오답노트에 들어간다.
          let progress: Pick<Progress, "records" | "wrong"> = { records: s.records, wrong: s.wrong };
          for (const id of test.ids) {
            const q = questionById.get(id);
            const picked = test.answers[id];
            if (q && picked !== undefined) {
              progress = recordAnswer(progress, id, isCorrect(q, picked), picked);
            }
          }
          return {
            ...progress,
            tests: { ...s.tests, [kind]: undefined },
            results: { ...s.results, [kind]: { ...test, at: Date.now() } },
          };
        }),
    }),
    {
      name: STORAGE_KEY,
      storage: progressStorage,
      // 정적 HTML이 뜬 뒤에 StoreHydrator가 읽는다.
      skipHydration: true,
      partialize: ({ records, wrong, bookmarks, study, tests, results }) => ({
        records,
        wrong,
        bookmarks,
        study,
        tests,
        results,
      }),
      merge: (persisted, current) => {
        const saved = persisted as Progress | undefined;
        if (!saved) return current;
        return {
          ...current,
          ...saved,
          study: keepValid(saved.study) ?? null,
          tests: { diag: keepValid(saved.tests.diag), mock: keepValid(saved.tests.mock) },
          results: { diag: keepValid(saved.results.diag), mock: keepValid(saved.results.mock) },
        };
      },
    },
  ),
);
