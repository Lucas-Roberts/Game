import type { GameState, Question } from "./types";

// Pure functions: take the current state, return a new state. No React in here.

export function createGame(questions: Question[]): GameState {
  return {
    questions,
    currentIndex: 0,
    score: 0,
    selected: null,
    status: questions.length > 0 ? "playing" : "finished",
  };
}

export function getCurrentQuestion(state: GameState): Question | undefined {
  return state.questions[state.currentIndex];
}

export function submitAnswer(state: GameState, optionIndex: number): GameState {
  if (state.status !== "playing") return state; // ignore double clicks

  const question = getCurrentQuestion(state);
  if (!question) return state;

  const isCorrect = optionIndex === question.answer;

  return {
    ...state,
    selected: optionIndex,
    score: state.score + (isCorrect ? 1 : 0),
    status: "answered",
  };
}

export function nextQuestion(state: GameState): GameState {
  if (state.status !== "answered") return state;

  const nextIndex = state.currentIndex + 1;

  if (nextIndex >= state.questions.length) {
    return { ...state, selected: null, status: "finished" };
  }

  return { ...state, currentIndex: nextIndex, selected: null, status: "playing" };
}

export function wasCorrect(state: GameState): boolean {
  const question = getCurrentQuestion(state);
  return !!question && state.selected === question.answer;
}