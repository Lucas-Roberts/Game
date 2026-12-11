// Server-only helper: fetches top stories from the NewsCatcher News API.
// Never import this from a client component, or your key could leak.
// Docs: https://www.newscatcherapi.com/docs/api-reference/search/search-news

const SEARCH_URL = "https://api.newscatcherapi.com/news-api/search";

export type Story = {
  summary: string;
  publishedAt: string | null;
  sourceName: string;
  sourceUrl: string | null;
  newsrooms: number;
};

type FetchOptions = {
  query?: string;
  limit?: number;
  window?: string;
};

// The fields we read from each NewsCatcher result
type NewsCatcherResult = {
  summary?: string;
  summary_en?: string;
  published_at?: string;
  url?: string;
  source?: { name?: string };
  story?: { newsrooms?: number };
};

const STATUS_HINTS: Record<number, string> = {
  401: "bad or missing API key",
  402: "out of credits",
  403: "not allowed on your plan",
  422: "invalid parameter",
  429: "rate limited",
};

export async function fetchStories({
  query = "top news",
  limit = 20,
  window = "1d",
}: FetchOptions = {}): Promise<Story[]> {
  const apiKey = process.env.NEWSCATCHER_API_KEY;
  if (!apiKey) {
    throw new Error(
      "NEWSCATCHER_API_KEY is not set. Add it to game/.env.local and restart `npm run dev`."
    );
  }

  const params = new URLSearchParams({
    q: query,
    effort: "low", // 1 credit per search
    limit: String(limit),
    collapse: "story", // one article per story
    search_window: window,
    languages: "en",
    min_newsrooms: "3", // only stories several outlets are covering
    content_type: "news",
  });

  const res = await fetch(`${SEARCH_URL}?${params}`, {
    headers: { "x-api-key": apiKey },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.text();
    const hint = STATUS_HINTS[res.status] ?? "request failed";
    const correlationId = res.headers.get("Correlation-ID");
    throw new Error(
      `NewsCatcher ${res.status} (${hint}): ${body} (Correlation-ID: ${correlationId})`
    );
  }

  const data: { results?: NewsCatcherResult[] } = await res.json();

  // Keep only the summary and attribution fields. Headlines, snippets and images
  // are publisher content, so they are deliberately left out.
  return (data.results ?? []).flatMap((r) => {
    const summary = r.summary_en ?? r.summary;
    if (!summary) return [];
    return [
      {
        summary,
        publishedAt: r.published_at ?? null,
        sourceName: r.source?.name ?? "Unknown",
        sourceUrl: r.url ?? null,
        newsrooms: r.story?.newsrooms ?? 0,
      },
    ];
  });
}
