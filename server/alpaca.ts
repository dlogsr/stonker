// Overnight (8pm-4am ET, Sun evening - Fri morning) prices from Alpaca's free derived
// "overnight" feed. Yahoo's chart API stops at 8pm ET, so this fills the gap.
// Needs ALPACA_KEY_ID + ALPACA_SECRET_KEY; without them everything here is a no-op.

const SNAPSHOT_URL = 'https://data.alpaca.markets/v2/stocks/snapshots';
const CACHE_MS = 60_000;
const MAX_AGE_S = 8.5 * 3600; // longer than the 8h session: the trade is from an earlier night

export interface OvernightPrice {
  price: number;
  t: number; // epoch seconds
}

const cache = new Map<string, { ts: number; value: OvernightPrice | null }>();

export function overnightEnabled(): boolean {
  return Boolean(process.env.ALPACA_KEY_ID && process.env.ALPACA_SECRET_KEY);
}

const etParts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  weekday: 'short',
  hour: 'numeric',
  hourCycle: 'h23',
});

export function isOvernightSession(now: Date = new Date()): boolean {
  const parts = etParts.formatToParts(now);
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.find(p => p.type === 'weekday')?.value ?? '');
  const hour = Number(parts.find(p => p.type === 'hour')?.value);
  if (hour >= 20) return day !== 5 && day !== 6; // Sun-Thu evening
  if (hour < 4) return day >= 1 && day <= 5; // Mon-Fri early morning
  return false;
}

function parseSnapshot(s: any): OvernightPrice | null {
  const trade = s?.latestTrade;
  if (trade?.p > 0 && trade?.t) return { price: trade.p, t: Date.parse(trade.t) / 1000 };
  const quote = s?.latestQuote;
  if (quote?.bp > 0 && quote?.ap > 0 && quote?.t) {
    return { price: (quote.bp + quote.ap) / 2, t: Date.parse(quote.t) / 1000 };
  }
  const bar = s?.minuteBar;
  if (bar?.c > 0 && bar?.t) return { price: bar.c, t: Date.parse(bar.t) / 1000 };
  return null;
}

export async function fetchOvernightPrices(symbols: string[]): Promise<Map<string, OvernightPrice>> {
  const out = new Map<string, OvernightPrice>();
  if (!overnightEnabled() || symbols.length === 0) return out;

  const now = Date.now();
  const stale: string[] = [];
  for (const sym of symbols) {
    const hit = cache.get(sym);
    if (hit && now - hit.ts < CACHE_MS) {
      if (hit.value) out.set(sym, hit.value);
    } else {
      stale.push(sym);
    }
  }
  if (stale.length === 0) return out;

  try {
    const url = `${SNAPSHOT_URL}?symbols=${encodeURIComponent(stale.join(','))}&feed=overnight`;
    const res = await fetch(url, {
      headers: {
        'APCA-API-KEY-ID': process.env.ALPACA_KEY_ID!,
        'APCA-API-SECRET-KEY': process.env.ALPACA_SECRET_KEY!,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.warn(`[alpaca] snapshots returned ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
      return out;
    }
    const data = await res.json() as any;
    // Response is a symbol-keyed map; tolerate a { snapshots: {...} } wrapper
    const snaps = data?.snapshots ?? data ?? {};
    for (const sym of stale) {
      const value = parseSnapshot(snaps[sym]);
      cache.set(sym, { ts: now, value });
      if (value) out.set(sym, value);
    }
  } catch (err) {
    console.warn('[alpaca] overnight fetch failed:', (err as Error).message);
  }
  return out;
}

interface QuoteLike {
  symbol: string;
  price: number;
  chart?: { t: number; p: number; phase: string }[];
  afterHoursChange: number;
  afterHoursPercent: number;
  extendedSession: string | null;
  extendedPrice: number | null;
}

// Overlay overnight prices on quotes built from Yahoo data (mutates)
export async function applyOvernight(quotes: QuoteLike[], timeScale: string): Promise<void> {
  if (!overnightEnabled() || !isOvernightSession() || quotes.length === 0) return;
  const prices = await fetchOvernightPrices(quotes.map(q => q.symbol.toUpperCase()));

  for (const q of quotes) {
    const o = prices.get(q.symbol.toUpperCase());
    if (!o || !q.price || Date.now() / 1000 - o.t > MAX_AGE_S) continue;
    const diff = o.price - q.price;
    q.afterHoursChange = diff;
    q.afterHoursPercent = (diff / q.price) * 100;
    q.extendedSession = 'overnight';
    q.extendedPrice = o.price;
    if (timeScale === '1D' && q.chart?.length) {
      q.chart.push({ t: o.t, p: o.price, phase: 'overnight' });
    }
  }
}
