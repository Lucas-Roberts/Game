"use client";

import { useReducer } from "react";
import {
  createGame,
  getCurrentQuestion,
  getLastResult,
  getMaxScore,
  getScore,
  nextQuestion,
  submitAnswer,
} from "@/lib/game/engine";
import type { GameState, PlayerAnswer, Question } from "@/lib/game/types";

type Action =
  | { type: "answer"; answer: PlayerAnswer }
  | { type: "next" }
  | { type: "restart" };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "answer":
      return submitAnswer(state, action.answer);
    case "next":
      return nextQuestion(state);
    case "restart":
      return createGame(state.questions);
  }
}

export function useGame(questions: Question[]) {
  const [state, dispatch] = useReducer(reducer, questions, createGame);

  return {
    status: state.status,
    score: getScore(state),
    maxScore: getMaxScore(state),
    total: state.questions.length,
    questionNumber: state.currentIndex + 1,
    isLast: state.currentIndex === state.questions.length - 1,
    currentQuestion: getCurrentQuestion(state),
    lastResult: getLastResult(state),
    questions: state.questions,
    results: state.results,
    answer: (answer: PlayerAnswer) => dispatch({ type: "answer", answer }),
    next: () => dispatch({ type: "next" }),
    restart: () => dispatch({ type: "restart" }),
  };
}
