// Shared between the server (question generation) and the client (game UI).

type QuestionBase = {
  question: string;
  sourceName: string | null;
  sourceUrl: string | null;
};

export type NumericalQuestion = QuestionBase & {
  type: "numerical";
  answer: number;
  unit: string;
};

export type MultipleChoiceQuestion = QuestionBase & {
  type: "multiple_choice";
  options: string[];
  correctIndex: number;
};

export type Question = NumericalQuestion | MultipleChoiceQuestion;

export type DailyQuiz = {
  date: string; // YYYY-MM-DD (UTC)
  questions: Question[];
  stale?: boolean; // true when an older cached quiz is served as a fallback
};

// What the player gave for one question: a number, or an option index
export type PlayerAnswer =
  | { type: "numerical"; value: number }
  | { type: "multiple_choice"; index: number };

export type AnswerResult = {
  answer: PlayerAnswer;
  points: number;
};

export type GameStatus = "asking" | "answered" | "finished";

export type GameState = {
  questions: Question[];
  currentIndex: number;
  status: GameStatus;
  results: AnswerResult[]; // one entry per answered question
};
