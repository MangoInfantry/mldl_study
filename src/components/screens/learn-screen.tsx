"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Shuffle } from "lucide-react";
import { Card, Meter, PageTitle } from "@/components/common";
import { ResumeStudy } from "@/components/resume-study";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { byConcept, conceptProgress, conceptStatus, randomIds, type ConceptStatus } from "@/lib/quiz";
import { questions, sections } from "@/lib/questions";
import type { Question, Section } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

const STATUS: Record<ConceptStatus, { label: string; className: string }> = {
  new: { label: "안 풀어 봄", className: "bg-surface text-muted-foreground" },
  weak: { label: "복습 필요", className: "bg-no-soft text-no-text" },
  learning: { label: "익히는 중", className: "bg-primary-soft text-primary-strong" },
  mastered: { label: "익힘", className: "bg-ok-soft text-ok-text" },
};

export function LearnScreen() {
  const router = useRouter();
  const requested = useSearchParams().get("tab");
  const active = sections.find((s) => s.id === requested)?.id ?? sections[0].id;

  return (
    <>
      <PageTitle title="개념 학습" description="공부할 범위를 고르면 그 안에서 무작위로 문제가 나와요." />
      <ResumeStudy />
      <Tabs
        value={active}
        onValueChange={(value) => router.replace(`/learn/?tab=${value}`, { scroll: false })}
        className="gap-3"
      >
        <TabsList className="sticky top-0 z-10 flex h-auto! w-full justify-start gap-2 overflow-x-auto rounded-none bg-surface p-0 py-2 [scrollbar-width:none]">
          {sections.map((s) => (
            <TabsTrigger
              key={s.id}
              value={s.id}
              className="h-10 flex-none rounded-full bg-background px-4 text-[15px] font-bold text-sub data-active:bg-foreground data-active:text-white"
            >
              {s.short}
            </TabsTrigger>
          ))}
        </TabsList>
        {sections.map((s) => (
          <TabsContent key={s.id} value={s.id} className="space-y-3 text-base">
            <SectionPanel section={s} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}

function SectionPanel({ section }: { section: Section }) {
  const router = useRouter();
  const records = useAppStore((s) => s.records);
  const startStudy = useAppStore((s) => s.startStudy);

  const list = questions.filter((q) => q.section === section.id);
  const progress = conceptProgress(list, records);
  const topics = [...new Set(list.map((q) => q.topic))];

  const start = (title: string, items: Question[]) => {
    startStudy(title, randomIds(items), `/learn/?tab=${section.id}`);
    router.push("/quiz/study/");
  };

  return (
    <>
      <Card>
        <h2 className="text-xl font-extrabold">{section.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{section.description}</p>
        <div className="mt-4 mb-2 flex justify-between text-sm font-semibold text-sub">
          <span>익힌 개념</span>
          <span>
            {progress.mastered}/{progress.total}
          </span>
        </div>
        <Meter value={progress.mastered} max={progress.total} label="익힌 개념" />
        <button
          type="button"
          onClick={() => start(`${section.title} 랜덤`, list)}
          className="pressable mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-bold text-white"
        >
          <Shuffle className="size-5" aria-hidden />이 단계 랜덤 학습 ({list.length}문제)
        </button>
      </Card>

      {topics.map((topic) => {
        const inTopic = list.filter((q) => q.topic === topic);
        return (
          <Card key={topic} className="px-3">
            <button
              type="button"
              onClick={() => start(topic, inTopic)}
              className="pressable flex w-full items-center gap-2 rounded-2xl px-2 pb-3 text-left"
            >
              <h3 className="flex-1 text-lg font-extrabold">{topic}</h3>
              <span className="text-sm font-bold text-primary">{inTopic.length}문제 랜덤</span>
              <ChevronRight className="size-4 text-primary" aria-hidden />
            </button>
            <ul className="border-t border-line pt-1">
              {[...byConcept(inTopic)].map(([name, variants]) => {
                const status = STATUS[conceptStatus(variants, records)];
                return (
                  <li key={name}>
                    <button
                      type="button"
                      onClick={() => start(name, variants)}
                      className="pressable flex min-h-12 w-full items-center gap-2 rounded-xl px-2 py-2 text-left active:bg-surface"
                    >
                      <span className="flex-1 font-semibold text-sub">{name}</span>
                      <span className={cn("rounded-md px-2 py-0.5 text-xs font-bold", status.className)}>
                        {status.label}
                      </span>
                      <span className="w-12 text-right text-xs text-muted-foreground">{variants.length}문제</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
    </>
  );
}
