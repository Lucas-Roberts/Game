"use client";

// Temporary component for building out game logic.
// With no props it renders the dummy question below, so you can see it straight away.

type QuestionBoxProps = {
  question?: string;
  options?: string[];
  onAnswer?: (option: string, index: number) => void;
  answered?: boolean; // true once the player has picked an answer
  selected?: number | null; // index the player picked
  correctIndex?: number; // index of the correct option
  children?: React.ReactNode;
};

const DUMMY_QUESTION = "Which planet is known as the Red Planet?";
const DUMMY_OPTIONS = ["Venus", "Mars", "Jupiter", "Mercury"];

const GREEN = "#bfe8c3";
const RED = "#f3c1c1";
const NEUTRAL = "#ffffff";

export default function QuestionBox({
  question = DUMMY_QUESTION,
  options = DUMMY_OPTIONS,
  onAnswer,
  answered = false,
  selected = null,
  correctIndex,
  children,
}: QuestionBoxProps) {
  function backgroundFor(index: number) {
    if (!answered) return NEUTRAL;
    if (index === correctIndex) return GREEN; // always reveal the right answer
    if (index === selected) return RED; // the player's wrong pick
    return NEUTRAL;
  }

  return (
    <div
      style={{
        maxWidth: 600,
        margin: "1rem auto",
        padding: "1.5rem",
        border: "2px solid #333",
        borderRadius: 8,
      }}
    >
      <p style={{ fontSize: "1.25rem", margin: 0 }}>{question}</p>

      <div
        style={{
          display: "grid",
          gap: "0.5rem",
          marginTop: "1rem",
        }}
      >
        {options.map((option, index) => (
          <button
            key={option}
            type="button"
            disabled={answered}
            onClick={() => onAnswer?.(option, index)}
            style={{
              padding: "0.5rem",
              textAlign: "left",
              cursor: answered ? "default" : "pointer",
              background: backgroundFor(index),
              color: "#111", // keeps text readable when the button is disabled
              border: "1px solid #333",
              borderRadius: 4,
            }}
          >
            {option}
          </button>
        ))}
      </div>

      {children && <div style={{ marginTop: "1rem" }}>{children}</div>}
    </div>
  );
}