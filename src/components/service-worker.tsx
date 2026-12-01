"use client";

import { useEffect } from "react";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** 배포본에서만 오프라인 기능을 켠다. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(`${basePath}/sw.js`)
      .catch((err) => console.warn("오프라인 기능을 켜지 못했습니다.", err));
  }, []);
  return null;
}
