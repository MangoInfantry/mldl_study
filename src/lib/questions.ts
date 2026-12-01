import concepts from "../../data/concepts.json";
import stats from "../../data/01-stats.json";
import prep from "../../data/02-preprocessing.json";
import model from "../../data/03-modeling.json";
import evaluation from "../../data/04-evaluation.json";
import xai from "../../data/05-interpretation.json";
import dl from "../../data/06-deeplearning.json";
import sectionList from "../../data/sections.json";
import type { Question, Section } from "./types";

export const BLANK = "___";

const lists: Record<string, unknown> = { stats, prep, model, eval: evaluation, xai, dl };

/** 개념 학습의 소규모 탭에 쓰는 짧은 이름 */
const SHORT: Record<string, string> = {
  stats: "통계",
  prep: "전처리",
  model: "모델링",
  eval: "평가",
  xai: "해석",
  dl: "딥러닝",
};

export const sections: Section[] = sectionList.map((s) => ({ ...s, short: SHORT[s.id] ?? s.title }));

export const questions: Question[] = sections.flatMap((s) =>
  (lists[s.id] as Omit<Question, "section">[]).map((q) => ({ ...q, section: s.id })),
);

export const questionById: ReadonlyMap<string, Question> = new Map(questions.map((q) => [q.id, q]));

export const conceptSummaries: Record<string, string> = concepts;

export const sectionTitle = (id: string) => sections.find((s) => s.id === id)?.title ?? id;

/** 목록에 보여 줄 문제 문장. 빈칸은 괄호로 바꾼다. */
export const plainQuestion = (q: Question) => q.question.replace(BLANK, "(　　)");
