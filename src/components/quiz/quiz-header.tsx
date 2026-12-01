import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Meter } from "@/components/common";

type Props = { title: string; back: string; current: number; total: number };

export function QuizHeader({ title, back, current, total }: Props) {
  return (
    <header className="sticky top-0 z-10 bg-background px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-3">
      <div className="flex h-11 items-center gap-2">
        <Link href={back} aria-label="나가기" className="pressable -ml-2 flex size-11 items-center justify-center">
          <ChevronLeft className="size-7" aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-base font-bold">{title}</h1>
        <p className="text-sm font-semibold text-muted-foreground">
          <b className="text-primary">{current}</b>/{total}
        </p>
      </div>
      <Meter value={current} max={total} label="진행률" />
    </header>
  );
}
