import { StockData } from '../types';

// StockTwits' AI-written summary, when one exists for the ticker
export function generateStockSummary(data: StockData): string | null {
  return data.sentiment?.aiSummary ?? null;
}
