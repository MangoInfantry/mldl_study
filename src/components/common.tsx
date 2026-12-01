"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function PageTitle({ title, description }: { title: string; description?: string }) {
  return (
    <header className="px-1 pt-3 pb-1">
      <h1 className="text-2xl leading-9 font-extrabold">{title}</h1>
      {description && <p className="mt-1 text-[15px] text-muted-foreground">{description}</p>}
    </header>
  );
}

export function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-3xl bg-background p-5", className)} {...props} />;
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="h-2 overflow-hidden rounded-full bg-surface"
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-300"
        style={{ width: `${max ? (value / max) * 100 : 0}%` }}
      />
    </div>
  );
}

/** 보여 줄 풀이가 없을 때 다른 화면으로 보낸다. */
export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => router.replace(to), [router, to]);
  return null;
}
