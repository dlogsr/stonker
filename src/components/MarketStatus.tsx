import React, { useEffect, useState } from 'react';
import { getMarketSession } from '../utils/marketSession';

const EXTENDED_NOTE = 'Extended hours \u00b7 headline price and tile color use the regular session';

export const MarketStatus: React.FC<{ overnightLive?: boolean }> = ({ overnightLive = false }) => {
  const [info, setInfo] = useState(() => getMarketSession());

  useEffect(() => {
    const id = setInterval(() => setInfo(getMarketSession()), 30_000);
    return () => clearInterval(id);
  }, []);

  const isRegular = info.session === 'regular';
  const note =
    info.session === 'pre' || info.session === 'post'
      ? EXTENDED_NOTE
      : info.session === 'overnight'
        ? overnightLive
          ? 'Overnight prices are indicative \u00b7 headline price and tile color use the regular session'
          : 'Overnight prices unavailable \u00b7 showing last after-hours price'
        : undefined;

  return (
    <div className={`market-status session-${info.session}`}>
      <span className="market-status-main">
        <span className="market-status-dot" />
        <span className="market-status-label">{info.label}</span>
        <span className="market-status-count">{info.countdown}</span>
      </span>
      {!isRegular && note && <span className="market-status-note">{note}</span>}
    </div>
  );
};
