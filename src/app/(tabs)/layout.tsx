import { BottomNav } from "@/components/bottom-nav";

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="min-h-dvh space-y-3 bg-surface px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-28">
        {children}
      </main>
      <BottomNav />
    </>
  );
}
