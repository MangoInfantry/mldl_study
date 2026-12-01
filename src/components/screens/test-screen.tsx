"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Redirect } from "@/components/common";
import { BottomCta, CtaButton } from "@/components/quiz/bottom-cta";
import { ChoiceList } from "@/components/quiz/choice-list";
import { QuestionCard } from "@/components/quiz/question-card";
import { QuizHeader } from "@/components/quiz/quiz-header";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { TestKind } from "@/lib/progress";
import { questionById } from "@/lib/questions";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

export const toTestKind = (value: string | null): TestKind => (value === "mock" ? "mock" : "diag");

export function TestScreen() {
  const kind = toTestKind(useSearchParams().get("kind"));
  const test = useAppStore((s) => s.tests[kind]);
  const hasResult = useAppStore((s) => Boolean(s.results[kind]));
  const answer = useAppStore((s) => s.answerTest);
  const move = useAppStore((s) => s.moveTest);
  const submit = useAppStore((s) => s.submitTest);
  const [confirming, setConfirming] = useState(false);
  const current = useRef<HTMLButtonElement>(null);
  const home = kind === "mock" ? "/exam/" : "/";

  // 번호 줄을 현재 문제가 보이도록 맞춘다.
  useEffect(() => {
    window.scrollTo(0, 0);
    current.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [test?.index]);

  // 채점하면 진행 중인 시험이 없어지고 결과 화면으로 간다.
  if (!test) return <Redirect to={hasResult ? `/quiz/result/?kind=${kind}` : home} />;

  const question = questionById.get(test.ids[test.index]);
  if (!question) return <Redirect to={home} />;

  const picked: number | undefined = test.answers[question.id];
  const last = test.index === test.ids.length - 1;
  const unanswered = test.ids.filter((id) => !(id in test.answers)).length;

  return (
    <main className="min-h-dvh pb-32">
      <QuizHeader title={test.title} back={home} current={test.index + 1} total={test.ids.length} />

      <nav aria-label="문제 번호" className="flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
        {test.ids.map((id, i) => (
          <button
            key={id}
            ref={i === test.index ? current : undefined}
            type="button"
            onClick={() => move(kind, i)}
            aria-label={`${i + 1}번 문제${id in test.answers ? " (답함)" : ""}`}
            aria-current={i === test.index ? "step" : undefined}
            className={cn(
              "pressable size-9 shrink-0 rounded-full bg-surface text-sm font-bold text-muted-foreground",
              id in test.answers && "bg-primary-soft text-primary-strong",
              i === test.index && "bg-primary text-white",
            )}
          >
            {i + 1}
          </button>
        ))}
      </nav>

      <div className="space-y-5 px-4 pt-4">
        <QuestionCard question={question} picked={picked} graded={false} />
        <ChoiceList
          question={question}
          order={test.orders[question.id]}
          picked={picked}
          graded={false}
          onPick={(index) => answer(kind, index)}
        />
        {!last && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="mx-auto block min-h-11 px-4 text-sm font-bold text-muted-foreground underline underline-offset-4"
          >
            지금 채점하기
          </button>
        )}
      </div>

      <BottomCta>
        <CtaButton variant="soft" className="w-2/5" disabled={test.index === 0} onClick={() => move(kind, test.index - 1)}>
          이전
        </CtaButton>
        {last ? (
          <CtaButton onClick={() => setConfirming(true)}>채점하기</CtaButton>
        ) : (
          <CtaButton onClick={() => move(kind, test.index + 1)}>다음</CtaButton>
        )}
      </BottomCta>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="gap-2 rounded-3xl p-6">
          <AlertDialogTitle className="text-xl font-extrabold">채점할까요?</AlertDialogTitle>
          <AlertDialogDescription className="text-[15px]">
            {unanswered ? `아직 안 푼 문제가 ${unanswered}개 있어요.` : "모든 문제에 답했어요."}
          </AlertDialogDescription>
          <div className="mt-4 flex gap-2">
            <AlertDialogCancel className="h-12 flex-1 rounded-2xl border-0 bg-surface text-base font-bold">
              더 풀기
            </AlertDialogCancel>
            <button
              type="button"
              onClick={() => {
                setConfirming(false);
                submit(kind);
              }}
              className="pressable h-12 flex-1 rounded-2xl bg-primary text-base font-bold text-white"
            >
              채점하기
            </button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
