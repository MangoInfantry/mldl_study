import { describe, expect, test } from "vitest";
import {
  choiceOrder,
  conceptStatus,
  gradeExam,
  isCorrect,
  pickExam,
  pickVariant,
  randomIds,
  recommendSection,
  spreadByConcept,
} from "@/lib/quiz";
import { questions, sections } from "@/lib/questions";

const records = (entries: Record<string, [attempts: number, last: boolean]>) =>
  Object.fromEntries(
    Object.entries(entries).map(([id, [attempts, last]]) => [id, { attempts, correct: last ? 1 : 0, last }]),
  );

// 개념마다 문제가 3개인 묶음
const variants = (concept: string, section = "s") =>
  [0, 1, 2].map((i) => ({ id: `${concept}-${i}`, section, concept }));

describe("보기와 순서", () => {
  test("보기를 섞어도 모든 보기가 남고 정답은 원본 인덱스로 판정한다", () => {
    const q = { choices: ["a", "b", "c", "d"], answer: 2 };
    for (let i = 0; i < 100; i++) {
      const order = choiceOrder(q);
      expect([...order].sort()).toEqual([0, 1, 2, 3]);
      expect(order.filter((orig) => isCorrect(q, orig))).toHaveLength(1);
    }
  });

  test("같은 개념의 문제는 연달아 나오지 않는다", () => {
    const list = ["a", "b", "c"].flatMap((c) => variants(c));
    const spread = spreadByConcept(list);
    expect(spread).toHaveLength(list.length);
    spread.slice(1).forEach((q, i) => expect(q.concept).not.toBe(spread[i].concept));
  });

  test("무작위 출제는 고른 범위의 문제를 빠짐없이 한 번씩 낸다", () => {
    const list = questions.filter((q) => q.section === "stats");
    const ids = randomIds(list);
    expect([...ids].sort()).toEqual(list.map((q) => q.id).sort());
  });
});

describe("실제 문제로 시험 구성", () => {
  test.each([
    ["모의고사", 20, [3, 4]],
    ["수준 진단", 12, [2]],
  ])("%s는 %i문제를 단계별로 고르게, 개념 중복 없이 뽑는다", (_name, count, allowed) => {
    for (let i = 0; i < 30; i++) {
      const picked = pickExam(questions, count);
      expect(picked).toHaveLength(count);
      expect(new Set(picked.map((q) => q.id)).size).toBe(count);
      expect(new Set(picked.map((q) => q.concept)).size).toBe(count);
      for (const section of sections) {
        expect(allowed).toContain(picked.filter((q) => q.section === section.id).length);
      }
    }
  });
});

describe("개념 상태와 문제 선택", () => {
  const list = variants("a");

  test("안 푼 문제, 최근에 틀린 문제 순으로 고른다", () => {
    expect(pickVariant(list, records({ "a-0": [1, true], "a-1": [1, false] })).id).toBe("a-2");
    expect(pickVariant(list, records({ "a-0": [1, true], "a-1": [1, false], "a-2": [1, true] })).id).toBe("a-1");
  });

  test("서로 다른 문제 2개를 맞혀야 익힘이다", () => {
    expect(conceptStatus(list, {})).toBe("new");
    expect(conceptStatus(list, records({ "a-0": [3, true] }))).toBe("learning");
    expect(conceptStatus(list, records({ "a-0": [1, true], "a-1": [1, true] }))).toBe("mastered");
    expect(conceptStatus(list, records({ "a-0": [1, true], "a-1": [1, false] }))).toBe("weak");
  });
});

describe("채점", () => {
  const list = [
    { id: "1", section: "x", answer: 0 },
    { id: "2", section: "x", answer: 1 },
    { id: "3", section: "y", answer: 2 },
  ];

  test("안 푼 문제는 오답으로 센다", () => {
    expect(gradeExam(list, { "1": 0, "3": 2 })).toEqual({
      correct: 2,
      total: 3,
      score: 67,
      bySection: { x: { correct: 1, total: 2 }, y: { correct: 1, total: 1 } },
      wrong: ["2"],
    });
  });

  test("정답 비율이 가장 낮은 단계를 추천하고, 모두 맞히면 없다", () => {
    const { bySection } = gradeExam(list, { "1": 0, "3": 2 });
    expect(recommendSection(bySection, ["x", "y"])).toBe("x");
    expect(recommendSection({ x: { correct: 2, total: 2 } }, ["x"])).toBeNull();
  });
});
