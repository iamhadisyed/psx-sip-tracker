import { ktradeFees } from '../lib/fees'
import type { Dividend, Instrument, Trade } from '../types'

function buy(id: string, symbol: string, date: string, qty: number, price: number): Trade {
  const { commission, sst, totalFee } = ktradeFees(qty, price)
  return {
    id,
    symbol,
    date,
    qty,
    price,
    commission,
    sst,
    totalCost: qty * price + totalFee,
  }
}

export const MOCK_SIP_MONTHLY = 100_000

export const mockInstruments: Instrument[] = [
  { symbol: 'FFC', name: 'Fauji Fertilizer Company', type: 'Stock', category: 'Fertilizer', targetPct: 14, currentPrice: 176.4, schedule: 'MONTHLY' },
  { symbol: 'EFERT', name: 'Engro Fertilizers', type: 'Stock', category: 'Fertilizer', targetPct: 12, currentPrice: 88.15, schedule: '15_DAYS' },
  { symbol: 'FATIMA', name: 'Fatima Fertilizer', type: 'Stock', category: 'Fertilizer', targetPct: 8, currentPrice: 47.6, schedule: 'MONTHLY' },
  { symbol: 'MEBL', name: 'Meezan Bank', type: 'Stock', category: 'Banking', targetPct: 12, currentPrice: 271.8, schedule: '7_DAYS' },
  { symbol: 'OGDC', name: 'Oil & Gas Development Co.', type: 'Stock', category: 'Oil & Gas', targetPct: 10, currentPrice: 151.25, schedule: 'MONTHLY' },
  { symbol: 'HUBC', name: 'The Hub Power Company', type: 'Stock', category: 'Power', targetPct: 10, currentPrice: 158.9, schedule: '15_DAYS' },
  { symbol: 'SYS', name: 'Systems Limited', type: 'Stock', category: 'Technology', targetPct: 8, currentPrice: 542.0, schedule: 'MONTHLY' },
  { symbol: 'LUCK', name: 'Lucky Cement', type: 'Stock', category: 'Cement', targetPct: 10, currentPrice: 968.5, schedule: 'MONTHLY' },
  { symbol: 'NATF', name: 'National Foods', type: 'Stock', category: 'Food', targetPct: 8, currentPrice: 204.3, schedule: '7_DAYS' },
  { symbol: 'MZNPETF', name: 'Meezan Pakistan ETF', type: 'ETF', category: 'ETF', targetPct: 8, currentPrice: 18.42, schedule: 'DAILY' },
]

export const mockTrades: Trade[] = [
  buy('t-ffc-1', 'FFC', '2025-03-14', 220, 158.4),
  buy('t-ffc-2', 'FFC', '2025-06-12', 160, 167.85),
  buy('t-ffc-3', 'FFC', '2025-09-08', 140, 174.2),
  buy('t-ffc-4', 'FFC', '2025-11-18', 90, 183.1),

  buy('t-efert-1', 'EFERT', '2025-04-03', 280, 76.5),
  buy('t-efert-2', 'EFERT', '2025-07-16', 240, 83.25),
  buy('t-efert-3', 'EFERT', '2025-10-21', 180, 91.4),

  buy('t-fatima-1', 'FATIMA', '2025-02-11', 420, 41.8),
  buy('t-fatima-2', 'FATIMA', '2025-08-13', 300, 45.9),
  buy('t-fatima-3', 'FATIMA', '2025-12-02', 160, 49.35),

  buy('t-mebl-1', 'MEBL', '2025-01-22', 70, 238.5),
  buy('t-mebl-2', 'MEBL', '2025-05-19', 55, 256.0),
  buy('t-mebl-3', 'MEBL', '2025-09-23', 40, 274.4),
  buy('t-mebl-4', 'MEBL', '2025-12-09', 25, 289.75),

  buy('t-ogdc-1', 'OGDC', '2025-03-07', 240, 126.8),
  buy('t-ogdc-2', 'OGDC', '2025-08-04', 180, 134.6),
  buy('t-ogdc-3', 'OGDC', '2025-11-14', 120, 143.9),

  buy('t-hubc-1', 'HUBC', '2025-04-21', 210, 146.2),
  buy('t-hubc-2', 'HUBC', '2025-09-11', 150, 157.8),
  buy('t-hubc-3', 'HUBC', '2025-12-04', 80, 164.5),

  buy('t-sys-1', 'SYS', '2025-02-27', 28, 468.0),
  buy('t-sys-2', 'SYS', '2025-07-08', 22, 512.5),
  buy('t-sys-3', 'SYS', '2025-11-05', 16, 538.0),

  buy('t-luck-1', 'LUCK', '2025-03-26', 22, 872.0),
  buy('t-luck-2', 'LUCK', '2025-08-19', 18, 928.5),
  buy('t-luck-3', 'LUCK', '2025-12-11', 12, 981.0),

  buy('t-natf-1', 'NATF', '2025-05-06', 140, 182.4),
  buy('t-natf-2', 'NATF', '2025-09-29', 110, 196.75),
  buy('t-natf-3', 'NATF', '2025-12-08', 70, 209.1),

  buy('t-mzn-1', 'MZNPETF', '2025-06-02', 1800, 14.15),
  buy('t-mzn-2', 'MZNPETF', '2025-09-02', 1400, 16.05),
  buy('t-mzn-3', 'MZNPETF', '2025-11-03', 900, 17.35),
  buy('t-mzn-4', 'MZNPETF', '2025-12-16', 700, 18.1),
]

export const mockTechSignals: Record<string, { rsi_14: number; ma_50: number; tech_signal: 'Oversold' | 'Dip' | 'Overbought' | 'Neutral' }> = {
  FFC: { rsi_14: 42.1, ma_50: 171.2, tech_signal: 'Dip' },
  EFERT: { rsi_14: 28.6, ma_50: 91.4, tech_signal: 'Oversold' },
  FATIMA: { rsi_14: 51.3, ma_50: 46.85, tech_signal: 'Neutral' },
  MEBL: { rsi_14: 58.4, ma_50: 260.1, tech_signal: 'Neutral' },
  OGDC: { rsi_14: 47.8, ma_50: 154.6, tech_signal: 'Dip' },
  HUBC: { rsi_14: 62.0, ma_50: 155.25, tech_signal: 'Neutral' },
  SYS: { rsi_14: 72.3, ma_50: 510.0, tech_signal: 'Overbought' },
  LUCK: { rsi_14: 44.7, ma_50: 980.15, tech_signal: 'Dip' },
  MZNPETF: { rsi_14: 55.1, ma_50: 17.92, tech_signal: 'Neutral' },
}

export const mockDividends: Dividend[] = [
  { id: 'd-ffc-1', symbol: 'FFC', date: '2025-08-22', amountPerShare: 4.5, shares: 380, total: 1710 },
  { id: 'd-efert-1', symbol: 'EFERT', date: '2025-11-12', amountPerShare: 3.25, shares: 520, total: 1690 },
  { id: 'd-ogdc-1', symbol: 'OGDC', date: '2025-10-16', amountPerShare: 3.5, shares: 420, total: 1470 },
  { id: 'd-hubc-1', symbol: 'HUBC', date: '2025-07-31', amountPerShare: 5.0, shares: 210, total: 1050 },
  { id: 'd-mebl-1', symbol: 'MEBL', date: '2025-09-04', amountPerShare: 6.0, shares: 125, total: 750 },
  { id: 'd-fatima-1', symbol: 'FATIMA', date: '2025-10-08', amountPerShare: 1.75, shares: 720, total: 1260 },
]
