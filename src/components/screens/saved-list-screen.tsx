"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { NotebookPen, Shuffle, Star } from "lucide-react";
import { Card, PageTitle } from "@/components/common";
import { ReviewItem } from "@/components/quiz/review-item";
import { ResumeStudy } from "@/components/resume-study";
import { latestIds } from "@/lib/progress";
import { shuffle } from "@/lib/quiz";
import { questionById } from "@/lib/questions";
import { useAppStore } from "@/stores/app-store";

const LISTS = {
  wrong: {
    title: "오답노트",
    description: "틀린 문제가 자동으로 모여요. 다시 맞히면 목록에서 빠져요.",
    path: "/wrong/",
    empty: "아직 틀린 문제가 없어요.",
    icon: NotebookPen,
  },
  bookmarks: {
    title: "북마크",
    description: "문제 왼쪽 위의 별을 눌러 저장한 문제예요.",
    path: "/bookmarks/",
    empty: "저장한 문제가 없어요. 문제 왼쪽 위의 별을 눌러 보세요.",
    icon: Star,
  },
};

/** 오답노트와 북마크. 둘 다 저장한 문제를 펼쳐 보고 다시 풀 수 있다. */
export function SavedListScreen({ kind }: { kind: keyof typeof LISTS }) {
  const router = useRouter();
  const wrong = useAppStore((s) => s.wrong);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const startStudy = useAppStore((s) => s.startStudy);
  const { title, description, path, empty, icon: Icon } = LISTS[kind];

  const ids =
    kind === "wrong"
      ? latestIds(wrong, (entry) => entry.at, questionById)
      : latestIds(bookmarks, (at) => at, questionById);

  const solve = (name: string, list: string[]) => {
    startStudy(name, list, path);
    router.push("/quiz/study/");
  };

  return (
    <>
      <PageTitle title={title} description={description} />
      <ResumeStudy />

      {ids.length === 0 ? (
        <Card className="flex flex-col items-center py-12 text-center">
          <Icon className="size-12 text-[#c4cad2]" aria-hidden />
          <p className="mt-4 text-sub">{empty}</p>
          <Link
            href="/learn/"
            className="pressable mt-6 flex h-12 items-center rounded-2xl bg-primary-soft px-6 font-bold text-primary-strong"
          >
            개념 학습 하러 가기
          </Link>
        </Card>
      ) : (
        <>
          <button
            type="button"
            onClick={() => solve(`${title} 다시 풀기`, shuffle(ids))}
            className="pressable flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-bold text-white"
          >
            <Shuffle className="size-5" aria-hidden />
            {ids.length}문제 랜덤으로 다시 풀기
          </button>
          <ul className="space-y-3">
            {ids.map((id) => (
              <ReviewItem
                key={id}
                question={questionById.get(id)!}
                picked={kind === "wrong" ? (wrong[id].picked ?? undefined) : undefined}
                emptyTitle={kind === "wrong" ? "정답과 해설" : "정답 확인"}
                actions={
                  <button
                    type="button"
                    onClick={() => solve(`${title} 한 문제`, [id])}
                    className="pressable h-12 w-full rounded-2xl bg-primary-soft font-bold text-primary-strong"
                  >
                    이 문제 다시 풀기
                  </button>
                }
              />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
