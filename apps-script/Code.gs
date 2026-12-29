/**
 * PSX / KTrade SIP Tracker — Google Sheets database + serverless JSON API.
 *
 * Secrets live only in Script Properties:
 *   SYNC_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_WORKFLOW_FILE, GITHUB_PAT
 * Never paste those values into this file.
 */

var SHEET_HEADERS = {
  Config: ['key', 'value'],
  Holdings: ['symbol', 'type', 'category', 'target_pct', 'notes'],
  Trades: ['id', 'date', 'symbol', 'trade_type', 'quantity', 'price_pkr', 'commission_pkr', 'sst_pkr', 'total_cost_pkr', 'broker', 'notes'],
  Dividends: ['id', 'date', 'symbol', 'net_amount_pkr', 'notes'],
  Schedules: ['symbol', 'frequency', 'next_due_date', 'target_amount_pkr', 'is_active'],
  Prices: ['symbol', 'current_price', 'day_change_pct', 'updated_at', 'rsi_14', 'ma_50', 'tech_signal', 'price_date']
};

var CONFIG_DEFAULTS = {
  monthly_sip_pkr: '100000',
  installments_per_month: '2',
  password_hash: '',
  auth_token: '',
  last_sync_trigger: ''
};

var STARTER_HOLDINGS = [
  { symbol: 'FFC', type: 'Stock', category: 'Fertilizer', target_pct: 14, notes: 'Fauji Fertilizer Company', price: 176.4, frequency: 'MONTHLY' },
  { symbol: 'EFERT', type: 'Stock', category: 'Fertilizer', target_pct: 12, notes: 'Engro Fertilizers', price: 88.15, frequency: '15_DAYS' },
  { symbol: 'FATIMA', type: 'Stock', category: 'Fertilizer', target_pct: 8, notes: 'Fatima Fertilizer', price: 47.6, frequency: 'MONTHLY' },
  { symbol: 'MEBL', type: 'Stock', category: 'Banking', target_pct: 12, notes: 'Meezan Bank', price: 271.8, frequency: '7_DAYS' },
  { symbol: 'OGDC', type: 'Stock', category: 'Oil & Gas', target_pct: 10, notes: 'Oil & Gas Development Co.', price: 151.25, frequency: 'MONTHLY' },
  { symbol: 'HUBC', type: 'Stock', category: 'Power', target_pct: 10, notes: 'The Hub Power Company', price: 158.9, frequency: '15_DAYS' },
  { symbol: 'SYS', type: 'Stock', category: 'Technology', target_pct: 8, notes: 'Systems Limited', price: 542.0, frequency: 'MONTHLY' },
  { symbol: 'LUCK', type: 'Stock', category: 'Cement', target_pct: 10, notes: 'Lucky Cement', price: 968.5, frequency: 'MONTHLY' },
  { symbol: 'NATF', type: 'Stock', category: 'Food', target_pct: 8, notes: 'National Foods', price: 204.3, frequency: '7_DAYS' },
  { symbol: 'MZNPETF', type: 'ETF', category: 'ETF', target_pct: 8, notes: 'Meezan Pakistan ETF', price: 18.42, frequency: 'DAILY' }
];

var STARTER_TRADES = [
  ['t-ffc-1', '2025-03-14', 'FFC', 220, 158.4],
  ['t-ffc-2', '2025-06-12', 'FFC', 160, 167.85],
  ['t-ffc-3', '2025-09-08', 'FFC', 140, 174.2],
  ['t-ffc-4', '2025-11-18', 'FFC', 90, 183.1],
  ['t-efert-1', '2025-04-03', 'EFERT', 280, 76.5],
  ['t-efert-2', '2025-07-16', 'EFERT', 240, 83.25],
  ['t-efert-3', '2025-10-21', 'EFERT', 180, 91.4],
  ['t-fatima-1', '2025-02-11', 'FATIMA', 420, 41.8],
  ['t-fatima-2', '2025-08-13', 'FATIMA', 300, 45.9],
  ['t-fatima-3', '2025-12-02', 'FATIMA', 160, 49.35],
  ['t-mebl-1', '2025-01-22', 'MEBL', 70, 238.5],
  ['t-mebl-2', '2025-05-19', 'MEBL', 55, 256.0],
  ['t-mebl-3', '2025-09-23', 'MEBL', 40, 274.4],
  ['t-mebl-4', '2025-12-09', 'MEBL', 25, 289.75],
  ['t-ogdc-1', '2025-03-07', 'OGDC', 240, 126.8],
  ['t-ogdc-2', '2025-08-04', 'OGDC', 180, 134.6],
  ['t-ogdc-3', '2025-11-14', 'OGDC', 120, 143.9],
  ['t-hubc-1', '2025-04-21', 'HUBC', 210, 146.2],
  ['t-hubc-2', '2025-09-11', 'HUBC', 150, 157.8],
  ['t-hubc-3', '2025-12-04', 'HUBC', 80, 164.5],
  ['t-sys-1', '2025-02-27', 'SYS', 28, 468.0],
  ['t-sys-2', '2025-07-08', 'SYS', 22, 512.5],
  ['t-sys-3', '2025-11-05', 'SYS', 16, 538.0],
  ['t-luck-1', '2025-03-26', 'LUCK', 22, 872.0],
  ['t-luck-2', '2025-08-19', 'LUCK', 18, 928.5],
  ['t-luck-3', '2025-12-11', 'LUCK', 12, 981.0],
  ['t-natf-1', '2025-05-06', 'NATF', 140, 182.4],
  ['t-natf-2', '2025-09-29', 'NATF', 110, 196.75],
  ['t-natf-3', '2025-12-08', 'NATF', 70, 209.1],
  ['t-mzn-1', '2025-06-02', 'MZNPETF', 1800, 14.15],
  ['t-mzn-2', '2025-09-02', 'MZNPETF', 1400, 16.05],
  ['t-mzn-3', '2025-11-03', 'MZNPETF', 900, 17.35],
  ['t-mzn-4', '2025-12-16', 'MZNPETF', 700, 18.1]
];

var STARTER_DIVIDENDS = [
  ['d-ffc-1', '2025-08-22', 'FFC', 1710, 'PKR 4.50 x 380 shares'],
  ['d-efert-1', '2025-11-12', 'EFERT', 1690, 'PKR 3.25 x 520 shares'],
  ['d-ogdc-1', '2025-10-16', 'OGDC', 1470, 'PKR 3.50 x 420 shares'],
  ['d-hubc-1', '2025-07-31', 'HUBC', 1050, 'PKR 5.00 x 210 shares'],
  ['d-mebl-1', '2025-09-04', 'MEBL', 750, 'PKR 6.00 x 125 shares'],
  ['d-fatima-1', '2025-10-08', 'FATIMA', 1260, 'PKR 1.75 x 720 shares']
];

var PRICE_STALE_MS = 15 * 60 * 1000;
var SYNC_COOLDOWN_MS = 3 * 60 * 1000;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('SIP Tracker')
    .addItem('Setup sheets', 'setupSheets')
    .addToUi();
}

function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, 'Config', SHEET_HEADERS.Config);
  ensureSheet_(ss, 'Holdings', SHEET_HEADERS.Holdings);
  ensureSheet_(ss, 'Trades', SHEET_HEADERS.Trades);
  ensureSheet_(ss, 'Dividends', SHEET_HEADERS.Dividends);
  ensureSheet_(ss, 'Schedules', SHEET_HEADERS.Schedules);
  ensureSheet_(ss, 'Prices', SHEET_HEADERS.Prices);
  ensurePriceColumns_();

  seedConfig_();
  seedHoldings_();
  seedTrades_();
  seedDividends_();
  seedSchedules_();
  seedPrices_();

  return { ok: true, message: 'Sheets are ready.' };
}

function doGet(e) {
  return handleRequest_(e, 'GET');
}

function doPost(e) {
  return handleRequest_(e, 'POST');
}

function handleRequest_(e, method) {
  try {
    var payload = parsePayload_(e);
    var action = String(payload.action || '').trim();
    if (!action) {
      return json_({ ok: false, error: 'Missing action.' }, 400);
    }

    if (action === 'setup_password') return json_(setupPassword_(payload));
    if (action === 'login') return json_(login_(payload));
    if (action === 'get_symbols') return json_(getSymbols_(payload));
    if (action === 'update_prices') return json_(updatePrices_(payload));

    requireToken_(payload);

    if (action === 'dashboard') return json_(dashboard_());
    if (action === 'stock_details') return json_(stockDetails_(payload));
    if (action === 'add_trade') return json_(addTrade_(payload));
    if (action === 'update_trade') return json_(updateTrade_(payload));
    if (action === 'delete_trade') return json_(deleteTrade_(payload));
    if (action === 'add_dividend') return json_(addDividend_(payload));
    if (action === 'update_dividend') return json_(updateDividend_(payload));
    if (action === 'delete_dividend') return json_(deleteDividend_(payload));
    if (action === 'reset_portfolio') return json_(resetPortfolio_());
    if (action === 'upsert_holding') return json_(upsertHolding_(payload));
    if (action === 'update_config') return json_(updateConfig_(payload));
    if (action === 'heartbeat') return json_(heartbeat_());
    if (action === 'trigger_price_refresh') return json_(triggerPriceRefresh_());

    return json_({ ok: false, error: 'Unknown action: ' + action, method: method }, 400);
  } catch (err) {
    var status = err && err.status ? err.status : 500;
    return json_({ ok: false, error: String(err && err.message ? err.message : err) }, status);
  }
}

function setupPassword_(payload) {
  var password = String(payload.password || '');
  if (password.length < 6) {
    throw httpError_(400, 'Password must be at least 6 characters.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var current = getConfigValue_('password_hash');
    if (current) {
      throw httpError_(403, 'Password is already set.');
    }
    setConfigValue_('password_hash', sha256Hex_(password));
    return { ok: true, message: 'Password saved.' };
  } finally {
    lock.releaseLock();
  }
}

function login_(payload) {
  var password = String(payload.password || '');
  var stored = getConfigValue_('password_hash');
  if (!stored) {
    throw httpError_(400, 'Password is not set. Call setup_password first.');
  }
  if (sha256Hex_(password) !== stored) {
    throw httpError_(401, 'Invalid password.');
  }

  var token = Utilities.getUuid();
  setConfigValue_('auth_token', token);
  return { ok: true, token: token };
}

function dashboard_() {
  var holdings = readTable_('Holdings');
  var trades = readTable_('Trades');
  var dividends = readTable_('Dividends');
  var prices = indexBySymbol_(readTable_('Prices'));
  var monthlySip = toNumber_(getConfigValue_('monthly_sip_pkr'), 100000);
  var installments = toNumber_(getConfigValue_('installments_per_month'), 2);

  var rows = holdings.map(function (holding) {
    return buildHoldingMetrics_(holding, trades, prices[holding.symbol]);
  });

  var marketValue = sum_(rows, 'market_value');
  rows = rows.map(function (row) {
    var currentPct = marketValue > 0 ? (row.market_value / marketValue) * 100 : 0;
    var gapPkr = ((row.target_pct - currentPct) / 100) * marketValue;
    var suggested = gapPkr > 0 && row.current_price > 0 ? Math.floor(gapPkr / row.current_price) : 0;
    var fees = ktradeFees_(suggested, row.current_price);
    var signalInfo = signalFor_(gapPkr, row.current_price, currentPct, row.target_pct, row.shares_held);
    row.current_pct = round_(currentPct, 2);
    row.gap_pkr = round_(gapPkr, 2);
    row.suggested_buy_shares = suggested;
    row.est_buy_cost = suggested > 0 ? round_(suggested * row.current_price + fees.totalFee, 2) : 0;
    row.signal = signalInfo.signal;
    row.signal_reason = signalInfo.reason;
    return row;
  });

  var totalInvested = sum_(rows, 'invested');
  var totalDividends = dividends.reduce(function (sum, row) {
    return sum + toNumber_(row.net_amount_pkr, 0);
  }, 0);
  var pricesLastSynced = '';
  readTable_('Prices').forEach(function (row) {
    var stamp = String(row.updated_at || '');
    if (stamp && stamp > pricesLastSynced) pricesLastSynced = stamp;
  });

  return {
    ok: true,
    kpis: {
      total_invested: round_(totalInvested, 2),
      market_value: round_(marketValue, 2),
      unrealized_pnl: round_(marketValue - totalInvested, 2),
      total_dividends: round_(totalDividends, 2),
      monthly_sip_pkr: monthlySip,
      installments_per_month: installments,
      installment_pkr: installments > 0 ? round_(monthlySip / installments, 2) : monthlySip
    },
    holdings: rows,
    prices_last_synced: pricesLastSynced,
    prices_updated_at: pricesLastSynced
  };
}

function stockDetails_(payload) {
  var symbol = normalizeSymbol_(payload.symbol);
  if (!symbol) throw httpError_(400, 'Missing symbol.');

  var trades = readTable_('Trades')
    .filter(function (row) { return normalizeSymbol_(row.symbol) === symbol; })
    .sort(compareDateThenId_);
  var dividends = readTable_('Dividends')
    .filter(function (row) { return normalizeSymbol_(row.symbol) === symbol; })
    .sort(compareDateThenId_);
  var schedules = readTable_('Schedules')
    .filter(function (row) { return normalizeSymbol_(row.symbol) === symbol; });

  return {
    ok: true,
    symbol: symbol,
    trades: trades,
    dividends: dividends,
    schedules: schedules
  };
}

function addTrade_(payload) {
  var symbol = normalizeSymbol_(payload.symbol);
  var tradeType = String(payload.trade_type || 'BUY').toUpperCase();
  var quantity = toNumber_(payload.quantity, 0);
  var price = toNumber_(payload.price_pkr, 0);
  var date = String(payload.date || todayIso_());
  var notes = String(payload.notes || '');

  if (!symbol) throw httpError_(400, 'Missing symbol.');
  if (tradeType !== 'BUY' && tradeType !== 'SELL') throw httpError_(400, 'trade_type must be BUY or SELL.');
  if (quantity <= 0) throw httpError_(400, 'quantity must be greater than 0.');
  if (price <= 0) throw httpError_(400, 'price_pkr must be greater than 0.');

  var fees = ktradeFees_(quantity, price);
  var gross = quantity * price;
  var totalCost = tradeType === 'BUY' ? gross + fees.totalFee : gross - fees.totalFee;
  var id = String(payload.id || ('t-' + symbol.toLowerCase() + '-' + Utilities.getUuid().slice(0, 8)));

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    ensureHoldingAndPrice_(symbol, payload.name, payload.sector, price);
    appendRow_('Trades', [
      id,
      date,
      symbol,
      tradeType,
      quantity,
      price,
      fees.commission,
      fees.sst,
      round_(totalCost, 2),
      'KTrade',
      notes
    ]);

    var nextDue = '';
    if (tradeType === 'BUY') {
      nextDue = advanceSchedule_(symbol, date);
    }

    return {
      ok: true,
      trade: {
        id: id,
        date: date,
        symbol: symbol,
        trade_type: tradeType,
        quantity: quantity,
        price_pkr: price,
        commission_pkr: fees.commission,
        sst_pkr: fees.sst,
        total_cost_pkr: round_(totalCost, 2),
        broker: 'KTrade',
        notes: notes
      },
      next_due_date: nextDue
    };
  } finally {
    lock.releaseLock();
  }
}

function tradeFields_(payload) {
  var symbol = normalizeSymbol_(payload.symbol);
  var tradeType = String(payload.side || payload.trade_type || 'BUY').toUpperCase();
  var quantity = toNumber_(payload.qty != null ? payload.qty : payload.quantity, 0);
  var price = toNumber_(payload.price != null ? payload.price : payload.price_pkr, 0);
  var date = String(payload.date || todayIso_());
  var notes = String(payload.notes || '');

  if (!symbol) throw httpError_(400, 'Missing symbol.');
  if (tradeType !== 'BUY' && tradeType !== 'SELL') throw httpError_(400, 'side must be BUY or SELL.');
  if (quantity <= 0) throw httpError_(400, 'qty must be greater than 0.');
  if (price <= 0) throw httpError_(400, 'price must be greater than 0.');

  var fees = ktradeFees_(quantity, price);
  var gross = quantity * price;
  var totalCost = tradeType === 'BUY' ? gross + fees.totalFee : gross - fees.totalFee;
  return {
    symbol: symbol,
    tradeType: tradeType,
    quantity: quantity,
    price: price,
    date: date,
    notes: notes,
    commission: fees.commission,
    sst: fees.sst,
    totalCost: round_(totalCost, 2)
  };
}

function updateTrade_(payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw httpError_(400, 'Missing trade id.');
  var fields = tradeFields_(payload);

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheetRow = findSheetRowById_('Trades', id);
    if (sheetRow === -1) throw httpError_(404, 'Trade not found: ' + id);
    ensureHoldingAndPrice_(fields.symbol, payload.name, payload.sector, fields.price);
    getSheet_('Trades').getRange(sheetRow, 1, 1, 11).setValues([[
      id,
      fields.date,
      fields.symbol,
      fields.tradeType,
      fields.quantity,
      fields.price,
      fields.commission,
      fields.sst,
      fields.totalCost,
      'KTrade',
      fields.notes
    ]]);
    return {
      ok: true,
      trade: {
        id: id,
        date: fields.date,
        symbol: fields.symbol,
        trade_type: fields.tradeType,
        quantity: fields.quantity,
        price_pkr: fields.price,
        commission_pkr: fields.commission,
        sst_pkr: fields.sst,
        total_cost_pkr: fields.totalCost,
        broker: 'KTrade',
        notes: fields.notes
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteTrade_(payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw httpError_(400, 'Missing trade id.');

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheetRow = findSheetRowById_('Trades', id);
    if (sheetRow === -1) throw httpError_(404, 'Trade not found: ' + id);
    getSheet_('Trades').deleteRow(sheetRow);
    return { ok: true, deleted: id };
  } finally {
    lock.releaseLock();
  }
}

function addDividend_(payload) {
  var symbol = normalizeSymbol_(payload.symbol);
  var amount = toNumber_(payload.net_amount_pkr, 0);
  var date = String(payload.date || todayIso_());
  var notes = String(payload.notes || '');
  if (!symbol) throw httpError_(400, 'Missing symbol.');
  if (amount <= 0) throw httpError_(400, 'net_amount_pkr must be greater than 0.');

  var id = String(payload.id || ('d-' + symbol.toLowerCase() + '-' + Utilities.getUuid().slice(0, 8)));
  ensureHoldingAndPrice_(symbol, payload.name, payload.sector, 0);
  appendRow_('Dividends', [id, date, symbol, amount, notes]);
  return {
    ok: true,
    dividend: { id: id, date: date, symbol: symbol, net_amount_pkr: amount, notes: notes }
  };
}

function updateDividend_(payload) {
  var id = String(payload.id || '').trim();
  var symbol = normalizeSymbol_(payload.symbol);
  var amount = toNumber_(payload.net_amount_pkr, 0);
  var date = String(payload.date || todayIso_());
  var notes = String(payload.notes || '');
  if (!id) throw httpError_(400, 'Missing dividend id.');
  if (!symbol) throw httpError_(400, 'Missing symbol.');
  if (amount <= 0) throw httpError_(400, 'net_amount_pkr must be greater than 0.');

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheetRow = findSheetRowById_('Dividends', id);
    if (sheetRow === -1) throw httpError_(404, 'Dividend not found: ' + id);
    getSheet_('Dividends').getRange(sheetRow, 1, 1, 5).setValues([[id, date, symbol, amount, notes]]);
    return {
      ok: true,
      dividend: { id: id, date: date, symbol: symbol, net_amount_pkr: amount, notes: notes }
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteDividend_(payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw httpError_(400, 'Missing dividend id.');

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheetRow = findSheetRowById_('Dividends', id);
    if (sheetRow === -1) throw httpError_(404, 'Dividend not found: ' + id);
    getSheet_('Dividends').deleteRow(sheetRow);
    return { ok: true, deleted: id };
  } finally {
    lock.releaseLock();
  }
}

function resetPortfolio_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ['Holdings', 'Trades', 'Dividends', 'Schedules', 'Prices'].forEach(function (name) {
      clearDataRows_(name);
    });
    return { ok: true, message: 'Portfolio data cleared. Config was left unchanged.' };
  } finally {
    lock.releaseLock();
  }
}

function upsertHolding_(payload) {
  var symbol = normalizeSymbol_(payload.symbol);
  if (!symbol) throw httpError_(400, 'Missing symbol.');
  var name = String(payload.name || '').trim();
  var sector = String(payload.sector || '').trim();
  var targetPct = payload.target_pct !== undefined && payload.target_pct !== ''
    ? toNumber_(payload.target_pct, 0)
    : null;

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    ensureHoldingAndPrice_(symbol, name, sector, 0);
    var holdings = readTable_('Holdings');
    var index = findRowIndex_(holdings, 'symbol', symbol);
    if (index !== -1) {
      var sheet = getSheet_('Holdings');
      if (sector) sheet.getRange(index + 2, 3).setValue(sector);
      if (targetPct !== null) sheet.getRange(index + 2, 4).setValue(targetPct);
      if (name) sheet.getRange(index + 2, 5).setValue(name);
      var sectorUpper = sector.toUpperCase();
      if (sectorUpper.indexOf('ETF') !== -1 || sectorUpper.indexOf('REIT') !== -1 || sectorUpper.indexOf('EXCHANGE TRADED') !== -1) {
        sheet.getRange(index + 2, 2).setValue('ETF');
      }
    }
    return {
      ok: true,
      holding: {
        symbol: symbol,
        name: name,
        sector: sector,
        target_pct: targetPct
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function updateConfig_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (payload.monthly_sip_pkr !== undefined && payload.monthly_sip_pkr !== '') {
      var sip = toNumber_(payload.monthly_sip_pkr, -1);
      if (sip < 0) throw httpError_(400, 'monthly_sip_pkr must be 0 or greater.');
      setConfigValue_('monthly_sip_pkr', String(sip));
    }
    if (payload.installments_per_month !== undefined && payload.installments_per_month !== '') {
      var installments = toNumber_(payload.installments_per_month, 0);
      if (installments < 1) throw httpError_(400, 'installments_per_month must be at least 1.');
      setConfigValue_('installments_per_month', String(installments));
    }

    var targets = payload.targets || payload.target_pct;
    if (targets) {
      if (Object.prototype.toString.call(targets) === '[object Array]') {
        targets.forEach(function (item) {
          updateTargetPct_(item.symbol, item.target_pct);
        });
      } else if (payload.symbol) {
        updateTargetPct_(payload.symbol, targets);
      }
    } else if (payload.symbol && payload.target_pct !== undefined) {
      updateTargetPct_(payload.symbol, payload.target_pct);
    }

    return {
      ok: true,
      config: {
        monthly_sip_pkr: toNumber_(getConfigValue_('monthly_sip_pkr'), 100000),
        installments_per_month: toNumber_(getConfigValue_('installments_per_month'), 2)
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function getSymbols_(payload) {
  requireSyncToken_(payload);
  var holdings = readTable_('Holdings');
  var schedules = indexBySymbol_(readTable_('Schedules'));
  var symbols = holdings
    .filter(function (row) {
      var schedule = schedules[normalizeSymbol_(row.symbol)];
      return !schedule || isTruthy_(schedule.is_active);
    })
    .map(function (row) { return normalizeSymbol_(row.symbol); });
  return { ok: true, symbols: symbols };
}

function updatePrices_(payload) {
  requireSyncToken_(payload);
  var prices = payload.prices;
  if (Object.prototype.toString.call(prices) !== '[object Array]' || prices.length === 0) {
    throw httpError_(400, 'prices must be a non-empty array.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensurePriceColumns_();
    var sheet = getSheet_('Prices');
    var table = readTable_('Prices');
    var now = nowIso_();
    var updated = 0;

    prices.forEach(function (item) {
      var symbol = normalizeSymbol_(item.symbol);
      if (!symbol) return;
      var price = toNumber_(item.current_price != null ? item.current_price : item.price, NaN);
      if (!isFinite(price)) return;
      var change = toNumber_(item.day_change_pct, 0);
      var updatedAt = String(item.updated_at || now);
      if (!updatedAt) updatedAt = now;
      var rowIndex = findRowIndex_(table, 'symbol', symbol);
      var existing = rowIndex === -1 ? {} : table[rowIndex];
      var rsi = item.rsi_14 !== undefined && item.rsi_14 !== null && item.rsi_14 !== ''
        ? toNumber_(item.rsi_14, '')
        : (existing.rsi_14 || '');
      var ma = item.ma_50 !== undefined && item.ma_50 !== null && item.ma_50 !== ''
        ? toNumber_(item.ma_50, '')
        : (existing.ma_50 || '');
      var tech = item.tech_signal ? String(item.tech_signal) : (existing.tech_signal || '');
      var priceDate = formatPriceDate_(item.price_date || existing.price_date || '');
      var record = {
        symbol: symbol,
        current_price: price,
        day_change_pct: change,
        updated_at: updatedAt,
        rsi_14: rsi,
        ma_50: ma,
        tech_signal: tech,
        price_date: priceDate
      };
      writePriceRecord_(sheet, rowIndex === -1 ? -1 : rowIndex + 2, record);
      if (rowIndex === -1) {
        table.push(record);
      } else {
        table[rowIndex] = record;
      }
      updated += 1;
    });

    return { ok: true, updated: updated, updated_at: now };
  } finally {
    lock.releaseLock();
  }
}

function heartbeat_() {
  var prices = readTable_('Prices');
  var latest = '';
  prices.forEach(function (row) {
    var stamp = String(row.updated_at || '');
    if (stamp && stamp > latest) latest = stamp;
  });

  var latestMs = parseTime_(latest);
  var ageMs = latestMs ? Date.now() - latestMs : null;
  var stale = ageMs === null || ageMs > PRICE_STALE_MS;
  var lastTrigger = getConfigValue_('last_sync_trigger');
  var lastTriggerMs = parseTime_(lastTrigger);
  var cooldownRemainingMs = 0;
  if (lastTriggerMs) {
    cooldownRemainingMs = Math.max(0, SYNC_COOLDOWN_MS - (Date.now() - lastTriggerMs));
  }

  return {
    ok: true,
    last_price_update: latest,
    stale: stale,
    stale_after_minutes: 15,
    last_sync_trigger: lastTrigger,
    cooldown_remaining_seconds: Math.ceil(cooldownRemainingMs / 1000)
  };
}

function triggerPriceRefresh_() {
  var lastTrigger = getConfigValue_('last_sync_trigger');
  var lastTriggerMs = parseTime_(lastTrigger);
  if (lastTriggerMs && Date.now() - lastTriggerMs < SYNC_COOLDOWN_MS) {
    var waitSec = Math.ceil((SYNC_COOLDOWN_MS - (Date.now() - lastTriggerMs)) / 1000);
    throw httpError_(429, 'Price refresh is cooling down. Try again in ' + waitSec + ' seconds.');
  }

  var props = PropertiesService.getScriptProperties();
  var owner = props.getProperty('GITHUB_OWNER');
  var repo = props.getProperty('GITHUB_REPO');
  var workflow = props.getProperty('GITHUB_WORKFLOW_FILE');
  var pat = props.getProperty('GITHUB_PAT');
  if (!owner || !repo || !workflow || !pat) {
    throw httpError_(500, 'GitHub Script Properties are incomplete.');
  }

  var url = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) +
    '/actions/workflows/' + encodeURIComponent(workflow) + '/dispatches';
  var response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    headers: {
      Authorization: 'Bearer ' + pat,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    payload: JSON.stringify({ ref: props.getProperty('GITHUB_REF') || 'main' })
  });

  var code = response.getResponseCode();
  if (code !== 204 && code !== 200) {
    throw httpError_(502, 'GitHub workflow_dispatch failed with HTTP ' + code + '.');
  }

  var stamp = nowIso_();
  setConfigValue_('last_sync_trigger', stamp);
  return { ok: true, triggered_at: stamp, github_status: code };
}

function buildHoldingMetrics_(holding, trades, priceRow) {
  var symbol = normalizeSymbol_(holding.symbol);
  var symbolTrades = trades
    .filter(function (row) { return normalizeSymbol_(row.symbol) === symbol; })
    .sort(compareDateThenId_);

  var shares = 0;
  var invested = 0;
  var buyNotional = 0;
  var buyQty = 0;
  var lastBuyPrice = 0;
  var lastBuyDate = '';

  symbolTrades.forEach(function (trade) {
    var qty = toNumber_(trade.quantity, 0);
    var price = toNumber_(trade.price_pkr, 0);
    var total = toNumber_(trade.total_cost_pkr, 0);
    var type = String(trade.trade_type || 'BUY').toUpperCase();
    if (type === 'SELL') {
      if (shares > 0) {
        var avgCost = invested / shares;
        var avgBuy = buyQty > 0 ? buyNotional / buyQty : 0;
        invested -= avgCost * qty;
        buyNotional -= avgBuy * qty;
        buyQty -= qty;
        shares -= qty;
      }
    } else {
      shares += qty;
      invested += total;
      buyNotional += qty * price;
      buyQty += qty;
      lastBuyPrice = price;
      lastBuyDate = formatDateValue_(trade.date);
    }
  });

  if (shares < 0) shares = 0;
  var currentPrice = priceRow ? toNumber_(priceRow.current_price, 0) : 0;
  var marketValue = shares * currentPrice;

  return {
    symbol: symbol,
    type: holding.type,
    category: holding.category,
    notes: holding.notes,
    shares_held: round_(shares, 4),
    avg_price: buyQty > 0 ? round_(buyNotional / buyQty, 4) : 0,
    last_buy_price: lastBuyPrice,
    last_buy_date: lastBuyDate,
    current_price: currentPrice,
    price_updated_at: priceRow && priceRow.updated_at ? String(priceRow.updated_at) : '',
    price_date: priceRow ? formatPriceDate_(priceRow.price_date) : '',
    rsi_14: optionalNumber_(priceRow ? priceRow.rsi_14 : ''),
    ma_50: optionalNumber_(priceRow ? priceRow.ma_50 : ''),
    tech_signal: priceRow && priceRow.tech_signal ? String(priceRow.tech_signal) : '',
    market_value: round_(marketValue, 2),
    invested: round_(invested, 2),
    target_pct: toNumber_(holding.target_pct, 0),
    current_pct: 0,
    gap_pkr: 0,
    suggested_buy_shares: 0,
    est_buy_cost: 0,
    signal: 'HOLD',
    signal_reason: ''
  };
}

function signalFor_(gapPkr, currentPrice, currentPct, targetPct, sharesHeld) {
  var drift = currentPct - targetPct;
  if (sharesHeld <= 0 && targetPct > 0) {
    return { signal: 'BUY', reason: 'No shares held against a ' + targetPct + '% target.' };
  }
  if (gapPkr >= currentPrice && drift <= -1) {
    return { signal: 'BUY', reason: round_(currentPct, 1) + '% vs ' + targetPct + '% target.' };
  }
  if (drift >= 2) {
    return { signal: 'TRIM', reason: round_(currentPct, 1) + '% is above the ' + targetPct + '% target.' };
  }
  return { signal: 'HOLD', reason: 'Within rebalance band of the ' + targetPct + '% target.' };
}

function ktradeFees_(qty, price) {
  var tradedValue = qty * price;
  var commission = round_(price <= 20 ? qty * 0.03 : tradedValue * 0.0015, 2);
  var sst = round_(commission * 0.15, 2);
  return { commission: commission, sst: sst, totalFee: round_(commission + sst, 2) };
}

function advanceSchedule_(symbol, tradeDate) {
  var sheet = getSheet_('Schedules');
  var rows = readTable_('Schedules');
  for (var i = 0; i < rows.length; i++) {
    if (normalizeSymbol_(rows[i].symbol) !== symbol) continue;
    if (!isTruthy_(rows[i].is_active)) return formatDateValue_(rows[i].next_due_date);
    var nextDue = addFrequency_(tradeDate || todayIso_(), String(rows[i].frequency || 'MONTHLY'));
    sheet.getRange(i + 2, 3).setValue(nextDue);
    return nextDue;
  }
  return '';
}

function addFrequency_(isoDate, frequency) {
  var parts = String(isoDate).slice(0, 10).split('-');
  var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (frequency === 'DAILY') date.setDate(date.getDate() + 1);
  else if (frequency === '7_DAYS') date.setDate(date.getDate() + 7);
  else if (frequency === '15_DAYS') date.setDate(date.getDate() + 15);
  else date.setMonth(date.getMonth() + 1);
  return Utilities.formatDate(date, Session.getScriptTimeZone() || 'Asia/Karachi', 'yyyy-MM-dd');
}

function updateTargetPct_(symbol, targetPct) {
  var normalized = normalizeSymbol_(symbol);
  var pct = toNumber_(targetPct, NaN);
  if (!normalized) throw httpError_(400, 'Missing symbol for target_pct.');
  if (!isFinite(pct) || pct < 0) throw httpError_(400, 'target_pct must be 0 or greater.');

  var sheet = getSheet_('Holdings');
  var rows = readTable_('Holdings');
  var index = findRowIndex_(rows, 'symbol', normalized);
  if (index === -1) throw httpError_(404, 'Unknown symbol: ' + normalized);
  sheet.getRange(index + 2, 4).setValue(pct);
}

function requireToken_(payload) {
  var token = String(payload.token || '');
  var stored = getConfigValue_('auth_token');
  if (!stored || !token || token !== stored) {
    throw httpError_(401, 'Valid token required.');
  }
}

function requireSyncToken_(payload) {
  var provided = String(payload.sync_token || payload.token || '');
  var expected = PropertiesService.getScriptProperties().getProperty('SYNC_TOKEN');
  if (!expected) throw httpError_(500, 'SYNC_TOKEN is not configured in Script Properties.');
  if (!provided || provided !== expected) throw httpError_(401, 'Valid SYNC_TOKEN required.');
}

function parsePayload_(e) {
  var payload = {};
  if (e && e.parameter) {
    Object.keys(e.parameter).forEach(function (key) {
      payload[key] = e.parameter[key];
    });
  }
  if (e && e.postData && e.postData.contents) {
    var raw = String(e.postData.contents || '').trim();
    if (raw) {
      try {
        var body = JSON.parse(raw);
        Object.keys(body).forEach(function (key) {
          payload[key] = body[key];
        });
      } catch (err) {
        throw httpError_(400, 'POST body must be JSON.');
      }
    }
  }
  return payload;
}

function json_(body) {
  return ContentService
    .createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

function httpError_(status, message) {
  var err = new Error(message);
  err.status = status;
  return err;
}

function sha256Hex_(value) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return digest.map(function (byte) {
    var hex = (byte < 0 ? byte + 256 : byte).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

function ensurePriceColumns_() {
  var sheet = getSheet_('Prices');
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (header) {
    return String(header || '').trim();
  });
  SHEET_HEADERS.Prices.forEach(function (header) {
    if (headers.indexOf(header) === -1) {
      headers.push(header);
      sheet.getRange(1, headers.length).setValue(header);
    }
  });
}

function sheetForPrices_() {
  ensurePriceColumns_();
  return getSheet_('Prices');
}

function priceHeaders_(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  return sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (header) {
    return String(header || '').trim();
  });
}

function writePriceRecord_(sheet, rowNumber, record) {
  var headers = priceHeaders_(sheet);
  var values = headers.map(function (header) {
    return record[header] !== undefined && record[header] !== null ? record[header] : '';
  });
  if (rowNumber === -1) {
    sheet.appendRow(values);
  } else {
    sheet.getRange(rowNumber, 1, 1, values.length).setValues([values]);
  }
}

function formatPriceDate_(value) {
  if (value === '' || value === null || value === undefined) return '';
  return formatDateValue_(value);
}

function optionalNumber_(value) {
  if (value === '' || value === null || value === undefined) return '';
  var number = Number(value);
  return isFinite(number) ? number : '';
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  var firstRow = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  var empty = firstRow.every(function (cell) { return cell === '' || cell === null; });
  if (empty) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function seedConfig_() {
  var existing = {};
  readTable_('Config').forEach(function (row) {
    existing[String(row.key)] = true;
  });
  Object.keys(CONFIG_DEFAULTS).forEach(function (key) {
    if (!existing[key]) appendRow_('Config', [key, CONFIG_DEFAULTS[key]]);
  });
}

function seedHoldings_() {
  if (readTable_('Holdings').length > 0) return;
  STARTER_HOLDINGS.forEach(function (row) {
    appendRow_('Holdings', [row.symbol, row.type, row.category, row.target_pct, row.notes]);
  });
}

function seedTrades_() {
  if (readTable_('Trades').length > 0) return;
  STARTER_TRADES.forEach(function (item) {
    var qty = item[3];
    var price = item[4];
    var fees = ktradeFees_(qty, price);
    appendRow_('Trades', [
      item[0],
      item[1],
      item[2],
      'BUY',
      qty,
      price,
      fees.commission,
      fees.sst,
      round_(qty * price + fees.totalFee, 2),
      'KTrade',
      'Starter mock buy'
    ]);
  });
}

function seedDividends_() {
  if (readTable_('Dividends').length > 0) return;
  STARTER_DIVIDENDS.forEach(function (row) {
    appendRow_('Dividends', row);
  });
}

function seedSchedules_() {
  if (readTable_('Schedules').length > 0) return;
  var installment = 50000;
  STARTER_HOLDINGS.forEach(function (row) {
    appendRow_('Schedules', [
      row.symbol,
      row.frequency,
      todayIso_(),
      round_(installment * (row.target_pct / 100), 2),
      true
    ]);
  });
}

function seedPrices_() {
  if (readTable_('Prices').length > 0) return;
  var now = nowIso_();
  STARTER_HOLDINGS.forEach(function (row) {
    appendRow_('Prices', [row.symbol, row.price, 0, now, '', '', '']);
  });
}

function readTable_(name) {
  var sheet = getSheet_(name);
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function (header) { return String(header).trim(); });
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var raw = values[i];
    var empty = raw.every(function (cell) { return cell === '' || cell === null; });
    if (empty) continue;
    var row = {};
    headers.forEach(function (header, index) {
      row[header] = raw[index];
    });
    rows.push(row);
  }
  return rows;
}

function appendRow_(name, values) {
  getSheet_(name).appendRow(values);
}

function findSheetRowById_(sheetName, id) {
  var sheet = getSheet_(sheetName);
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(id)) return i + 1;
  }
  return -1;
}

function clearDataRows_(sheetName) {
  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.deleteRows(2, lastRow - 1);
  }
}

function getSheet_(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw httpError_(500, 'Missing sheet: ' + name + '. Run setupSheets() first.');
  return sheet;
}

function getConfigValue_(key) {
  var rows = readTable_('Config');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].key) === key) return String(rows[i].value == null ? '' : rows[i].value);
  }
  return '';
}

function setConfigValue_(key, value) {
  var sheet = getSheet_('Config');
  var rows = readTable_('Config');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].key) === key) {
      sheet.getRange(i + 2, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value]);
}

function indexBySymbol_(rows) {
  var map = {};
  rows.forEach(function (row) {
    map[normalizeSymbol_(row.symbol)] = row;
  });
  return map;
}

function findRowIndex_(rows, key, value) {
  for (var i = 0; i < rows.length; i++) {
    if (normalizeSymbol_(rows[i][key]) === normalizeSymbol_(value) || String(rows[i][key]) === String(value)) {
      return i;
    }
  }
  return -1;
}

function compareDateThenId_(a, b) {
  var dateCmp = formatDateValue_(a.date).localeCompare(formatDateValue_(b.date));
  if (dateCmp !== 0) return dateCmp;
  return String(a.id || '').localeCompare(String(b.id || ''));
}

function normalizeSymbol_(value) {
  return String(value || '').replace(/\s+/g, '').toUpperCase();
}

function ensureHoldingAndPrice_(symbol, name, sector, price) {
  var normalized = normalizeSymbol_(symbol);
  if (!normalized) return;

  var holdings = readTable_('Holdings');
  var holdingIndex = findRowIndex_(holdings, 'symbol', normalized);
  var displayName = String(name || '').trim() || normalized;
  var displaySector = String(sector || '').trim() || 'Uncategorized';
  var sectorUpper = displaySector.toUpperCase();
  var type = (sectorUpper.indexOf('ETF') !== -1 || sectorUpper.indexOf('REIT') !== -1 || sectorUpper.indexOf('EXCHANGE TRADED') !== -1) ? 'ETF' : 'Stock';

  if (holdingIndex === -1) {
    appendRow_('Holdings', [normalized, type, displaySector, 0, displayName]);
  }

  var prices = readTable_('Prices');
  var priceIndex = findRowIndex_(prices, 'symbol', normalized);
  if (priceIndex === -1) {
    ensurePriceColumns_();
    writePriceRecord_(sheetForPrices_(), -1, {
      symbol: normalized,
      current_price: toNumber_(price, 0),
      day_change_pct: 0,
      updated_at: nowIso_(),
      rsi_14: '',
      ma_50: '',
      tech_signal: '',
      price_date: ''
    });
  }
}

function toNumber_(value, fallback) {
  var n = Number(value);
  return isFinite(n) ? n : fallback;
}

function round_(value, digits) {
  var factor = Math.pow(10, digits);
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

function sum_(rows, key) {
  return rows.reduce(function (total, row) {
    return total + toNumber_(row[key], 0);
  }, 0);
}

function isTruthy_(value) {
  if (value === true) return true;
  var text = String(value).trim().toLowerCase();
  return text === 'true' || text === 'yes' || text === '1';
}

function todayIso_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Karachi', 'yyyy-MM-dd');
}

function nowIso_() {
  return new Date().toISOString();
}

function formatDateValue_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone() || 'Asia/Karachi', 'yyyy-MM-dd');
  }
  return String(value || '').slice(0, 10);
}

function parseTime_(value) {
  if (!value) return null;
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
    return value.getTime();
  }
  var parsed = Date.parse(String(value));
  return isNaN(parsed) ? null : parsed;
}
