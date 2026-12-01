import { beforeEach, describe, expect, test, vi } from "vitest";
import { LEGACY_KEY, STORAGE_KEY, TESTS } from "@/lib/progress";
import { questionById } from "@/lib/questions";
import { useAppStore } from "@/stores/app-store";

const memory = new Map<string, string>();
let failWrites = false;
vi.stubGlobal("window", {
  localStorage: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (failWrites) throw new Error("quota");
      memory.set(key, value);
    },
    removeItem: (key: string) => memory.delete(key),
  },
});

const initial = useAppStore.getInitialState();
const state = () => useAppStore.getState();
const answerOf = (id: string) => questionById.get(id)!.answer;
const wrongChoiceOf = (id: string) => (answerOf(id) + 1) % 4;

beforeEach(() => {
  failWrites = false;
  useAppStore.setState(initial, true);
  memory.clear();
});

describe("저장된 기록 읽기", () => {
  const legacy = {
    version: 1,
    records: { "stats-001": { attempts: 2, correct: 1, last: false } },
    wrong: { "stats-001": 1000 },
    bookmarks: { "stats-002": 2000 },
    study: { title: "예전 학습", ids: ["stats-001"], index: 0 },
    exam: null,
    history: [],
  };

  test("예전 앱의 풀이 기록, 오답, 북마크를 옮기고 원본은 남긴다", async () => {
    memory.set(LEGACY_KEY, JSON.stringify(legacy));
    await useAppStore.persist.rehydrate();
    expect(state().records).toEqual(legacy.records);
    expect(state().bookmarks).toEqual(legacy.bookmarks);
    expect(state().wrong).toEqual({ "stats-001": { at: 1000, picked: null } });
    expect(state().study).toBeNull();
    expect(memory.get(LEGACY_KEY)).toBe(JSON.stringify(legacy));
  });

  test("새 기록이 있으면 예전 기록보다 먼저 쓴다", async () => {
    memory.set(LEGACY_KEY, JSON.stringify(legacy));
    state().toggleBookmark("stats-003");
    useAppStore.setState({ bookmarks: {} });
    await useAppStore.persist.rehydrate();
    expect(state().bookmarks).toEqual({});
  });

  test("깨진 값은 무시한다", async () => {
    memory.set(STORAGE_KEY, "{ 깨짐");
    memory.set(LEGACY_KEY, JSON.stringify({ version: 9 }));
    await useAppStore.persist.rehydrate();
    expect(state().records).toEqual({});
  });

  test("사라진 문제가 들어 있는 풀이 세션은 버린다", async () => {
    state().startStudy("학습", ["stats-001"], "/learn/");
    const saved = JSON.parse(memory.get(STORAGE_KEY)!);
    saved.study.ids = ["없는-문제"];
    memory.set(STORAGE_KEY, JSON.stringify(saved));
    await useAppStore.persist.rehydrate();
    expect(state().study).toBeNull();
  });

  test("저장에 실패하면 알린다", () => {
    failWrites = true;
    state().toggleBookmark("stats-001");
    expect(state().saveFailed).toBe(true);
  });
});

describe("개념 학습", () => {
  test("틀리면 고른 답과 함께 오답노트에 넣고, 다시 맞히면 뺀다", () => {
    state().startStudy("학습", ["stats-001"], "/learn/");
    state().answerStudy(wrongChoiceOf("stats-001"));
    expect(state().wrong["stats-001"].picked).toBe(wrongChoiceOf("stats-001"));

    state().startStudy("다시", ["stats-001"], "/learn/");
    state().answerStudy(answerOf("stats-001"));
    expect(state().wrong).toEqual({});
    expect(state().records["stats-001"]).toEqual({ attempts: 2, correct: 1, last: true });
  });

  test("한 문제의 답은 한 번만 기록한다", () => {
    state().startStudy("학습", ["stats-001", "stats-002"], "/learn/");
    state().answerStudy(answerOf("stats-001"));
    state().answerStudy(wrongChoiceOf("stats-001"));
    expect(state().records["stats-001"].attempts).toBe(1);
    state().nextStudy();
    state().nextStudy();
    state().nextStudy();
    expect(state().study?.index).toBe(2);
  });

  test("북마크는 다시 누르면 해제한다", () => {
    state().toggleBookmark("stats-001");
    expect(state().bookmarks["stats-001"]).toBeGreaterThan(0);
    state().toggleBookmark("stats-001");
    expect(state().bookmarks).toEqual({});
  });
});

describe("시험", () => {
  test("채점 전에는 기록하지 않고, 채점하면 푼 문제만 기록한다", () => {
    state().startTest("mock");
    const ids = state().tests.mock!.ids;
    expect(ids).toHaveLength(TESTS.mock.count);

    state().answerTest("mock", wrongChoiceOf(ids[0]));
    state().moveTest("mock", 1);
    state().answerTest("mock", answerOf(ids[1]));
    expect(state().records).toEqual({});

    state().submitTest("mock");
    expect(Object.keys(state().records)).toHaveLength(2);
    expect(Object.keys(state().wrong)).toEqual([ids[0]]);
    expect(state().tests.mock).toBeUndefined();
    expect(state().results.mock?.ids).toEqual(ids);
  });

  test("진단과 모의고사는 따로 이어서 풀 수 있다", () => {
    state().startTest("diag");
    state().startTest("mock");
    expect(state().tests.diag?.ids).toHaveLength(TESTS.diag.count);
    expect(state().tests.mock?.ids).toHaveLength(TESTS.mock.count);
  });
});
