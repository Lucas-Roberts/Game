// Pure game logic: no React, no fetching. Every function returns a new state.

import type {
  AnswerResult,
  GameState,
  PlayerAnswer,
  Question,
} from "./types";

export const MAX_POINTS = 100;

export function createGame(questions: Question[]): GameState {
  return { questions, currentIndex: 0, status: "asking", results: [] };
}

export function getCurrentQuestion(state: GameState): Question | null {
  return state.questions[state.currentIndex] ?? null;
}

export function getLastResult(state: GameState): AnswerResult | null {
  return state.results[state.currentIndex] ?? null;
}

export function getScore(state: GameState): number {
  return state.results.reduce((sum, r) => sum + r.points, 0);
}

export function getMaxScore(state: GameState): number {
  return state.questions.length * MAX_POINTS;
}

// Multiple choice is all or nothing. Numerical answers score by closeness:
// exact = 100, then linearly down to 0 at 50% or more off.
export function scoreAnswer(question: Question, answer: PlayerAnswer): number {
  if (question.type === "multiple_choice") {
    return answer.type === "multiple_choice" &&
      answer.index === question.correctIndex
      ? MAX_POINTS
      : 0;
  }
  if (answer.type !== "numerical" || !Number.isFinite(answer.value)) return 0;

  const target = question.answer;
  const relativeError =
    Math.abs(answer.value - target) / Math.max(Math.abs(target), 1);
  return Math.round(MAX_POINTS * Math.max(0, 1 - relativeError * 2));
}

export function submitAnswer(state: GameState, answer: PlayerAnswer): GameState {
  const question = getCurrentQuestion(state);
  if (state.status !== "asking" || !question) return state;

  const points = scoreAnswer(question, answer);
  return {
    ...state,
    status: "answered",
    results: [...state.results, { answer, points }],
  };
}

export function nextQuestion(state: GameState): GameState {
  if (state.status !== "answered") return state;

  const nextIndex = state.currentIndex + 1;
  if (nextIndex >= state.questions.length) {
    return { ...state, status: "finished" };
  }
  return { ...state, currentIndex: nextIndex, status: "asking" };
}
