import { Suspense } from "react";
import { TestScreen } from "@/components/screens/test-screen";

export default function TestPage() {
  return (
    <Suspense>
      <TestScreen />
    </Suspense>
  );
}
