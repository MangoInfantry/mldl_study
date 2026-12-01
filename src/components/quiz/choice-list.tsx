import { Check, X } from "lucide-react";
import type { Question } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  question: Question;
  /** 화면에 보여 줄 순서(원본 인덱스의 배열) */
  order: number[];
  picked?: number;
  graded: boolean;
  onPick?: (index: number) => void;
};

/** 짧은 보기는 두 칸으로, 긴 보기는 세로로 놓는다. */
export function ChoiceList({ question, order, picked, graded, onPick }: Props) {
  const short = Math.max(...question.choices.map((c) => c.length)) <= 12;

  return (
    <ul className={cn("grid gap-3", short && "grid-cols-2")}>
      {order.map((index) => {
        const correct = graded && index === question.answer;
        const wrong = graded && !correct && index === picked;
        return (
          <li key={index} className="grid">
            <button
              type="button"
              disabled={graded}
              aria-pressed={graded ? undefined : picked === index}
              onClick={() => onPick?.(index)}
              className={cn(
                "pressable flex min-h-14 items-center gap-2 rounded-2xl border-2 border-line bg-background px-4 py-3 text-base leading-6 font-semibold text-sub",
                short ? "min-h-20 justify-center text-center text-lg" : "text-left",
                !graded && picked === index && "border-primary bg-primary-soft text-primary-strong",
                correct && "border-ok bg-ok-soft text-foreground",
                wrong && "border-no bg-no-soft text-foreground",
                graded && !correct && !wrong && "opacity-40",
              )}
            >
              {correct && <Check className="size-5 shrink-0 text-ok-text" aria-label="정답" />}
              {wrong && <X className="size-5 shrink-0 text-no-text" aria-label="내가 고른 오답" />}
              <span>{question.choices[index]}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
