"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Card } from "@/components/common";
import { TESTS, type TestKind } from "@/lib/progress";
import { gradeExam } from "@/lib/quiz";
import { questionById } from "@/lib/questions";
import { useAppStore } from "@/stores/app-store";

type Props = {
  kind: TestKind;
  heading: string;
  points: string[];
  icon: LucideIcon;
};

/** 진단·모의고사를 시작하거나 이어서 풀고, 마지막 결과를 여는 카드. */
export function TestStartCard({ kind, heading, points, icon: Icon }: Props) {
  const router = useRouter();
  const test = useAppStore((s) => s.tests[kind]);
  const result = useAppStore((s) => s.results[kind]);
  const startTest = useAppStore((s) => s.startTest);
  const { name } = TESTS[kind];

  const open = (restart: boolean) => {
    if (restart) startTest(kind);
    router.push(`/quiz/test/?kind=${kind}`);
  };

  const score = result
    ? gradeExam(
        result.ids.flatMap((id) => questionById.get(id) ?? []),
        result.answers,
      )
    : null;

  return (
    <>
      <Card className="p-6">
        <Icon className="size-12 rounded-2xl bg-primary-soft p-2.5 text-primary" aria-hidden />
        <h2 className="mt-4 text-[22px] leading-8 font-extrabold">{heading}</h2>
        <ul className="mt-3 space-y-1 text-[15px] text-sub">
          {points.map((p) => (
            <li key={p}>· {p}</li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => open(!test)}
          className="pressable mt-6 h-14 w-full rounded-2xl bg-primary text-lg font-bold text-white"
        >
          {test ? `이어서 풀기 (${Object.keys(test.answers).length}/${test.ids.length})` : `${name} 시작하기`}
        </button>
        {test && (
          <button
            type="button"
            onClick={() => open(true)}
            className="pressable mt-2 h-12 w-full rounded-2xl text-[15px] font-bold text-muted-foreground"
          >
            새 문제로 다시 시작
          </button>
        )}
      </Card>

      {result && score && (
        <Link href={`/quiz/result/?kind=${kind}`} className="pressable flex items-center gap-3 rounded-3xl bg-background p-5">
          <span className="flex-1">
            <span className="block text-sm text-muted-foreground">
              지난 결과 · {new Date(result.at).toLocaleDateString("ko-KR")}
            </span>
            <b className="text-lg">
              {score.score}점 <span className="text-sm text-sub">({score.correct}/{score.total} 정답)</span>
            </b>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
      )}
    </>
  );
}
