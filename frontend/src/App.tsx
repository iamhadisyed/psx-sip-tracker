import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AddDividendModal } from './components/AddDividendModal'
import { AddTradeModal, type TradeDraft } from './components/AddTradeModal'
import { BuyTodayBanner } from './components/BuyTodayBanner'
import { Header } from './components/Header'
import { HoldingsTable } from './components/HoldingsTable'
import { KpiCards } from './components/KpiCards'
import { LoginScreen } from './components/LoginScreen'
import { SipHeader } from './components/SipHeader'
import { StockDrawer } from './components/StockDrawer'
import { UpdatePricesModal } from './components/UpdatePricesModal'
import {
  addDividend,
  addTrade,
  ApiError,
  clearStoredToken,
  getDashboard,
  getStockDetails,
  getStoredToken,
  heartbeat,
  isMockMode,
  triggerPriceRefresh,
  updateConfig,
  updatePrices,
} from './lib/api'
import { mapApiTrade, mapDashboard } from './lib/dashboardMap'
import { topBuySignals } from './lib/portfolio'
import type { BuySignal, HoldingRow, Trade } from './types'

const POLL_MS = 10_000
const POLL_LIMIT_MS = 90_000

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

export default function App() {
  const [needsLogin, setNeedsLogin] = useState(!isMockMode && !getStoredToken())
  const [previewLogin, setPreviewLogin] = useState(false)
  const [holdings, setHoldings] = useState<HoldingRow[]>([])
  const [monthlySip, setMonthlySip] = useState(100_000)
  const [installments, setInstallments] = useState(2)
  const [kpis, setKpis] = useState({
    totalInvested: 0,
    marketValue: 0,
    unrealizedPnl: 0,
    dividendsReceived: 0,
  })
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null)
  const [selectedTrades, setSelectedTrades] = useState<Trade[]>([])
  const [status, setStatus] = useState(isMockMode ? 'Updated just now (Mock)' : 'Waiting for rates')
  const [fetching, setFetching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tradeOpen, setTradeOpen] = useState(false)
  const [dividendOpen, setDividendOpen] = useState(false)
  const [pricesOpen, setPricesOpen] = useState(false)
  const [tradeDraft, setTradeDraft] = useState<TradeDraft | null>(null)
  const sipTimer = useRef<number | null>(null)

  const signals = useMemo(() => topBuySignals(holdings, 3), [holdings])
  const selectedHolding = holdings.find((row) => row.symbol === selectedSymbol) ?? null

  const applyDashboard = useCallback(async () => {
    const data = await getDashboard()
    const mapped = mapDashboard(data)
    setHoldings(mapped.holdings)
    setMonthlySip(mapped.kpis.monthly_sip_pkr)
    setInstallments(mapped.kpis.installments_per_month || 2)
    setKpis({
      totalInvested: mapped.kpis.total_invested,
      marketValue: mapped.kpis.market_value,
      unrealizedPnl: mapped.kpis.unrealized_pnl,
      dividendsReceived: mapped.kpis.total_dividends,
    })
    return mapped
  }, [])

  const handleAuthFailure = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.unauthorized && !isMockMode) {
      clearStoredToken()
      setNeedsLogin(true)
    }
    setError(err instanceof Error ? err.message : 'Something went wrong.')
  }, [])

  const loadDashboard = useCallback(async () => {
    try {
      setError(null)
      await applyDashboard()
      if (!isMockMode) {
        void heartbeat()
          .then((beat) => {
            setStatus(beat.stale ? 'Rates look stale' : 'Rates checked just now')
          })
          .catch(() => undefined)
      }
    } catch (err) {
      handleAuthFailure(err)
    }
  }, [applyDashboard, handleAuthFailure])

  useEffect(() => {
    if (needsLogin || previewLogin) return
    void loadDashboard()
  }, [needsLogin, previewLogin, loadDashboard])

  useEffect(() => {
    if (!selectedSymbol) {
      setSelectedTrades([])
      return
    }
    void getStockDetails(selectedSymbol)
      .then((details) => {
        setSelectedTrades(details.trades.map(mapApiTrade).sort((a, b) => b.date.localeCompare(a.date)))
      })
      .catch(handleAuthFailure)
  }, [selectedSymbol, handleAuthFailure])

  async function handleFetchRates() {
    setFetching(true)
    setError(null)
    setStatus('Fetching latest PSX rates...')
    try {
      const before = await heartbeat()
      await triggerPriceRefresh()
      if (isMockMode) {
        await applyDashboard()
        setStatus('Updated just now (Mock)')
        setNotice('Mock rates refreshed. Live PSX quotes stay off until Sheets is connected.')
        return
      }

      const started = Date.now()
      let advanced = false
      while (Date.now() - started < POLL_LIMIT_MS) {
        await sleep(POLL_MS)
        const beat = await heartbeat()
        await applyDashboard()
        if (beat.last_price_update && beat.last_price_update !== before.last_price_update) {
          advanced = true
          break
        }
      }
      setStatus(advanced ? 'Updated just now' : 'Refresh timed out')
      setNotice(
        advanced
          ? 'Latest PSX rates are on the dashboard.'
          : 'No new price timestamp arrived within 90 seconds. Try Quick Update Prices if needed.',
      )
    } catch (err) {
      handleAuthFailure(err)
      setStatus('Rate refresh failed')
    } finally {
      setFetching(false)
    }
  }

  function handleLogBuy(signal: BuySignal) {
    setTradeDraft({
      symbol: signal.symbol,
      quantity: signal.buyShares,
      price: signal.currentPrice,
    })
    setTradeOpen(true)
  }

  function handleSipChange(value: number) {
    setMonthlySip(value)
    if (sipTimer.current) window.clearTimeout(sipTimer.current)
    sipTimer.current = window.setTimeout(() => {
      void updateConfig({ monthly_sip_pkr: value })
        .then(() => applyDashboard())
        .catch(handleAuthFailure)
    }, 400)
  }

  if (previewLogin) {
    return (
      <LoginScreen
        preview
        onSuccess={() => setPreviewLogin(false)}
        onCancelPreview={() => setPreviewLogin(false)}
      />
    )
  }

  if (needsLogin) {
    return (
      <LoginScreen
        onSuccess={() => {
          setNeedsLogin(false)
          void loadDashboard()
        }}
      />
    )
  }

  return (
    <div className="hero-glow min-h-svh">
      <Header
        status={status}
        fetching={fetching}
        mockMode={isMockMode}
        onFetchRates={() => void handleFetchRates()}
        onQuickUpdatePrices={() => setPricesOpen(true)}
        onAddTrade={() => {
          setTradeDraft(null)
          setTradeOpen(true)
        }}
        onAddDividend={() => setDividendOpen(true)}
        onPreviewLogin={() => setPreviewLogin(true)}
        onLogout={() => {
          clearStoredToken()
          setNeedsLogin(true)
        }}
      />
      <main className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-6 lg:px-8">
        {notice ? (
          <p className="rounded-md border border-border bg-info-soft px-4 py-3 text-sm text-info" role="status">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-md border border-border bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <BuyTodayBanner signals={signals} onLogBuy={handleLogBuy} />
        <SipHeader monthlySip={monthlySip} installments={installments} onMonthlySipChange={handleSipChange} />
        <KpiCards
          totalInvested={kpis.totalInvested}
          marketValue={kpis.marketValue}
          unrealizedPnl={kpis.unrealizedPnl}
          dividendsReceived={kpis.dividendsReceived}
        />
        <HoldingsTable
          holdings={holdings}
          selectedSymbol={selectedSymbol}
          onSelect={setSelectedSymbol}
        />
      </main>
      <StockDrawer
        holding={selectedHolding}
        trades={selectedTrades}
        onClose={() => setSelectedSymbol(null)}
      />
      <AddTradeModal
        open={tradeOpen}
        holdings={holdings}
        draft={tradeDraft}
        busy={saving}
        onClose={() => setTradeOpen(false)}
        onSubmit={async (input) => {
          setSaving(true)
          try {
            await addTrade(input)
            await applyDashboard()
            setTradeOpen(false)
            setNotice(`Saved ${input.trade_type} ${input.quantity} ${input.symbol} @ ${input.price_pkr.toFixed(2)}.`)
          } finally {
            setSaving(false)
          }
        }}
      />
      <AddDividendModal
        open={dividendOpen}
        holdings={holdings}
        busy={saving}
        onClose={() => setDividendOpen(false)}
        onSubmit={async (input) => {
          setSaving(true)
          try {
            await addDividend(input)
            await applyDashboard()
            setDividendOpen(false)
            setNotice(`Saved dividend ${input.symbol} ${input.net_amount_pkr.toFixed(2)}.`)
          } finally {
            setSaving(false)
          }
        }}
      />
      <UpdatePricesModal
        open={pricesOpen}
        holdings={holdings}
        liveMode={!isMockMode}
        busy={saving}
        onClose={() => setPricesOpen(false)}
        onSubmit={async (prices, syncToken) => {
          setSaving(true)
          try {
            await updatePrices(prices, syncToken)
            await applyDashboard()
            setPricesOpen(false)
            setStatus(isMockMode ? 'Updated just now (Mock)' : 'Prices updated manually')
            setNotice('Current prices saved.')
          } finally {
            setSaving(false)
          }
        }}
      />
    </div>
  )
}
