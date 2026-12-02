import type { Question } from "./types";

// Static data for now. Later this gets replaced by AI-generated questions.
export const questions: Question[] = [
  {
    id: 1,
    text: "Which planet is known as the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Mercury"],
    answer: 1,
  },
  {
    id: 2,
    text: "What is the capital of Australia?",
    options: ["Sydney", "Melbourne", "Canberra", "Perth"],
    answer: 2,
  },
  {
    id: 3,
    text: "Which ocean is the largest?",
    options: ["Atlantic", "Indian", "Arctic", "Pacific"],
    answer: 3,
  },
  {
    id: 4,
    text: "How many sides does a hexagon have?",
    options: ["5", "6", "7", "8"],
    answer: 1,
  },
  {
    id: 5,
    text: "Who wrote Romeo and Juliet?",
    options: ["Charles Dickens", "Jane Austen", "William Shakespeare", "Mark Twain"],
    answer: 2,
  },
];