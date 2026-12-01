"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, Meter, Redirect } from "@/components/common";
import { BottomCta, CtaButton } from "@/components/quiz/bottom-cta";
import { ReviewItem } from "@/components/quiz/review-item";
import { TESTS, type TestResult } from "@/lib/progress";
import { gradeExam, isCorrect, recommendSection, type SectionScore } from "@/lib/quiz";
import { questionById, sections, sectionTitle } from "@/lib/questions";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import { toTestKind } from "./test-screen";

export function ResultScreen() {
  const router = useRouter();
  const kind = toTestKind(useSearchParams().get("kind"));
  const result = useAppStore((s) => s.results[kind]);
  const home = kind === "mock" ? "/exam/" : "/";

  if (!result) return <Redirect to={home} />;

  return (
    <main className="min-h-dvh space-y-3 bg-surface px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-32">
      <Report key={result.at} result={result} diagnosis={kind === "diag"} name={TESTS[kind].name} />
      <BottomCta>
        <CtaButton onClick={() => router.push(home)}>확인</CtaButton>
      </BottomCta>
    </main>
  );
}

function Report({ result, diagnosis, name }: { result: TestResult; diagnosis: boolean; name: string }) {
  const [wrongOnly, setWrongOnly] = useState(false);
  const list = result.ids.flatMap((id) => questionById.get(id) ?? []);
  const { score, correct, total, bySection, wrong } = gradeExam(list, result.answers);
  const shown = wrongOnly ? list.filter((q) => wrong.includes(q.id)) : list;

  return (
    <>
      <Card className="py-9 text-center">
        <p className="text-sm font-semibold text-muted-foreground">{name} 결과</p>
        <h1 className="mt-2 text-5xl font-extrabold text-primary">{score}점</h1>
        <p className="mt-3 text-sub">
          {total}문제 중 {correct}문제를 맞혔어요
        </p>
      </Card>

      {diagnosis && <Recommendation bySection={bySection} />}

      <Card>
        <h2 className="text-lg font-extrabold">단계별 점수</h2>
        <ul className="mt-2">
          {sections
            .filter((s) => bySection[s.id])
            .map((s) => (
              <li key={s.id}>
                <Link href={`/learn/?tab=${s.id}`} className="pressable block py-3">
                  <span className="mb-2 flex justify-between text-[15px] font-semibold">
                    <span>{s.title}</span>
                    <span className="text-muted-foreground">
                      {bySection[s.id].correct}/{bySection[s.id].total}
                    </span>
                  </span>
                  <Meter value={bySection[s.id].correct} max={bySection[s.id].total} label={`${s.title} 정답`} />
                </Link>
              </li>
            ))}
        </ul>
      </Card>

      <div className="flex items-center gap-2 px-1 pt-4">
        <h2 className="flex-1 text-xl font-extrabold">문제 해설</h2>
        {[false, true].map((only) => (
          <button
            key={String(only)}
            type="button"
            aria-pressed={wrongOnly === only}
            onClick={() => setWrongOnly(only)}
            className={cn(
              "pressable h-10 rounded-full px-4 text-sm font-bold",
              wrongOnly === only ? "bg-foreground text-white" : "bg-background text-sub",
            )}
          >
            {only ? `틀림 ${wrong.length}` : `전체 ${total}`}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="py-8 text-center text-muted-foreground">틀린 문제가 없어요.</p>}
      <ul className="space-y-3">
        {shown.map((q) => {
          const picked: number | undefined = result.answers[q.id];
          const ok = isCorrect(q, picked);
          return (
            <ReviewItem
              key={q.id}
              question={q}
              picked={picked}
              order={result.orders[q.id]}
              emptyTitle="안 푼 문제"
              badge={{
                label: `${list.indexOf(q) + 1}번 ${ok ? "정답" : picked === undefined ? "안 풂" : "오답"}`,
                tone: ok ? "ok" : "no",
              }}
            />
          );
        })}
      </ul>
    </>
  );
}

function Recommendation({ bySection }: { bySection: Record<string, SectionScore> }) {
  const id = recommendSection(
    bySection,
    sections.map((s) => s.id),
  );

  return (
    <Card className="bg-primary-soft">
      <p className="text-sm font-bold text-primary-strong">추천 학습</p>
      <h2 className="mt-1 text-xl font-extrabold">{id ? sectionTitle(id) : "모두 맞혔어요!"}</h2>
      <p className="mt-1 text-[15px] text-sub">
        {id ? "이번 진단에서 정답 비율이 가장 낮은 단계예요." : "모의고사로 더 넓게 확인해 보세요."} 단계마다
        2문제라서 대략적인 참고용이에요.
      </p>
      <Link
        href={id ? `/learn/?tab=${id}` : "/exam/"}
        className="pressable mt-4 flex h-12 items-center justify-center rounded-2xl bg-primary font-bold text-white"
      >
        {id ? "이 단계 공부하기" : "모의고사 풀기"}
      </Link>
    </Card>
  );
}
