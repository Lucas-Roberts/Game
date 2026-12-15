"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import QuestionCard, { outcomeOf, type Outcome } from "@/app/components/questionCard";
import Typewriter from "@/app/components/typewriter";
import { useGame } from "@/hooks/useGame";
import type { DailyQuiz, Question } from "@/lib/game/types";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; quiz: DailyQuiz };

const TICK: Record<Outcome, string> = {
  correct: "bg-emerald-400",
  close: "bg-amber-300",
  wrong: "bg-rose-400",
};

// Loads today's quiz, then hands it to the game.
export default function GameScreen() {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });

  const fetchQuiz = useCallback(async () => {
    setLoad({ status: "loading" });
    try {
      const res = await fetch("/api/generate", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      setLoad({ status: "ready", quiz: data as DailyQuiz });
    } catch (err) {
      setLoad({
        status: "error",
        message: err instanceof Error ? err.message : "Could not load the quiz",
      });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void fetchQuiz();
  }, [fetchQuiz]);

  if (load.status === "loading") {
    return (
      <Terminal>
        <Typewriter text="> fetching today's headlines" speed={22} cursor />
      </Terminal>
    );
  }

  if (load.status === "error") {
    return (
      <Terminal>
        <p className="text-rose-300">&gt; error</p>
        <p className="mt-2 break-words text-neutral-500">{load.message}</p>
        <Pill onClick={fetchQuiz}>Try again</Pill>
      </Terminal>
    );
  }

  if (load.quiz.questions.length === 0) {
    return <Terminal>&gt; no questions today</Terminal>;
  }

  return <Game quiz={load.quiz} />;
}

function Game({ quiz }: { quiz: DailyQuiz }) {
  const game = useGame(quiz.questions);
  const { status, next } = game;

  // Enter moves on to the next question
  useEffect(() => {
    if (status !== "answered") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !e.repeat) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status, next]);

  if (game.status === "finished") {
    return (
      <Results
        date={quiz.date}
        score={game.score}
        maxScore={game.maxScore}
        questions={game.questions}
        points={game.results.map((r) => r.points)}
        onRestart={game.restart}
      />
    );
  }

  const question = game.currentQuestion;
  if (!question) return null;

  return (
    <div className="flex w-full max-w-md flex-col gap-4 px-4 pb-10">
      <header className="flex flex-col gap-3 text-xs text-neutral-500">
        <div className="flex items-center justify-between">
          <span>
            <span className="text-neutral-300">catch24</span> · {game.questionNumber}/{game.total}
            {quiz.stale && <span className="text-amber-300/80"> · from {quiz.date}</span>}
          </span>
          <span className="tabular-nums text-neutral-300">{game.score} pts</span>
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          {game.questions.map((_, i) => {
            const result = game.results[i];
            return (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                  result ? TICK[outcomeOf(result.points)] : i === game.results.length ? "bg-white/60" : "bg-white/15"
                }`}
              />
            );
          })}
        </div>
      </header>

      <QuestionCard
        key={game.questionNumber}
        question={question}
        result={game.status === "answered" ? game.lastResult : null}
        onAnswer={game.answer}
      >
        {game.status === "answered" && game.lastResult && (
          <div className="flex flex-col gap-4 text-sm">
            <p className={feedbackTone(game.lastResult.points)}>
              <Typewriter text={feedback(question, game.lastResult.points)} speed={12} />
            </p>
            <Source question={question} />
            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-600">press enter ↵</span>
              <Pill onClick={game.next} solid>
                {game.isLast ? "See results" : "Next"}
              </Pill>
            </div>
          </div>
        )}
      </QuestionCard>
    </div>
  );
}

function feedbackTone(points: number) {
  const outcome = outcomeOf(points);
  return outcome === "correct" ? "text-emerald-200" : outcome === "close" ? "text-amber-200" : "text-rose-200";
}

function feedback(question: Question, points: number) {
  const gained = points > 0 ? ` +${points}` : "";
  if (question.type === "multiple_choice") {
    return points > 0
      ? `> correct${gained}`
      : `> not quite. it was "${question.options[question.correctIndex]}"`;
  }
  const answer = `${question.answer.toLocaleString()}${question.unit ? ` ${question.unit}` : ""}`;
  if (points >= 100) return `> spot on${gained}`;
  return `> ${points > 0 ? "close" : "not quite"}${gained}. answer: ${answer}`;
}

function Source({ question }: { question: Question }) {
  if (!question.sourceName) return null;
  return (
    <p className="text-xs text-neutral-500">
      source:{" "}
      {question.sourceUrl ? (
        <a href={question.sourceUrl} target="_blank" rel="noreferrer" className="underline decoration-white/20 underline-offset-4 hover:text-neutral-300">
          {question.sourceName}
        </a>
      ) : (
        question.sourceName
      )}
    </p>
  );
}

function Results({
  date,
  score,
  maxScore,
  questions,
  points,
  onRestart,
}: {
  date: string;
  score: number;
  maxScore: number;
  questions: Question[];
  points: number[];
  onRestart: () => void;
}) {
  return (
    <div className="flex w-full max-w-md flex-col gap-5 px-4 pb-10">
      <div className="animate-[rise_500ms_ease-out_both] rounded-[32px] border border-white/10 bg-neutral-900/70 p-6 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
        <p className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">final · {date}</p>
        <p className="mt-3 text-6xl font-light tabular-nums text-neutral-50">
          {score}
          <span className="text-2xl text-neutral-600"> / {maxScore}</span>
        </p>

        <ol className="mt-6 divide-y divide-white/10 overflow-hidden rounded-[24px] bg-white/[0.04]">
          {questions.map((q, i) => (
            <li
              key={i}
              style={{ animationDelay: `${150 + i * 70}ms` }}
              className="flex animate-[rise_450ms_ease-out_both] items-center gap-3 px-5 py-3.5 text-sm"
            >
              <span className={`size-2 shrink-0 rounded-full ${TICK[outcomeOf(points[i])]}`} />
              <span className="flex-1 truncate text-neutral-300">{q.question}</span>
              <span className="tabular-nums text-neutral-500">+{points[i]}</span>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex justify-end">
          <Pill onClick={onRestart} solid>
            Play again
          </Pill>
        </div>
      </div>
    </div>
  );
}

function Terminal({ children }: { children: ReactNode }) {
  return <div className="mt-[28svh] flex max-w-md flex-col items-start px-6 text-sm text-neutral-300">{children}</div>;
}

function Pill({ onClick, solid, children }: { onClick: () => void; solid?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mt-0 cursor-pointer rounded-full px-6 py-3 text-sm font-medium transition duration-200 hover:scale-105 active:scale-95 ${
        solid ? "bg-white text-black" : "mt-4 border border-white/20 text-neutral-200 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}
