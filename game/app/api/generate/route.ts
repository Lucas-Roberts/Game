import { connection, NextResponse } from "next/server";
import { getDailyQuiz } from "@/lib/game/dailyQuiz";

// GET /api/generate            -> today's quiz (generated once, then cached)
// GET /api/generate?refresh=1  -> force a regeneration (dev only; uses API quota)
export async function GET(request: Request) {
  await connection(); // always run per request, never prerender

  const refresh =
    process.env.NODE_ENV !== "production" &&
    new URL(request.url).searchParams.get("refresh") === "1";

  try {
    return NextResponse.json(await getDailyQuiz({ refresh }));
  } catch (err) {
    // Only reached when generation failed and there is no cached quiz at all
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
