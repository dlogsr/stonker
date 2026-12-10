import React, { useEffect, useState } from 'react';
import { getMarketSession } from '../utils/marketSession';

const NOTES: Partial<Record<string, string>> = {
  pre: 'Extended hours · headline price and tile color use the regular session',
  post: 'Extended hours · headline price and tile color use the regular session',
  overnight: 'Overnight quotes aren’t available from Yahoo · showing last after-hours price',
  break: 'Overnight session resumes at 9pm ET',
};

export const MarketStatus: React.FC = () => {
  const [info, setInfo] = useState(() => getMarketSession());

  useEffect(() => {
    const id = setInterval(() => setInfo(getMarketSession()), 30_000);
    return () => clearInterval(id);
  }, []);

  const isRegular = info.session === 'regular';
  const note = NOTES[info.session];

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
