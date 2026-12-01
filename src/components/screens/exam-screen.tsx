"use client";

import { ClipboardList } from "lucide-react";
import { PageTitle } from "@/components/common";
import { TestStartCard } from "@/components/test-start-card";
import { TESTS } from "@/lib/progress";

export function ExamScreen() {
  return (
    <>
      <PageTitle title="모의고사" description="전 범위에서 무작위로 뽑은 문제로 실전처럼 풀어요." />
      <TestStartCard
        kind="mock"
        icon={ClipboardList}
        heading={`랜덤 ${TESTS.mock.count}문제 모의고사`}
        points={[
          "6단계에서 고르게, 같은 개념은 한 번만",
          "시간 제한 없음 · 마지막에 채점",
          "채점하면 모든 문제의 해설을 볼 수 있어요",
        ]}
      />
    </>
  );
}
