export type MarketSession = 'regular' | 'pre' | 'post' | 'overnight' | 'break' | 'closed';

export interface SessionInfo {
  session: MarketSession;
  label: string;
  countdown: string;
}

// 23/5 schedule in US Eastern: overnight 9pm-4am (Sun 9pm through Fri 4am),
// pre 4:00-9:30, regular 9:30-16:00, after-hours 16:00-20:00, 8-9pm break.
// Exchange holidays are not modeled.
const PRE = 4 * 60;
const OPEN = 9 * 60 + 30;
const CLOSE = 16 * 60;
const POST_END = 20 * 60;
const OVERNIGHT_START = 21 * 60;

const etParts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  weekday: 'short',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});

function easternNow(now: Date): { day: number; minutes: number } {
  const parts = etParts.formatToParts(now);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

function fmtDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function minutesUntilRegularOpen(day: number, minutes: number): number {
  for (let k = 0; k <= 7; k++) {
    const d = (day + k) % 7;
    if (d < 1 || d > 5) continue;
    const delta = k * 1440 + OPEN - minutes;
    if (delta > 0) return delta;
  }
  return 0;
}

export function getMarketSession(now: Date = new Date()): SessionInfo {
  const { day, minutes } = easternNow(now);
  const weekday = day >= 1 && day <= 5;

  let session: MarketSession;
  if (weekday && minutes >= OPEN && minutes < CLOSE) session = 'regular';
  else if (weekday && minutes >= PRE && minutes < OPEN) session = 'pre';
  else if (weekday && minutes >= CLOSE && minutes < POST_END) session = 'post';
  else if (weekday && minutes >= POST_END && minutes < OVERNIGHT_START) session = day === 5 ? 'closed' : 'break';
  else if (weekday && minutes < PRE) session = 'overnight';
  else if (day === 0 && minutes >= OVERNIGHT_START) session = 'overnight';
  else if (weekday && day !== 5 && minutes >= OVERNIGHT_START) session = 'overnight';
  else session = 'closed';

  const labels: Record<MarketSession, string> = {
    regular: 'MARKET OPEN',
    pre: 'PRE-MARKET',
    post: 'AFTER-HOURS',
    overnight: 'OVERNIGHT',
    break: 'BREAK',
    closed: 'CLOSED',
  };

  const countdown = session === 'regular'
    ? `closes in ${fmtDuration(CLOSE - minutes)}`
    : `regular open in ${fmtDuration(minutesUntilRegularOpen(day, minutes))}`;

  return { session, label: labels[session], countdown };
}
