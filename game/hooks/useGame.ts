"use client";

import { useReducer } from "react";
import {
  createGame,
  getCurrentQuestion,
  nextQuestion,
  submitAnswer,
  wasCorrect,
} from "@/lib/game/engine";
import type { GameState, Question } from "@/lib/game/types";

type Action =
  | { type: "answer"; optionIndex: number }
  | { type: "next" }
  | { type: "restart" };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "answer":
      return submitAnswer(state, action.optionIndex);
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
    score: state.score,
    total: state.questions.length,
    questionNumber: state.currentIndex + 1,
    currentQuestion: getCurrentQuestion(state),
    selected: state.selected,
    isCorrect: wasCorrect(state),
    answer: (optionIndex: number) => dispatch({ type: "answer", optionIndex }),
    next: () => dispatch({ type: "next" }),
    restart: () => dispatch({ type: "restart" }),
  };
}