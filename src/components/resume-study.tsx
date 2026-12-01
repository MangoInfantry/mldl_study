"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useAppStore } from "@/stores/app-store";

/** 풀던 학습이 남아 있으면 이어서 풀 수 있게 알려 준다. */
export function ResumeStudy() {
  const study = useAppStore((s) => s.study);
  if (!study || study.index >= study.ids.length) return null;

  return (
    <Link href="/quiz/study/" className="pressable flex items-center gap-3 rounded-3xl bg-primary-soft p-5">
      <span className="min-w-0 flex-1">
        <b className="block text-primary-strong">이어서 풀기</b>
        <span className="block truncate text-sm text-sub">
          {study.title} · {study.index + 1}/{study.ids.length}
        </span>
      </span>
      <ChevronRight className="size-5 text-primary-strong" aria-hidden />
    </Link>
  );
}
