export type Section = { id: string; title: string; short: string; description: string };

export type Question = {
  id: string;
  section: string;
  level: string;
  concept: string;
  topic: string;
  question: string;
  choices: string[];
  answer: number;
  type?: "blank";
  /** 보기별 오답 이유. 정답 칸은 "" */
  choiceNotes?: string[];
  /** 정답인 이유(12살 눈높이) */
  why?: string;
  /** 한 줄 암기 팁 */
  tip?: string;
  // 아래 두 필드는 해설을 새로 쓰기 전까지만 쓴다.
  explanation?: string;
  easy?: string;
};
