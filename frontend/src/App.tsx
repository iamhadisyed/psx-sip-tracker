import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AddDividendModal, type DividendDraft } from './components/AddDividendModal'
import { AddTradeModal, type TradeDraft } from './components/AddTradeModal'
import { BuyTodayBanner } from './components/BuyTodayBanner'
import { ConfirmModal } from './components/ConfirmModal'
import { Header } from './components/Header'
import { HoldingsTable } from './components/HoldingsTable'
import { KpiCards } from './components/KpiCards'
import { LoginScreen } from './components/LoginScreen'
import { PageLoader } from './components/PageLoader'
import { SipHeader } from './components/SipHeader'
import { StockDrawer } from './components/StockDrawer'
import { UpdatePricesModal } from './components/UpdatePricesModal'
import {
  addDividend,
  addTrade,
  ApiError,
  clearStoredToken,
  deleteDividend,
  deleteTrade,
  getDashboard,
  getStockDetails,
  getStoredToken,
  heartbeat,
  isMockMode,
  resetPortfolio,
  triggerPriceRefresh,
  updateConfig,
  updateDividend,
  updatePrices,
  updateTrade,
} from './lib/api'
import { mapApiDividend, mapApiTrade, mapDashboard } from './lib/dashboardMap'
import { nextSuggestedBuy, topBuySignals } from './lib/portfolio'
import type { BuySignal, Dividend, HoldingRow, Trade } from './types'

const POLL_MS = 10_000
const POLL_LIMIT_MS = 90_000
const RESET_MESSAGE = 'This clears all Trades, Dividends, Holdings, Schedules, and Prices. Your password and settings are preserved.'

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
  const [selectedDividends, setSelectedDividends] = useState<Dividend[]>([])
  const [status, setStatus] = useState(isMockMode ? 'Updated just now (Mock)' : 'Waiting for rates')
  const [pricesLastSynced, setPricesLastSynced] = useState('')
  const [fetching, setFetching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isDrawerLoading, setIsDrawerLoading] = useState(false)
  const [sipSaving, setSipSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tradeOpen, setTradeOpen] = useState(false)
  const [dividendOpen, setDividendOpen] = useState(false)
  const [pricesOpen, setPricesOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [tradeDraft, setTradeDraft] = useState<TradeDraft | null>(null)
  const [dividendDraft, setDividendDraft] = useState<DividendDraft | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{ kind: 'trade' | 'dividend'; id: string; label: string } | null>(null)
  const sipTimer = useRef<number | null>(null)
  const drawerRequest = useRef(0)

  const signals = useMemo(() => topBuySignals(holdings, 3), [holdings])
  const suggestedBuy = useMemo(() => nextSuggestedBuy(holdings), [holdings])
  const selectedHolding = holdings.find((row) => row.symbol === selectedSymbol) ?? null
  const hasPortfolioData = holdings.length > 0 || kpis.totalInvested > 0 || kpis.dividendsReceived > 0

  const applyDashboard = useCallback(async () => {
    const data = await getDashboard()
    const mapped = mapDashboard(data)
    setHoldings(mapped.holdings)
    setMonthlySip(Number.isFinite(mapped.kpis.monthly_sip_pkr) ? mapped.kpis.monthly_sip_pkr : 0)
    setInstallments(mapped.kpis.installments_per_month || 2)
    setKpis({
      totalInvested: mapped.kpis.total_invested || 0,
      marketValue: mapped.kpis.market_value || 0,
      unrealizedPnl: mapped.kpis.unrealized_pnl || 0,
      dividendsReceived: mapped.kpis.total_dividends || 0,
    })
    setPricesLastSynced(mapped.pricesUpdatedAt)
    return mapped
  }, [])

  const handleAuthFailure = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.unauthorized && !isMockMode) {
      clearStoredToken()
      setNeedsLogin(true)
    }
    setError(err instanceof Error ? err.message : 'Something went wrong.')
  }, [])

  const refreshDetails = useCallback(async (symbol: string | null) => {
    const requestId = drawerRequest.current + 1
    drawerRequest.current = requestId
    if (!symbol) {
      setSelectedTrades([])
      setSelectedDividends([])
      setIsDrawerLoading(false)
      return
    }
    setIsDrawerLoading(true)
    setSelectedTrades([])
    setSelectedDividends([])
    try {
      const details = await getStockDetails(symbol)
      if (drawerRequest.current !== requestId) return
      setSelectedTrades(details.trades.map(mapApiTrade).sort((a, b) => b.date.localeCompare(a.date)))
      setSelectedDividends(details.dividends.map(mapApiDividend).sort((a, b) => b.date.localeCompare(a.date)))
    } catch (err) {
      if (drawerRequest.current !== requestId) return
      handleAuthFailure(err)
    } finally {
      if (drawerRequest.current === requestId) setIsDrawerLoading(false)
    }
  }, [handleAuthFailure])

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
    } finally {
      setIsLoading(false)
    }
  }, [applyDashboard, handleAuthFailure])

  useEffect(() => {
    if (needsLogin || previewLogin) return
    void loadDashboard()
  }, [needsLogin, previewLogin, loadDashboard])

  useEffect(() => {
    void refreshDetails(selectedSymbol)
  }, [selectedSymbol, refreshDetails])

  async function refreshAfterMutation() {
    await applyDashboard()
    await refreshDetails(selectedSymbol)
  }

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

  function handleLogout() {
    clearStoredToken()
    setNeedsLogin(true)
    setPreviewLogin(false)
    setSelectedSymbol(null)
    setSelectedTrades([])
    setSelectedDividends([])
    setTradeOpen(false)
    setDividendOpen(false)
    setPricesOpen(false)
    setResetOpen(false)
    setTradeDraft(null)
    setDividendDraft(null)
    setPendingDelete(null)
    setNotice(null)
    setError(null)
    setFetching(false)
    setSaving(false)
    setIsDrawerLoading(false)
    setSipSaving(false)
  }

  function handleSipChange(value: number) {
    setMonthlySip(value)
    if (sipTimer.current) window.clearTimeout(sipTimer.current)
    sipTimer.current = window.setTimeout(() => {
      setSipSaving(true)
      void updateConfig({ monthly_sip_pkr: value })
        .then(() => applyDashboard())
        .catch(handleAuthFailure)
        .finally(() => setSipSaving(false))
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
          setIsLoading(true)
          void loadDashboard()
        }}
      />
    )
  }

  if (isLoading) {
    return <PageLoader />
  }

  const sheetBusy = fetching || saving || sipSaving || isDrawerLoading

  return (
    <div className="hero-glow min-h-svh">
      {sheetBusy ? (
        <div className="fixed inset-x-0 top-0 z-[60] h-1 overflow-hidden bg-accent-soft" role="progressbar" aria-label="Syncing with Google Sheets">
          <div className="h-full w-1/3 animate-pulse bg-accent" />
        </div>
      ) : null}
      <Header
        status={status}
        fetching={fetching}
        saving={saving}
        mockMode={isMockMode}
        onFetchRates={() => void handleFetchRates()}
        onQuickUpdatePrices={() => setPricesOpen(true)}
        onAddTrade={() => {
          setTradeDraft(null)
          setTradeOpen(true)
        }}
        onAddDividend={() => {
          setDividendDraft(null)
          setDividendOpen(true)
        }}
        onPreviewLogin={() => setPreviewLogin(true)}
        onLogout={handleLogout}
        onResetData={() => setResetOpen(true)}
        hasPortfolioData={hasPortfolioData}
        pricesLastSynced={pricesLastSynced}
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
        <BuyTodayBanner
          signals={signals}
          nextBuy={suggestedBuy}
          emptyHoldings={holdings.length === 0}
          busy={saving || fetching}
          onLogBuy={handleLogBuy}
          onAddTrade={() => {
            setTradeDraft(null)
            setTradeOpen(true)
          }}
        />
        <SipHeader monthlySip={monthlySip} installments={installments} saving={sipSaving} onMonthlySipChange={handleSipChange} />
        <KpiCards
          totalInvested={kpis.totalInvested}
          marketValue={kpis.marketValue}
          unrealizedPnl={kpis.unrealizedPnl}
          dividendsReceived={kpis.dividendsReceived}
        />
        <HoldingsTable
          holdings={holdings}
          selectedSymbol={selectedSymbol}
          loadingSymbol={isDrawerLoading ? selectedSymbol : null}
          onSelect={(symbol) => {
            setSelectedSymbol(symbol)
            setIsDrawerLoading(true)
            setSelectedTrades([])
            setSelectedDividends([])
          }}
        />
      </main>
      <StockDrawer
        holding={selectedHolding}
        trades={selectedTrades}
        dividends={selectedDividends}
        busy={saving}
        loading={isDrawerLoading}
        onClose={() => setSelectedSymbol(null)}
        onEditTrade={(trade) => {
          setTradeDraft({
            id: trade.id,
            symbol: trade.symbol,
            quantity: trade.qty,
            price: trade.price,
            date: trade.date,
            tradeType: trade.tradeType || 'BUY',
            notes: trade.notes || '',
          })
          setTradeOpen(true)
        }}
        onDeleteTrade={(trade) => {
          setPendingDelete({ kind: 'trade', id: trade.id, label: `${trade.qty} ${trade.symbol} on ${trade.date}` })
        }}
        onEditDividend={(dividend) => {
          setDividendDraft({
            id: dividend.id,
            symbol: dividend.symbol,
            amount: dividend.total,
            date: dividend.date,
            notes: dividend.notes || '',
          })
          setDividendOpen(true)
        }}
        onDeleteDividend={(dividend) => {
          setPendingDelete({ kind: 'dividend', id: dividend.id, label: `${dividend.symbol} ${dividend.total}` })
        }}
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
            if (input.id) {
              await updateTrade({
                id: input.id,
                date: input.date,
                symbol: input.symbol,
                name: input.name,
                sector: input.sector,
                side: input.trade_type,
                qty: input.quantity,
                price: input.price_pkr,
                notes: input.notes,
              })
              setNotice(`Updated trade ${input.symbol}.`)
            } else {
              await addTrade(input)
              setNotice(`Saved ${input.trade_type} ${input.quantity} ${input.symbol} @ ${input.price_pkr.toFixed(2)}.`)
            }
            await refreshAfterMutation()
            setTradeOpen(false)
          } catch (err) {
            handleAuthFailure(err)
            throw err
          } finally {
            setSaving(false)
          }
        }}
      />
      <AddDividendModal
        open={dividendOpen}
        holdings={holdings}
        draft={dividendDraft}
        busy={saving}
        onClose={() => setDividendOpen(false)}
        onSubmit={async (input) => {
          setSaving(true)
          try {
            if (input.id) {
              await updateDividend({
                id: input.id,
                date: input.date,
                symbol: input.symbol,
                net_amount_pkr: input.net_amount_pkr,
                notes: input.notes,
              })
              setNotice(`Updated dividend ${input.symbol}.`)
            } else {
              await addDividend(input)
              setNotice(`Saved dividend ${input.symbol} ${input.net_amount_pkr.toFixed(2)}.`)
            }
            await refreshAfterMutation()
            setDividendOpen(false)
          } catch (err) {
            handleAuthFailure(err)
            throw err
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
          } catch (err) {
            handleAuthFailure(err)
            throw err
          } finally {
            setSaving(false)
          }
        }}
      />
      <ConfirmModal
        open={resetOpen}
        title="Reset Data"
        message={RESET_MESSAGE}
        confirmLabel="Clear portfolio"
        danger
        busy={saving}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          void (async () => {
            setSaving(true)
            try {
              await resetPortfolio()
              setSelectedSymbol(null)
              await applyDashboard()
              setResetOpen(false)
              setNotice('Portfolio data cleared. Password and settings were preserved.')
            } catch (err) {
              handleAuthFailure(err)
            } finally {
              setSaving(false)
            }
          })()
        }}
      />
      <ConfirmModal
        open={pendingDelete !== null}
        title={pendingDelete?.kind === 'dividend' ? 'Delete dividend' : 'Delete trade'}
        message={`Delete ${pendingDelete?.label ?? 'this row'}? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        busy={saving}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return
          void (async () => {
            setSaving(true)
            try {
              if (pendingDelete.kind === 'trade') await deleteTrade(pendingDelete.id)
              else await deleteDividend(pendingDelete.id)
              await refreshAfterMutation()
              setPendingDelete(null)
              setNotice(pendingDelete.kind === 'trade' ? 'Trade deleted.' : 'Dividend deleted.')
            } catch (err) {
              handleAuthFailure(err)
            } finally {
              setSaving(false)
            }
          })()
        }}
      />
    </div>
  )
}
