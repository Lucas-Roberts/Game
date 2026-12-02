export type Question = {
  id: number;
  text: string;
  options: string[];
  answer: number; // index of the correct option
};

export type GameStatus = "playing" | "answered" | "finished";

export type GameState = {
  questions: Question[];
  currentIndex: number;
  score: number;
  selected: number | null; // option the player picked for the current question
  status: GameStatus;
};