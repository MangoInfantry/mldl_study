import { cn } from "@/lib/utils";

/** 화면 아래에 고정되는 버튼 영역. 본문에는 pb-28 정도의 여백이 필요하다. */
export function BottomCta({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-[600px] gap-3 border-t border-line bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
      {children}
    </div>
  );
}

const VARIANTS = {
  /** 해설 화면의 "다음" 버튼(참고 이미지의 검정 버튼) */
  ink: "bg-ink text-white",
  primary: "bg-primary text-white",
  soft: "bg-surface text-sub",
};

export function CtaButton({
  variant = "primary",
  className,
  ...props
}: React.ComponentProps<"button"> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type="button"
      className={cn(
        "pressable h-14 w-full rounded-2xl text-lg font-bold disabled:opacity-40",
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}
