"use client";

import Link from "next/link";
import { Gauge } from "lucide-react";
import { Card, Meter, PageTitle } from "@/components/common";
import { ResumeStudy } from "@/components/resume-study";
import { TestStartCard } from "@/components/test-start-card";
import { TESTS } from "@/lib/progress";
import { conceptProgress } from "@/lib/quiz";
import { questions, sections } from "@/lib/questions";
import { useAppStore } from "@/stores/app-store";

export function DiagnosisScreen() {
  const records = useAppStore((s) => s.records);

  return (
    <>
      <PageTitle title="수준 진단" description="지금 실력을 확인하고 어디부터 공부할지 알아봐요." />
      <TestStartCard
        kind="diag"
        icon={Gauge}
        heading="내 데이터 사이언스 실력은?"
        points={[`${TESTS.diag.count}문제 · 6단계에서 2문제씩`, "시간 제한 없음", "끝나면 먼저 공부할 단계를 추천해요"]}
      />
      <ResumeStudy />
      <Card>
        <h2 className="text-lg font-extrabold">단계별 익힌 개념</h2>
        <ul className="mt-2">
          {sections.map((s) => {
            const progress = conceptProgress(
              questions.filter((q) => q.section === s.id),
              records,
            );
            return (
              <li key={s.id}>
                <Link href={`/learn/?tab=${s.id}`} className="pressable block rounded-xl py-3">
                  <span className="mb-2 flex justify-between text-[15px] font-semibold">
                    <span>{s.title}</span>
                    <span className="text-muted-foreground">
                      {progress.mastered}/{progress.total}
                    </span>
                  </span>
                  <Meter value={progress.mastered} max={progress.total} label={`${s.title} 익힌 개념`} />
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
