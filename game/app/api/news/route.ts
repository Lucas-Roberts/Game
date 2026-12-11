import { connection, NextResponse } from "next/server";
import { fetchStories } from "@/lib/news/fetchStories";

// GET /api/news -> today's raw stories (summaries only).
// Debug route for checking the NewsCatcher connection. The game itself only
// uses /api/generate, so players never see the raw NewsCatcher data.
export async function GET() {
  await connection(); // always run per request, never prerender
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const stories = await fetchStories();
    return NextResponse.json({ count: stories.length, stories });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
