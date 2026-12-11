"use client";

import { useCallback, useEffect, useState } from "react";
import QuestionCard from "@/app/components/questionCard";
import { useGame } from "@/hooks/useGame";
import type { DailyQuiz, Question } from "@/lib/game/types";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; quiz: DailyQuiz };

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
    return <Message>Reading today&apos;s papers…</Message>;
  }

  if (load.status === "error") {
    return (
      <Message>
        <p>The presses jammed.</p>
        <p className="mt-2 max-w-xl font-mono text-sm opacity-70">{load.message}</p>
        <Button onClick={fetchQuiz}>Try again</Button>
      </Message>
    );
  }

  if (load.quiz.questions.length === 0) {
    return <Message>No questions today.</Message>;
  }

  return <Game quiz={load.quiz} />;
}

function Game({ quiz }: { quiz: DailyQuiz }) {
  const game = useGame(quiz.questions);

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
    <div className="flex w-full flex-col items-center gap-4 px-4 py-10">
      {quiz.stale && (
        <p className="font-serif text-sm text-[#f4ecd8]/70">
          Today&apos;s edition is delayed. Playing the {quiz.date} quiz.
        </p>
      )}
      <p className="font-jacquard text-3xl text-[#f4ecd8]">
        Question {game.questionNumber} of {game.total} · {game.score} pts
      </p>

      <QuestionCard
        key={game.questionNumber}
        question={question}
        result={game.status === "answered" ? game.lastResult : null}
        onAnswer={game.answer}
      >
        {game.status === "answered" && game.lastResult && (
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <p className="font-bold">
                {feedback(question, game.lastResult.points)} +{game.lastResult.points}
              </p>
              <Source question={question} />
            </div>
            <Button onClick={game.next} dark>
              {game.isLast ? "See results" : "Next"}
            </Button>
          </div>
        )}
      </QuestionCard>
    </div>
  );
}

function feedback(question: Question, points: number) {
  if (question.type === "multiple_choice") {
    return points > 0
      ? "Correct!"
      : `Wrong. It was "${question.options[question.correctIndex]}".`;
  }
  const answer = `${question.answer.toLocaleString()}${question.unit ? ` ${question.unit}` : ""}`;
  if (points === 100) return `Spot on! ${answer}.`;
  return `The answer was ${answer}.`;
}

function Source({ question }: { question: Question }) {
  if (!question.sourceName) return null;
  return (
    <p className="text-sm opacity-70">
      Source:{" "}
      {question.sourceUrl ? (
        <a href={question.sourceUrl} target="_blank" rel="noreferrer" className="underline">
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
    <div className="flex w-full flex-col items-center px-4 py-10">
      <div className="w-full max-w-xl bg-[#e6e1d1] p-6 font-serif text-[#211e19] shadow-[0_20px_40px_rgba(0,0,0,0.5)]">
        <p className="text-xs uppercase tracking-widest opacity-60">Final edition · {date}</p>
        <h2 className="mt-1 font-jacquard text-5xl">
          {score} / {maxScore}
        </h2>
        <ol className="mt-4 divide-y divide-[#211e19]/20">
          {questions.map((q, i) => (
            <li key={i} className="flex gap-3 py-2 text-sm">
              <span className="flex-1">{q.question}</span>
              <span className="w-12 text-right font-bold">+{points[i]}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex justify-end">
          <Button onClick={onRestart} dark>
            Play again
          </Button>
        </div>
      </div>
    </div>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 text-center font-jacquard text-4xl text-[#f4ecd8]">
      {children}
    </div>
  );
}

function Button({
  onClick,
  dark,
  children,
}: {
  onClick: () => void;
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mt-4 cursor-pointer px-5 py-2 font-serif text-base ${
        dark ? "bg-[#211e19] text-[#f4ecd8]" : "border border-[#f4ecd8] text-[#f4ecd8]"
      }`}
    >
      {children}
    </button>
  );
}
