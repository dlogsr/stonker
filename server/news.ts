export interface Headline {
  title: string;
  publisher: string;
  url: string;
  summary?: string;
  publishedAt?: number; // epoch seconds
}

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
const CACHE_MS = 15 * 60 * 1000;
const cache = new Map<string, { ts: number; items: Headline[] }>();

// Finnhub free tier (60 calls/min) — optional, adds a short article blurb
async function fetchFinnhub(symbol: string): Promise<Headline[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return [];
  try {
    const to = new Date();
    const from = new Date(to.getTime() - 7 * 86400_000);
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const url = `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(symbol)}&from=${day(from)}&to=${day(to)}&token=${key}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      console.warn(`[news] Finnhub ${symbol} returned ${res.status}`);
      return [];
    }
    const data = await res.json() as any[];
    return (Array.isArray(data) ? data : []).slice(0, 15).map((a: any) => ({
      title: String(a.headline ?? '').trim(),
      publisher: String(a.source ?? ''),
      url: String(a.url ?? ''),
      summary: a.summary ? String(a.summary).trim().slice(0, 220) : undefined,
      publishedAt: typeof a.datetime === 'number' ? a.datetime : undefined,
    })).filter(h => h.title && h.url);
  } catch (err) {
    console.warn(`[news] Finnhub failed for ${symbol}:`, (err as Error).message);
    return [];
  }
}

// Keyless: curated publishers with related-ticker tagging
async function fetchYahooNews(symbol: string): Promise<Headline[]> {
  try {
    const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(symbol)}&quotesCount=0&newsCount=10`;
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const data = await res.json() as any;
    return (data?.news ?? [])
      .filter((n: any) => !n.relatedTickers?.length || n.relatedTickers.includes(symbol))
      .map((n: any) => ({
        title: String(n.title ?? '').trim(),
        publisher: String(n.publisher ?? ''),
        url: String(n.link ?? ''),
        publishedAt: typeof n.providerPublishTime === 'number' ? n.providerPublishTime : undefined,
      }))
      .filter((h: Headline) => h.title && h.url);
  } catch {
    return [];
  }
}

// Fallback only: titles arrive as "Headline - Publisher"
async function fetchGoogleNews(symbol: string): Promise<Headline[]> {
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(symbol + ' stock')}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Stonker/1.0' }, signal: AbortSignal.timeout(5000) });
    const xml = await res.text();
    const items: Headline[] = [];
    const re = /<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>/g;
    let m;
    while ((m = re.exec(xml)) !== null && items.length < 6) {
      const raw = m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').trim();
      const cut = raw.lastIndexOf(' - ');
      items.push({
        title: cut > 0 ? raw.slice(0, cut) : raw,
        publisher: cut > 0 ? raw.slice(cut + 3) : 'Google News',
        url: m[2].trim(),
      });
    }
    return items;
  } catch {
    return [];
  }
}

const dedupeKey = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);

export async function fetchNews(symbol: string, limit = 3): Promise<Headline[]> {
  const hit = cache.get(symbol);
  if (hit && Date.now() - hit.ts < CACHE_MS) return hit.items;

  const [finnhub, yahoo] = await Promise.all([fetchFinnhub(symbol), fetchYahooNews(symbol)]);
  let merged = [...finnhub, ...yahoo];
  if (merged.length < limit) merged = [...merged, ...(await fetchGoogleNews(symbol))];

  const seen = new Set<string>();
  const items = merged
    .filter(h => {
      const k = dedupeKey(h.title);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
    .slice(0, limit);

  cache.set(symbol, { ts: Date.now(), items });
  return items;
}
