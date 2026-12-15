"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Typewriter from "@/app/components/typewriter";
import type { AnswerResult, PlayerAnswer, Question } from "@/lib/game/types";

export type Outcome = "correct" | "close" | "wrong";

export function outcomeOf(points: number): Outcome {
  return points >= 100 ? "correct" : points > 0 ? "close" : "wrong";
}

// Tailwind needs full class names, so each outcome's colours are spelled out here
const TONE: Record<Outcome, { box: string; text: string; ring: string }> = {
  correct: { box: "border-emerald-400/60 bg-emerald-400/15", text: "text-emerald-100", ring: "bg-emerald-300/40" },
  close: { box: "border-amber-300/60 bg-amber-300/15", text: "text-amber-100", ring: "bg-amber-200/40" },
  wrong: { box: "border-rose-400/60 bg-rose-400/15", text: "text-rose-100", ring: "bg-rose-300/40" },
};

// Appears once an answer is revealed: the mark draws itself
function Mark({ outcome, delay = 0 }: { outcome: Outcome; delay?: number }) {
  const path = outcome === "wrong" ? "M6 6l12 12M18 6L6 18" : "M5 12.5l4.5 4.5L19 7.5";
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path
        d={path}
        strokeDasharray="24"
        className="animate-[draw_450ms_ease-out_both]"
        style={{ animationDelay: `${delay}ms` }}
      />
    </svg>
  );
}

type Props = {
  question: Question;
  result: AnswerResult | null; // set once the player has answered
  onAnswer: (answer: PlayerAnswer) => void;
  children?: ReactNode; // feedback + "next" button
};

export default function QuestionCard({ question, result, onAnswer, children }: Props) {
  // options appear one by one once the question has finished typing out
  const [ready, setReady] = useState(false);
  const outcome = result ? outcomeOf(result.points) : null;

  return (
    <div
      className={`w-full rounded-[32px] border border-white/10 bg-neutral-900/70 p-6 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] backdrop-blur-2xl ${
        outcome && outcome !== "wrong" ? "animate-[pop_500ms_ease-out]" : ""
      } motion-reduce:animate-none`}
    >
      <p className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">
        {question.type === "numerical" ? "guess the number" : "pick one"}
      </p>
      <h2 className="mt-3 min-h-[4.5rem] text-[17px] leading-[1.5] text-neutral-100">
        <Typewriter text={question.question} speed={16} cursor onDone={() => setReady(true)} />
      </h2>

      <div className="mt-4">
        {question.type === "multiple_choice" ? (
          <ChoiceOptions question={question} result={result} ready={ready} onAnswer={onAnswer} />
        ) : (
          <NumberInput question={question} result={result} ready={ready} onAnswer={onAnswer} />
        )}
      </div>

      {children && <div className="mt-5 border-t border-white/10 pt-4">{children}</div>}
    </div>
  );
}

type PartProps<Q extends Question> = {
  question: Q;
  result: AnswerResult | null;
  ready: boolean;
  onAnswer: (answer: PlayerAnswer) => void;
};

function ChoiceOptions({ question, result, ready, onAnswer }: PartProps<Extract<Question, { type: "multiple_choice" }>>) {
  const picked = result?.answer.type === "multiple_choice" ? result.answer.index : null;
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null); // where the tap landed

  // press 1-4 to answer
  useEffect(() => {
    if (!ready || result) return;
    const onKey = (e: KeyboardEvent) => {
      const index = Number(e.key) - 1;
      if (index >= 0 && index < question.options.length) {
        setOrigin(null);
        onAnswer({ type: "multiple_choice", index });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready, result, question.options.length, onAnswer]);

  return (
    <div className="grid gap-2">
      {question.options.map((option, index) => {
        const isCorrect = index === question.correctIndex;
        const isPicked = index === picked;
        // after answering: the correct option lights up (a beat later if you got it wrong), a wrong pick turns red
        const outcome: Outcome | null = !result ? null : isCorrect ? "correct" : isPicked ? "wrong" : null;
        const tone = outcome ? TONE[outcome] : null;
        const revealLate = isCorrect && picked !== question.correctIndex;

        return (
          <button
            key={index}
            type="button"
            disabled={!ready || !!result}
            onClick={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              setOrigin({ x: e.clientX - box.left, y: e.clientY - box.top });
              onAnswer({ type: "multiple_choice", index });
            }}
            style={{ animationDelay: ready && !result ? `${index * 70}ms` : undefined }}
            className={`relative flex w-full items-center gap-3 overflow-hidden rounded-[20px] border px-5 py-3.5 text-left text-sm transition-all duration-300 ease-out motion-reduce:transition-none ${
              ready ? "animate-[rise_450ms_cubic-bezier(0.2,0.8,0.2,1)_both]" : "opacity-0"
            } ${
              tone
                ? `${tone.box} ${tone.text} ${revealLate ? "delay-[450ms] duration-500" : ""} ${
                    outcome === "wrong" ? "animate-[shake_450ms_ease-out]" : ""
                  }`
                : result
                  ? "border-white/5 bg-white/[0.03] text-neutral-500"
                  : "border-white/10 bg-white/[0.05] text-neutral-100 enabled:cursor-pointer enabled:hover:border-white/25 enabled:hover:bg-white/[0.1] enabled:active:scale-[0.98]"
            }`}
          >
            {outcome && isPicked && origin && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -ml-10 -mt-10 size-20 animate-[ripple_700ms_ease-out_both] rounded-full ${TONE[outcome].ring}`}
                style={{ left: origin.x, top: origin.y }}
              />
            )}
            <span className="w-4 shrink-0 text-xs text-neutral-500">{index + 1}</span>
            <span className="flex-1">{option}</span>
            {outcome && <Mark outcome={outcome} delay={revealLate ? 450 : 100} />}
          </button>
        );
      })}
    </div>
  );
}

function NumberInput({ question, result, ready, onAnswer }: PartProps<Extract<Question, { type: "numerical" }>>) {
  const [value, setValue] = useState("");
  const parsed = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(parsed);
  const outcome = result ? outcomeOf(result.points) : null;
  const inputRef = useRef<HTMLInputElement>(null);

  // the field is disabled while the question types out, so focus it once it opens up
  useEffect(() => {
    if (ready) inputRef.current?.focus();
  }, [ready]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !result) onAnswer({ type: "numerical", value: parsed });
      }}
      className={`flex flex-col gap-3 ${ready ? "animate-[rise_450ms_cubic-bezier(0.2,0.8,0.2,1)_both]" : "opacity-0"}`}
    >
      <div
        className={`flex items-center gap-3 rounded-[20px] border px-5 py-3.5 transition-colors duration-300 focus-within:border-white/40 ${
          outcome ? `${TONE[outcome].box} ${TONE[outcome].text}` : "border-white/10 bg-white/[0.05]"
        } ${outcome === "wrong" ? "animate-[shake_450ms_ease-out]" : ""}`}
      >
        <input
          ref={inputRef}
          type="number"
          inputMode="decimal"
          step="any"
          disabled={!ready || !!result}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="0"
          aria-label="Your answer"
          className="min-w-0 flex-1 bg-transparent text-[22px] tabular-nums outline-none placeholder:text-neutral-600"
        />
        {question.unit && <span className="text-sm text-neutral-500">{question.unit}</span>}
        {outcome && <Mark outcome={outcome === "wrong" ? "wrong" : "correct"} delay={100} />}
      </div>
      {!result && (
        <button
          type="submit"
          disabled={!valid}
          className="self-end rounded-full bg-white px-6 py-3 text-sm font-medium text-black transition duration-200 enabled:cursor-pointer enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-25"
        >
          Lock in
        </button>
      )}
    </form>
  );
}
