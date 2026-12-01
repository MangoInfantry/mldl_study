"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Card, Redirect } from "@/components/common";
import { BottomCta, CtaButton } from "@/components/quiz/bottom-cta";
import { ChoiceList } from "@/components/quiz/choice-list";
import { ExplanationPanel } from "@/components/quiz/explanation-panel";
import { QuestionCard } from "@/components/quiz/question-card";
import { QuizHeader } from "@/components/quiz/quiz-header";
import type { Session } from "@/lib/progress";
import { isCorrect, shuffle } from "@/lib/quiz";
import { questionById } from "@/lib/questions";
import { useAppStore } from "@/stores/app-store";

export function StudyScreen() {
  const study = useAppStore((s) => s.study);
  const answer = useAppStore((s) => s.answerStudy);
  const next = useAppStore((s) => s.nextStudy);
  const result = useRef<HTMLDivElement>(null);
  const answeredHere = useRef(false);

  const id = study?.ids[study.index];
  const question = id ? questionById.get(id) : undefined;
  const picked = id ? study?.answers[id] : undefined;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  // 방금 답을 골랐을 때만 해설이 보이도록 내려 준다.
  useEffect(() => {
    if (picked !== undefined && answeredHere.current) {
      answeredHere.current = false;
      result.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [picked]);

  if (!study) return <Redirect to="/learn/" />;
  const back = study.from ?? "/learn/";
  if (!question) return <StudyDone study={study} back={back} />;

  const graded = picked !== undefined;
  const last = study.index === study.ids.length - 1;

  return (
    <main className="min-h-dvh pb-32">
      <QuizHeader title={study.title} back={back} current={study.index + 1} total={study.ids.length} />
      <div className="space-y-5 px-4 pt-3">
        <QuestionCard question={question} picked={picked} graded={graded} />
        <ChoiceList
          question={question}
          order={study.orders[question.id]}
          picked={picked}
          graded={graded}
          onPick={(index) => {
            answeredHere.current = true;
            answer(index);
          }}
        />
        {graded && (
          <div ref={result} className="scroll-mb-28">
            <ExplanationPanel question={question} order={study.orders[question.id]} picked={picked} />
          </div>
        )}
      </div>
      {graded && (
        <BottomCta>
          <CtaButton variant="ink" onClick={next}>
            {last ? "결과 보기" : "다음"}
          </CtaButton>
        </BottomCta>
      )}
    </main>
  );
}

function StudyDone({ study, back }: { study: Session; back: string }) {
  const router = useRouter();
  const startStudy = useAppStore((s) => s.startStudy);
  const wrong = useAppStore((s) => s.wrong);
  const correct = study.ids.filter((id) => {
    const q = questionById.get(id);
    return q && isCorrect(q, study.answers[id]);
  }).length;
  const wrongIds = study.ids.filter((id) => wrong[id]);

  return (
    <main className="min-h-dvh bg-surface px-4 pt-16 pb-44">
      <Card className="py-10 text-center">
        <p className="text-sm font-semibold text-muted-foreground">{study.title}</p>
        <h1 className="mt-2 text-3xl font-extrabold">
          {study.ids.length}문제 중 <span className="text-primary">{correct}문제</span> 정답
        </h1>
        <p className="mt-3 text-sub">
          {wrongIds.length ? "틀린 문제는 오답노트에 담아 두었어요." : "모두 맞혔어요. 잘했어요!"}
        </p>
      </Card>
      <BottomCta>
        {wrongIds.length > 0 && (
          <CtaButton variant="soft" onClick={() => startStudy("틀린 문제 다시 풀기", shuffle(wrongIds), back)}>
            틀린 {wrongIds.length}문제 다시
          </CtaButton>
        )}
        <CtaButton onClick={() => router.push(back)}>확인</CtaButton>
      </BottomCta>
    </main>
  );
}
