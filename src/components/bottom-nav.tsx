"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, BookOpen, ClipboardList, Gauge, NotebookPen } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "수준 진단", icon: Gauge },
  { href: "/learn/", label: "개념 학습", icon: BookOpen },
  { href: "/exam/", label: "모의고사", icon: ClipboardList },
  { href: "/wrong/", label: "오답노트", icon: NotebookPen },
  { href: "/bookmarks/", label: "북마크", icon: Bookmark },
];

export function BottomNav() {
  const pathname = usePathname();
  const normalize = (path: string) => path.replace(/\/$/, "") || "/";

  return (
    <nav
      aria-label="주 메뉴"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[600px] rounded-t-2xl border-t border-line bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = normalize(pathname) === normalize(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "pressable flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold",
                  active ? "text-foreground" : "text-[#b0b8c1]",
                )}
              >
                <Icon className="size-6" strokeWidth={active ? 2.4 : 2} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
