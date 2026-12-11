// Server-only: one batch of questions per day, cached to data/questions-DATE.json.
// If generating fails, the newest cached quiz is served instead.

import fs from "node:fs/promises";
import path from "node:path";
import { generateQuestions } from "@/lib/ai/generateQuestions";
import { fetchStories } from "@/lib/news/fetchStories";
import type { DailyQuiz } from "@/lib/game/types";

// Note: writing to disk works locally but not on Vercel (read-only filesystem).
const DATA_DIR = path.join(process.cwd(), "data");
const CACHE_FILE = /^questions-\d{4}-\d{2}-\d{2}\.json$/;
const RETRY_AFTER_MS = 10 * 60 * 1000; // don't burn API quota while it's failing

let inFlight: Promise<DailyQuiz> | null = null;
let lastFailure: { at: number; error: unknown } | null = null;

export async function getDailyQuiz({ refresh = false } = {}): Promise<DailyQuiz> {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)

  if (!refresh) {
    const saved = await readQuiz(`questions-${today}.json`);
    if (saved) return saved;
  }

  try {
    if (!refresh && lastFailure && Date.now() - lastFailure.at < RETRY_AFTER_MS) {
      throw lastFailure.error;
    }
    // Requests arriving at the same time share one generation
    inFlight ??= generateAndSave(today).finally(() => {
      inFlight = null;
    });
    const quiz = await inFlight;
    lastFailure = null;
    return quiz;
  } catch (error) {
    if (error !== lastFailure?.error) {
      lastFailure = { at: Date.now(), error };
      console.error("Quiz generation failed:", error);
    }
    const fallback = await readNewestQuiz();
    if (!fallback) throw error;
    return { ...fallback, stale: fallback.date !== today };
  }
}

async function generateAndSave(date: string): Promise<DailyQuiz> {
  const stories = await fetchStories();
  if (stories.length === 0) throw new Error("NewsCatcher returned no stories");

  // Only the generated questions are saved, not the raw stories
  const quiz: DailyQuiz = { date, questions: await generateQuestions(stories) };

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, `questions-${date}.json`);
    // Write then rename, so a crash can't leave a half-written cache file
    await fs.writeFile(`${file}.tmp`, JSON.stringify(quiz, null, 2));
    await fs.rename(`${file}.tmp`, file);
  } catch (error) {
    console.error("Could not cache the quiz:", error);
  }
  return quiz;
}

async function readQuiz(name: string): Promise<DailyQuiz | null> {
  try {
    const quiz = JSON.parse(await fs.readFile(path.join(DATA_DIR, name), "utf8"));
    return Array.isArray(quiz.questions) && quiz.questions.length > 0 ? quiz : null;
  } catch {
    return null; // missing or unreadable
  }
}

async function readNewestQuiz(): Promise<DailyQuiz | null> {
  const names = await fs.readdir(DATA_DIR).catch(() => [] as string[]);
  for (const name of names.filter((n) => CACHE_FILE.test(n)).sort().reverse()) {
    const quiz = await readQuiz(name);
    if (quiz) return quiz;
  }
  return null;
}
