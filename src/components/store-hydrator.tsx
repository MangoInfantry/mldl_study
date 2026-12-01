"use client";

import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";

/** 저장된 기록을 읽은 뒤에 화면을 보여 준다. 정적 HTML과의 불일치를 막는다. */
export function StoreHydrator({ children }: { children: React.ReactNode }) {
  const hydrated = useAppStore((s) => s.hydrated);
  const saveFailed = useAppStore((s) => s.saveFailed);

  useEffect(() => {
    void Promise.resolve(useAppStore.persist.rehydrate()).then(() =>
      useAppStore.setState({ hydrated: true }),
    );
  }, []);

  if (!hydrated) {
    return <p className="py-24 text-center text-muted-foreground">불러오는 중…</p>;
  }
  return (
    <>
      {saveFailed && (
        <p role="alert" className="bg-no-soft px-5 py-3 text-sm font-semibold text-no-text">
          기록을 저장하지 못했어요. 저장 공간이나 개인정보 보호 모드를 확인해 주세요.
        </p>
      )}
      {children}
    </>
  );
}
