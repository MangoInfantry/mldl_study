import { isCorrect } from "@/lib/quiz";
import { BLANK } from "@/lib/questions";
import type { Question } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BookmarkStar } from "./bookmark-star";

type Props = {
  question: Question;
  picked?: number;
  /** 채점 결과를 보여 주는 화면인지 */
  graded: boolean;
};

/** 왼쪽 위에 북마크 별을 둔 문제 영역. 빈칸 문제는 고른 답이 빈칸에 들어간다. */
export function QuestionCard({ question, picked, graded }: Props) {
  const blank = question.type === "blank";
  const [before, after] = blank ? question.question.split(BLANK) : [question.question, ""];
  const filled = picked === undefined ? "" : question.choices[picked];

  return (
    <section>
      <div className="flex items-center gap-3">
        <BookmarkStar id={question.id} />
        <p className="text-sm font-semibold text-primary">
          {question.topic} · {blank ? "빈칸 채우기" : "객관식"}
        </p>
      </div>
      <h2 className="mt-4 text-xl leading-8 font-bold">
        {before}
        {blank && (
          <>
            <span
              className={cn(
                "mx-1 inline-block min-w-20 border-b-2 border-[#b0b8c1] px-2 text-center text-primary",
                filled && graded && (isCorrect(question, picked) ? "border-ok text-ok-text" : "border-no text-no-text"),
                filled && !graded && "border-primary",
              )}
            >
              {filled || " "}
            </span>
            {after}
          </>
        )}
      </h2>
    </section>
  );
}
