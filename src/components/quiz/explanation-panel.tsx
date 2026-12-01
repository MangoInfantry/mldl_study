import { Check, ChevronDown, Info, X } from "lucide-react";
import { isCorrect } from "@/lib/quiz";
import { conceptSummaries } from "@/lib/questions";
import type { Question } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  question: Question;
  order: number[];
  /** 고른 답. 풀지 않았거나 기록이 없으면 undefined */
  picked?: number;
  /** 답이 없을 때의 제목 */
  emptyTitle?: string;
};

const TONES = {
  ok: { box: "bg-ok-soft", badge: "bg-ok", title: "text-ok-text", Icon: Check, label: "정답!" },
  no: { box: "bg-no-soft", badge: "bg-no", title: "text-no-text", Icon: X, label: "아쉬워요" },
  none: { box: "bg-surface", badge: "bg-[#8b95a1]", title: "text-sub", Icon: Info, label: "해설" },
};

function Block({ label, labelClass, children }: { label: string; labelClass: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-background px-4 py-3">
      <h4 className={cn("text-[13px] font-bold", labelClass)}>{label}</h4>
      <div className="mt-1 text-[15px] leading-6 font-medium">{children}</div>
    </div>
  );
}

/** 정답이든 오답이든 핵심 개념, 정답인 이유, 오답인 이유, 암기 팁을 보여 준다. */
export function ExplanationPanel({ question, order, picked, emptyTitle }: Props) {
  const tone = TONES[picked === undefined ? "none" : isCorrect(question, picked) ? "ok" : "no"];
  const why = question.why ?? question.easy ?? question.explanation;
  const note = (index: number) => question.choiceNotes?.[index];
  const myNote = picked !== undefined && picked !== question.answer ? note(picked) : undefined;
  const others = order.filter((i) => i !== question.answer && i !== picked && note(i));

  return (
    <section aria-live="polite" className={cn("space-y-3 rounded-2xl p-4", tone.box)}>
      <h3 className={cn("flex items-center gap-2 text-lg font-extrabold", tone.title)}>
        <span className={cn("flex size-8 items-center justify-center rounded-full text-white", tone.badge)}>
          <tone.Icon className="size-5" strokeWidth={3} aria-hidden />
        </span>
        {picked === undefined ? (emptyTitle ?? tone.label) : tone.label}
      </h3>

      <Block label="핵심 개념" labelClass="text-concept">
        {conceptSummaries[question.concept]}
      </Block>

      <Block label="왜 정답일까?" labelClass="text-ok-text">
        <p className="font-bold">{question.choices[question.answer]}</p>
        <p className="mt-1 text-sub">{why}</p>
      </Block>

      {myNote && picked !== undefined && (
        <Block label="왜 오답일까?" labelClass="text-no-text">
          <p className="font-bold">{question.choices[picked]}</p>
          <p className="mt-1 text-sub">{myNote}</p>
        </Block>
      )}

      {others.length > 0 && (
        <details className="group rounded-xl bg-background px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-sub [&::-webkit-details-marker]:hidden">
            다른 보기는 왜 틀렸을까?
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="mt-2 space-y-3 border-t border-line pt-3 text-[15px] leading-6">
            {others.map((i) => (
              <li key={i}>
                <p className="font-bold">{question.choices[i]}</p>
                <p className="text-sub">{note(i)}</p>
              </li>
            ))}
          </ul>
        </details>
      )}

      {question.tip && (
        <p className="px-1 text-sm font-medium text-muted-foreground">💡 {question.tip}</p>
      )}
    </section>
  );
}
