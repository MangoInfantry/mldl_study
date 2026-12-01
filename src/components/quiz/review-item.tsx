"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { choiceOrder } from "@/lib/quiz";
import { plainQuestion, sectionTitle } from "@/lib/questions";
import type { Question } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChoiceList } from "./choice-list";
import { ExplanationPanel } from "./explanation-panel";
import { QuestionCard } from "./question-card";

type Props = {
  question: Question;
  picked?: number;
  /** 풀 때의 보기 순서. 없으면 펼칠 때 새로 섞는다. */
  order?: number[];
  badge?: { label: string; tone: "ok" | "no" };
  emptyTitle?: string;
  /** 펼쳤을 때 아래에 놓을 버튼 */
  actions?: React.ReactNode;
};

/** 목록에서 눌러 펼치면 문제, 보기, 해설을 보여 준다. */
export function ReviewItem({ question, picked, order, badge, emptyTitle, actions }: Props) {
  const [open, setOpen] = useState(false);
  const [shuffled] = useState(() => choiceOrder(question));
  const shown = order ?? shuffled;

  return (
    <li className="rounded-3xl bg-background">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="pressable flex w-full items-center gap-3 p-5 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
            {badge && (
              <em
                className={cn(
                  "rounded-md px-2 py-0.5 not-italic",
                  badge.tone === "ok" ? "bg-ok-soft text-ok-text" : "bg-no-soft text-no-text",
                )}
              >
                {badge.label}
              </em>
            )}
            <span className="truncate">
              {sectionTitle(question.section)} · {question.topic}
            </span>
          </span>
          <span className={cn("mt-1 block font-bold", !open && "line-clamp-2")}>{plainQuestion(question)}</span>
        </span>
        <ChevronDown
          className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <div className="space-y-4 border-t border-line p-4">
          <QuestionCard question={question} picked={picked} graded />
          <ChoiceList question={question} order={shown} picked={picked} graded />
          <ExplanationPanel question={question} order={shown} picked={picked} emptyTitle={emptyTitle} />
          {actions}
        </div>
      )}
    </li>
  );
}
