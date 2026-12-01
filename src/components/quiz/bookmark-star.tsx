"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

export function BookmarkStar({ id, className }: { id: string; className?: string }) {
  const marked = useAppStore((s) => Boolean(s.bookmarks[id]));
  const toggle = useAppStore((s) => s.toggleBookmark);

  return (
    <button
      type="button"
      onClick={() => toggle(id)}
      aria-pressed={marked}
      aria-label={marked ? "북마크 해제" : "북마크에 저장"}
      className={cn("pressable -m-2 flex size-11 shrink-0 items-center justify-center rounded-full", className)}
    >
      <Star
        className={cn("size-7", marked ? "fill-[#ffc342] text-[#ffc342]" : "text-[#c4cad2]")}
        aria-hidden
      />
    </button>
  );
}
