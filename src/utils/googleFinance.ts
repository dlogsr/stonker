// Yahoo exchange codes (chart meta.exchangeName) -> Google Finance exchange prefixes
const EXCHANGES: Record<string, string> = {
  NMS: 'NASDAQ',
  NGM: 'NASDAQ',
  NCM: 'NASDAQ',
  NAS: 'NASDAQ',
  NYQ: 'NYSE',
  PCX: 'NYSEARCA',
  ASE: 'NYSEAMERICAN',
  BTS: 'BATS',
  OQB: 'OTCMKTS',
  OQX: 'OTCMKTS',
  PNK: 'OTCMKTS',
  OBB: 'OTCMKTS',
};

// Unknown or missing exchange: a Google search shows the finance card instead of a broken quote page
export function googleFinanceUrl(symbol: string, yahooExchange?: string): string {
  const exchange = EXCHANGES[(yahooExchange ?? '').toUpperCase()];
  return exchange
    ? `https://www.google.com/finance/quote/${symbol}:${exchange}`
    : `https://www.google.com/search?q=${encodeURIComponent(symbol + ' stock')}`;
}
