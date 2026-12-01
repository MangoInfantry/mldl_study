import { Suspense } from "react";
import { LearnScreen } from "@/components/screens/learn-screen";

export default function LearnPage() {
  return (
    <Suspense>
      <LearnScreen />
    </Suspense>
  );
}
