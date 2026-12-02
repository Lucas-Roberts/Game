// app/api/news/route.ts
type Article = {
  url: string;
  title: string;
  seendate: string;
  domain: string;
  sourcecountry: string;
  socialimage?: string;
};
type Payload = { articles: Article[] };

type Store = {
  at: number;
  data: Payload | null;
  inflight: Promise<Payload> | null;
  lastCall: number;
  blockedUntil: number;
};

const g = globalThis as unknown as { __gdelt?: Store };
const store: Store = (g.__gdelt ??= {
  at: 0,
  data: null,
  inflight: null,
  lastCall: 0,
  blockedUntil: 0,
});

const CACHE_MS = 10 * 60 * 1000;   // serve cached data for 10 minutes
const COOLDOWN_MS = 5 * 60 * 1000; // stop calling GDELT for 5 minutes after a 429
const MIN_GAP_MS = 6000;           // GDELT wants 5s between calls
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const params = new URLSearchParams({
  query: '(election OR earthquake OR "central bank") sourcelang:english',
  mode: 'artlist',
  format: 'json',
  timespan: '24h',
  maxrecords: '75',
  sort: 'HybridRel',
});
const GDELT_URL = `https://api.gdeltproject.org/api/v2/doc/doc?${params}`;

async function callGdelt(): Promise<Payload> {
  const wait = store.lastCall + MIN_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  store.lastCall = Date.now();

  const res = await fetch(GDELT_URL, {
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  const body = await res.text();

  if (res.status === 429) throw new Error('RATE_LIMITED');
  if (!res.ok) throw new Error(`GDELT status ${res.status}: ${body.slice(0, 200)}`);
  if (!body.trim()) return { articles: [] };

  let json: { articles?: Article[] };
  try {
    json = JSON.parse(body);
  } catch {
    // GDELT sometimes sends rate-limit text with a 200 status
    if (body.includes('limit requests')) throw new Error('RATE_LIMITED');
    throw new Error(`GDELT returned text: ${body.slice(0, 200)}`);
  }

  const seen = new Set<string>();
  const articles = (json.articles ?? [])
    .filter((a) => {
      const k = a.title.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map(({ url, title, seendate, domain, sourcecountry, socialimage }) => ({
      url,
      title,
      seendate,
      domain,
      sourcecountry,
      socialimage,
    }));

  return { articles };
}

export async function GET() {
  // 1. Fresh cache
  if (store.data && Date.now() - store.at < CACHE_MS) {
    return Response.json(store.data);
  }

  // 2. Cooling down after a rate limit: don't touch GDELT at all
  if (Date.now() < store.blockedUntil) {
    if (store.data) return Response.json({ ...store.data, stale: true });
    return Response.json(
      {
        error: 'Cooling down after rate limit',
        retryInSeconds: Math.ceil((store.blockedUntil - Date.now()) / 1000),
      },
      { status: 503 }
    );
  }

  // 3. Join an existing request instead of starting another
  if (!store.inflight) {
    store.inflight = callGdelt()
      .then((data) => {
        store.data = data;
        store.at = Date.now();
        return data;
      })
      .catch((e) => {
        if (e instanceof Error && e.message === 'RATE_LIMITED') {
          store.blockedUntil = Date.now() + COOLDOWN_MS;
        }
        throw e;
      })
      .finally(() => {
        store.inflight = null;
      });
  }

  try {
    return Response.json(await store.inflight);
  } catch (error) {
    // 4. Fall back to stale data if we have any
    if (store.data) return Response.json({ ...store.data, stale: true });

    // Node's fetch hides the real network error inside error.cause
    const cause =
      error instanceof Error
        ? (error.cause as { code?: string; message?: string } | undefined)
        : undefined;
    console.error('GDELT fetch error:', error);

    return Response.json(
      {
        error: 'Could not fetch GDELT',
        details: error instanceof Error ? error.message : String(error),
        cause: cause ? `${cause.code ?? ''} ${cause.message ?? ''}`.trim() : undefined,
      },
      { status: 502 }
    );
  }
}