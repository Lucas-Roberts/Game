// Server-only: turns news summaries into quiz questions with Gemini.

import { GoogleGenAI } from "@google/genai";
import type { Story } from "@/lib/news/fetchStories";
import type { Question } from "@/lib/game/types";

const MODEL = "gemini-3.8-flash"; // stable Flash model with a free tier
const NUMERICAL_COUNT = 3;
const MULTIPLE_CHOICE_COUNT = 3;

const SYSTEM_PROMPT = `You write questions for a daily news quiz game.

You will be given a numbered list of news story summaries. Write exactly
${NUMERICAL_COUNT} numerical questions and ${MULTIPLE_CHOICE_COUNT} multiple choice questions.

- Numerical: the answer is a single number stated in the summary (a score, a
  price, a count, a duration...). Give the unit separately, or "" if none.
- Multiple choice: 4 options, exactly one correct. Make the wrong options
  plausible but clearly wrong according to the summary.

Rules:
- Use ONLY facts stated in the summaries. Do not add outside knowledge.
- Each question must come from a different story.
- Skip any story involving death, violence, crime, accidents, abuse or other
  tragedy, and anything politically divisive. Prefer sport, science, culture,
  business and light or quirky stories.
- Questions must make sense without having read the story, and must not
  reveal the answer.
- Rephrase rather than copying the summary's wording.
- "story" is the number of the story the question came from.`;

// Structured output: asks the API for a reply matching this schema.
const OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["numerical", "multiple_choice"],
  properties: {
    numerical: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["story", "question", "answer", "unit"],
        properties: {
          story: { type: "integer" },
          question: { type: "string" },
          answer: { type: "number" },
          unit: { type: "string" },
        },
      },
    },
    multiple_choice: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["story", "question", "options", "correct_index"],
        properties: {
          story: { type: "integer" },
          question: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correct_index: { type: "integer" },
        },
      },
    },
  },
};

type ModelOutput = {
  numerical: { story: number; question: string; answer: number; unit: string }[];
  multiple_choice: {
    story: number;
    question: string;
    options: string[];
    correct_index: number;
  }[];
};

// The schema covers the shape; this checks the things it can't express.
function validate(out: ModelOutput, storyCount: number) {
  if (out.numerical.length !== NUMERICAL_COUNT) {
    throw new Error(`Expected ${NUMERICAL_COUNT} numerical, got ${out.numerical.length}`);
  }
  if (out.multiple_choice.length !== MULTIPLE_CHOICE_COUNT) {
    throw new Error(
      `Expected ${MULTIPLE_CHOICE_COUNT} multiple choice, got ${out.multiple_choice.length}`
    );
  }
  for (const q of [...out.numerical, ...out.multiple_choice]) {
    if (q.story < 1 || q.story > storyCount) throw new Error(`Bad story number ${q.story}`);
  }
  for (const q of out.multiple_choice) {
    if (q.options.length !== 4) throw new Error("Multiple choice needs 4 options");
    if (q.correct_index < 0 || q.correct_index > 3) throw new Error("Bad correct_index");
  }
}

// Alternate numerical and multiple choice so the game has some variety
function toQuestions(out: ModelOutput, stories: Story[]): Question[] {
  const source = (n: number) => ({
    sourceName: stories[n - 1]?.sourceName ?? null,
    sourceUrl: stories[n - 1]?.sourceUrl ?? null,
  });
  const numerical: Question[] = out.numerical.map((q) => ({
    type: "numerical",
    question: q.question,
    answer: q.answer,
    unit: q.unit,
    ...source(q.story),
  }));
  const multipleChoice: Question[] = out.multiple_choice.map((q) => ({
    type: "multiple_choice",
    question: q.question,
    options: q.options,
    correctIndex: q.correct_index,
    ...source(q.story),
  }));

  const mixed: Question[] = [];
  for (let i = 0; i < Math.max(numerical.length, multipleChoice.length); i++) {
    if (multipleChoice[i]) mixed.push(multipleChoice[i]);
    if (numerical[i]) mixed.push(numerical[i]);
  }
  return mixed;
}

export async function generateQuestions(
  stories: Story[],
  attempts = 2
): Promise<Question[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to game/.env.local and restart `npm run dev`."
    );
  }
  const client = new GoogleGenAI({ apiKey });
  const list = stories.map((s, i) => `${i + 1}. ${s.summary}`).join("\n");
  let lastError: unknown;

  for (let i = 0; i < attempts; i++) {
    // API errors (bad key, rate limit, outage) throw straight out of here;
    // the loop only retries replies that fail our checks.
    const interaction = await client.interactions.create(
      {
        model: MODEL,
        system_instruction: SYSTEM_PROMPT,
        input: `Here are today's stories:\n\n${list}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: OUTPUT_SCHEMA,
        },
        store: false, // don't keep the conversation on Google's side
      },
      { timeout: 60_000 }
    );

    try {
      if (!interaction.output_text) throw new Error("No text in reply");
      const out = JSON.parse(interaction.output_text) as ModelOutput;
      validate(out, stories.length);
      return toQuestions(out, stories);
    } catch (err) {
      lastError = err;
    }
  }

  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(`Model did not return valid questions: ${reason}`);
}
