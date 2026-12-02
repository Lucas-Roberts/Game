"use client";

import QuestionBox from "@/app/components/questionBoxTemp";
import { useGame } from "@/hooks/useGame";
import { questions } from "@/lib/game/questions";

export default function GameScreen() {
  const game = useGame(questions);

  if (game.status === "finished") {
    return (
      <div style={{ maxWidth: 600, margin: "2rem auto", textAlign: "center" }}>
        <h2>Game over</h2>
        <p>
          You scored {game.score} out of {game.total}.
        </p>
        <button type="button" onClick={game.restart}>
          Play again
        </button>
      </div>
    );
  }

  const question = game.currentQuestion;
  if (!question) return <p>No questions available.</p>;

  const isLast = game.questionNumber === game.total;

  return (
    <div>
      <p style={{ textAlign: "center" }}>
        Question {game.questionNumber} of {game.total} · Score: {game.score}
      </p>

      <QuestionBox
        question={question.text}
        options={question.options}
        onAnswer={(_option, index) => game.answer(index)}
      >
        {game.status === "answered" && (
          <div>
            <p>
              {game.isCorrect
                ? "Correct!"
                : `Wrong. The answer was ${question.options[question.answer]}.`}
            </p>
            <button type="button" onClick={game.next}>
              {isLast ? "See results" : "Next question"}
            </button>
          </div>
        )}
      </QuestionBox>
    </div>
  );
}