export interface FeeBreakdown {
  commission: number
  sst: number
  totalFee: number
}

/** KTrade Classic: PKR 0.03/share if price ≤ 20, else 0.15% of traded value, plus 15% SST. */
export function ktradeFees(qty: number, price: number): FeeBreakdown {
  const tradedValue = qty * price
  const commission = price <= 20 ? qty * 0.03 : tradedValue * 0.0015
  const sst = commission * 0.15
  const totalFee = commission * 1.15
  return { commission, sst, totalFee }
}

export function buyTotalCost(qty: number, price: number): number {
  return qty * price + ktradeFees(qty, price).totalFee
}
