"use client";

import { useState, type ReactNode } from "react";
import type { AnswerResult, PlayerAnswer, Question } from "@/lib/game/types";

type Props = {
  question: Question;
  result: AnswerResult | null; // set once the player has answered
  onAnswer: (answer: PlayerAnswer) => void;
  children?: ReactNode; // feedback + "next" button
};

export default function QuestionCard({ question, result, onAnswer, children }: Props) {
  return (
    <div className="w-full max-w-xl bg-[#e6e1d1] p-6 font-serif text-[#211e19] shadow-[0_20px_40px_rgba(0,0,0,0.5)]">
      <p className="text-xs uppercase tracking-widest text-[#211e19]/60">
        {question.type === "numerical" ? "Guess the number" : "Multiple choice"}
      </p>
      <h2 className="mt-2 text-2xl leading-snug">{question.question}</h2>

      <div className="mt-5">
        {question.type === "multiple_choice" ? (
          <ChoiceOptions question={question} result={result} onAnswer={onAnswer} />
        ) : (
          <NumberInput key={question.question} question={question} result={result} onAnswer={onAnswer} />
        )}
      </div>

      {children && <div className="mt-5 border-t border-[#211e19]/30 pt-4">{children}</div>}
    </div>
  );
}

function ChoiceOptions({
  question,
  result,
  onAnswer,
}: Omit<Props, "question" | "children"> & {
  question: Extract<Question, { type: "multiple_choice" }>;
}) {
  const picked = result?.answer.type === "multiple_choice" ? result.answer.index : null;

  function style(index: number) {
    if (!result) return "bg-[#f4ecd8] hover:bg-white";
    if (index === question.correctIndex) return "bg-[#bfe8c3]";
    if (index === picked) return "bg-[#f3c1c1]";
    return "bg-[#f4ecd8] opacity-60";
  }

  return (
    <div className="grid gap-2">
      {question.options.map((option, index) => (
        <button
          key={index}
          type="button"
          disabled={!!result}
          onClick={() => onAnswer({ type: "multiple_choice", index })}
          className={`border border-[#211e19] px-3 py-2 text-left transition-colors enabled:cursor-pointer ${style(index)}`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function NumberInput({
  question,
  result,
  onAnswer,
}: Omit<Props, "question" | "children"> & {
  question: Extract<Question, { type: "numerical" }>;
}) {
  const [value, setValue] = useState("");
  const parsed = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(parsed);

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !result) onAnswer({ type: "numerical", value: parsed });
      }}
    >
      <input
        type="number"
        inputMode="decimal"
        step="any"
        autoFocus
        disabled={!!result}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-40 border border-[#211e19] bg-[#f4ecd8] px-3 py-2"
        aria-label="Your answer"
      />
      {question.unit && <span>{question.unit}</span>}
      {!result && (
        <button
          type="submit"
          disabled={!valid}
          className="ml-auto cursor-pointer bg-[#211e19] px-4 py-2 text-[#f4ecd8] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Lock in
        </button>
      )}
    </form>
  );
}
