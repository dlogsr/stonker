import React, { useState, useMemo } from 'react';
import { StockData, TimeScale } from '../types';
import { Sparkline } from './Sparkline';
import { generateStockSummary } from '../utils/stockSummary';

interface Props {
  data: StockData;
  onRemove: (symbol: string) => void;
  timeScale?: TimeScale;
}

function googleExchange(yahooExchange?: string): string {
  const e = yahooExchange ?? '';
  if (/nasdaq/i.test(e)) return 'NASDAQ';
  if (/arca/i.test(e)) return 'NYSEARCA';
  if (/nyse/i.test(e)) return 'NYSE';
  return 'NASDAQ';
}

export const StockCard: React.FC<Props> = ({ data, onRemove, timeScale = '1D' }) => {
  const [expanded, setExpanded] = useState(false);
  const { quote, sentiment } = data;
  const isPositive = quote.change >= 0;

  // Row tinting: always based on overall day change
  const ahPct = quote.afterHoursPercent ?? 0;
  const hasSwing = Math.abs(ahPct) >= 0.5;
  const extLabel = quote.extendedSession === 'pre' ? 'PRE' : quote.extendedSession === 'overnight' ? 'NIGHT' : 'AH';
  const trendClass = isPositive ? 'trend-up' : 'trend-dn';

  const summary = useMemo(() => generateStockSummary(data), [data]);

  const fmtPct = (v: number | undefined) => {
    if (v == null) return '--';
    const s = v >= 0 ? '+' : '';
    return `${s}${v.toFixed(1)}%`;
  };

  return (
    <div className={`stock-row ${expanded ? 'expanded' : ''} ${trendClass}`} onClick={() => setExpanded(!expanded)}>
      {/* Main row: symbol | chart | price */}
      <div className="stock-row-main">
        <div className="stock-row-left">
          <a
            className="stock-ticker ticker-link"
            href={`https://www.google.com/finance/quote/${quote.symbol}:${googleExchange(quote.exchange)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
          >
            {quote.symbol}
          </a>
          <span className="stock-company">{quote.name}</span>
        </div>

        <div className="stock-row-chart">
          {quote.chart && quote.chart.length > 1 && (
            <Sparkline
              points={quote.chart}
              previousClose={quote.previousClose ?? quote.price}
              timeScale={timeScale}
            />
          )}
        </div>

        <div className="stock-row-right">
          <span className="stock-price">${quote.price.toFixed(2)}</span>
          <span className={`stock-delta ${isPositive ? 'up' : 'dn'}`}>
            {isPositive ? '+' : ''}{quote.change.toFixed(2)} ({isPositive ? '+' : ''}{quote.changePercent.toFixed(2)}%)
          </span>
          {quote.extendedSession && quote.extendedPrice != null && (
            <span className={`stock-ext ${ahPct >= 0 ? 'up' : 'dn'}`}>
              {extLabel} ${quote.extendedPrice.toFixed(2)}
            </span>
          )}
        </div>

        <button
          className="row-remove"
          onClick={(e) => { e.stopPropagation(); onRemove(quote.symbol); }}
        >
          &times;
        </button>
      </div>

      {/* Data indicators row */}
      <div className="stock-row-indicators">
        <span className={`ind-chip ${(quote.weekChange ?? 0) >= 0 ? 'ind-up' : 'ind-dn'}`}>
          1W {fmtPct(quote.weekChange)}
        </span>
        <span className={`ind-chip ${(quote.monthChange ?? 0) >= 0 ? 'ind-up' : 'ind-dn'}`}>
          1M {fmtPct(quote.monthChange)}
        </span>
        {hasSwing && (
          <span className={`ind-chip ${ahPct > 0 ? 'ind-up' : 'ind-dn'}`}>
            {extLabel} {fmtPct(ahPct)}
          </span>
        )}
        {quote.signals?.map(sig => (
          <span key={sig} className={`ind-chip ind-signal ${sig.includes('UP') || sig.includes('HIGH') ? 'ind-up' : sig.includes('DN') || sig.includes('LOW') ? 'ind-dn' : 'ind-neutral'}`}>
            {sig}
          </span>
        ))}
      </div>

      {/* Sentiment pill row */}
      {sentiment && (
        <div className="stock-row-sentiment">
          <span className={`pill pill-${sentiment.sentiment}`}>
            {sentiment.sentiment}
          </span>
          <span className="sentiment-text">{sentiment.summary}</span>
        </div>
      )}
      {!sentiment && (
        <div className="stock-row-sentiment">
          <span className="sentiment-text loading-pulse">loading sentiment...</span>
        </div>
      )}

      {/* Expanded detail panel */}
      {expanded && (
        <div className="stock-detail">
          {summary && (
            <div className="stock-summary">
              <div className="stock-summary-icon">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a4 4 0 0 1 4 4c0 1.5-.8 2.8-2 3.5V11h3a3 3 0 0 1 3 3v1a2 2 0 0 1-2 2h-1v3a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-3H6a2 2 0 0 1-2-2v-1a3 3 0 0 1 3-3h3V9.5A4 4 0 0 1 8 6a4 4 0 0 1 4-4z"/>
                </svg>
              </div>
              <p className="stock-summary-text">{summary}</p>
            </div>
          )}
          <div className="detail-stats">
            {quote.open != null && <Stat label="Open" value={`$${quote.open.toFixed(2)}`} />}
            {quote.high != null && <Stat label="High" value={`$${quote.high.toFixed(2)}`} />}
            {quote.low != null && <Stat label="Low" value={`$${quote.low.toFixed(2)}`} />}
            {quote.previousClose != null && <Stat label="Prev Close" value={`$${quote.previousClose.toFixed(2)}`} />}
            {quote.volume && <Stat label="Vol" value={quote.volume} />}
            {quote.marketCap && <Stat label="Mkt Cap" value={quote.marketCap} />}
            {quote.fiftyTwoWeekHigh != null && <Stat label="52W H" value={`$${quote.fiftyTwoWeekHigh.toFixed(2)}`} />}
            {quote.fiftyTwoWeekLow != null && <Stat label="52W L" value={`$${quote.fiftyTwoWeekLow.toFixed(2)}`} />}
            {quote.earningsDate && <Stat label="Earnings" value={quote.earningsDate} />}
          </div>

          {sentiment?.headlines && sentiment.headlines.length > 0 && (
            <div className="detail-news">
              <div className="feed-title">In the news</div>
              {sentiment.headlines.map((h, i) => (
                <a
                  key={i}
                  className="news-item"
                  href={h.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                >
                  <span className="news-title">{h.title}</span>
                  {h.summary && <span className="news-blurb">{h.summary}</span>}
                  <span className="news-meta">
                    {h.publisher}{h.publishedAt ? ` \u00b7 ${timeAgo(h.publishedAt)}` : ''}
                  </span>
                </a>
              ))}
            </div>
          )}

          {sentiment && sentiment.sources.some(src => src.type !== 'news') && (
            <div className="detail-feed">
              <div className="feed-title">Recent chatter</div>
              {sentiment.sources.filter(src => src.type !== 'news').slice(0, 8).map((src, i) => (
                <div key={i} className={`feed-item feed-${src.sentiment}`}>
                  <span className={`feed-badge badge-${src.type}`}>{src.type === 'stocktwits' ? 'ST' : src.type === 'reddit' ? 'WSB' : 'News'}</span>
                  {src.url ? (
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="feed-text"
                    >
                      {src.title.length > 120 ? src.title.substring(0, 117) + '...' : src.title}
                    </a>
                  ) : (
                    <span className="feed-text">
                      {src.title.length > 120 ? src.title.substring(0, 117) + '...' : src.title}
                    </span>
                  )}
                  <span className={`feed-dot dot-${src.sentiment}`} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

function timeAgo(epoch?: number): string {
  if (!epoch) return '';
  const mins = Math.max(1, Math.round((Date.now() / 1000 - epoch) / 60));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="stat">
    <span className="stat-label">{label}</span>
    <span className="stat-value">{value}</span>
  </div>
);
