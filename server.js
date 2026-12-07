require('dotenv').config();

const { init, onBeforeShutdown } = require('./localStorage'); // ahora es async: hay que esperarlo antes de tocar engine.js
const Subscriptions = require('./subscriptions'); // también async: ahora persiste en Supabase, no en disco

(async () => {
  await init(); // conecta a Supabase y carga todo lo guardado en memoria (localStorage global)
  await Subscriptions.init(); // carga las suscripciones push desde Supabase (o disco si no hay DATABASE_URL)

  // A partir de acá, todo sigue exactamente igual que antes.
  const express = require('express');
  const path = require('path');
  const { addSubscription, removeSubscription, getCount } = Subscriptions;

  // engine.js declara ASSETS, CONFIG, state, refreshAllData, BacktestEngine, etc. como globales
  // de módulo (era un <script> de navegador). Lo cargamos aquí y usamos esas mismas funciones,
  // sin haber tocado su lógica de señales/aprendizaje.
  // startAutoRefreshLoop reemplaza al cron fijo de 5 min: corre solo, y decide internamente
  // cada cuánto refrescar (15 min normal, 1 min dentro de la ventana Kill Zone NY 10:30-13:30 ARG).
  // (20/9) Retirado el loop de chequeo rápido de precio (era solo para BTC/ETH).
  const { state, ASSETS, CONFIG, refreshAllData, BacktestEngine, startAutoRefreshLoop, stopAutoRefreshLoop, getMarketStatus, getDiagnostics, getCryptoChannelsView, getPullbackDailyView } = require('./engine.js');

  // Se registra ACÁ (no en localStorage.js, que se carga antes y no conoce a engine.js)
  // para que, apenas llegue SIGTERM (redeploy en Render), el motor deje de arrancar
  // ciclos nuevos ANTES de que localStorage.js empiece a esperar las escrituras
  // pendientes. Esto es lo que le faltaba al fix anterior: sin esto, una señal podía
  // generarse y empezar a guardarse DESPUÉS de que ya se había tomado la foto de "qué
  // hay que esperar", y se perdía igual pese a que el flush en sí funcionaba bien.
  onBeforeShutdown(stopAutoRefreshLoop);

  // El motor original leía las API keys desde localStorage (las cargaba el usuario a mano en el
  // navegador). Aquí vienen del .env del servidor, una sola vez para todos.
  state.apiKeys = {
    twelveData: process.env.TWELVEDATA_API_KEY || null,
    finnhub: process.env.FINNHUB_API_KEY || null,
    alphaVantage: process.env.ALPHAVANTAGE_API_KEY || null,
    fmp: process.env.FMP_API_KEY || null
    // (20/9) Retirada la key de CoinGecko (COINGECKO_API_KEY): era el respaldo de BTC/ETH.
    // Tras pasar Twelve Data al plan Grow (sin tope diario), definir en Render la variable
    // TWELVEDATA_DAILY_LIMIT=none — ver engine.js (PROVIDER_DAILY_LIMITS).
  };
  state.lastDisplay = state.lastDisplay || {};

  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  // Estado actual: última señal/no-señal por símbolo + historial + qué tan calibrado está
  // el auto-tune de cada activo. Esto es lo que consume el panel (PWA) en vez de generarlo él mismo.
  app.get('/api/state', (req, res) => {
    res.json({
      signals: state.lastDisplay,
      // Señales de las estrategias independientes activas (Kill Zone NY, Supply&Demand,
      // Session Breakout VWAP). Antes se calculaban y se notificaban por push, pero nunca
      // se exponían acá — el panel no tenía forma de mostrarlas mientras estaban activas.
      customSignals: state.lastCustomDisplay || {},
      prices: state.livePrices || {},
      history: (state.signalHistory || []).slice(0, 50).reverse(), // v4.8.41: las 50 mas nuevas (mismo orden de siempre); antes slice(-50) solo funcionaba porque el limite del historial tambien es 50
      // Ganadas/perdidas (y R promedio) por símbolo + estrategia, para la tabla comparativa
      // del panel (renderStrategyStatsTable en index.html). Faltaba exponerlo acá — el campo
      // ya existía en engine.js (state.strategyStatsBySymbol) pero nunca llegaba al frontend.
      strategyStatsBySymbol: state.strategyStatsBySymbol || {},
      // NUEVO (18/9, Motor de Rentabilidad V1): stats LIVE puras por símbolo+estrategia
      // (nunca mezcladas con datos seed del backtest, a diferencia de
      // strategyStatsBySymbol de arriba) — ver engine.js:updateLiveProfitabilityStats.
      // Incluye recentResults para poder confirmar desde el panel/curl el estado real
      // de la regla de deterioro reciente sin esperar los logs de Render.
      liveStrategyStatsBySymbol: state.liveStrategyStatsBySymbol || {},
      // Cuántas velas HTF (H1) llegó a recibir cada símbolo en el último ciclo — para
      // confirmar sin ir a los logs de Render si el filtro de tendencia mayor de
      // supply_demand (necesita >=50) está activo o desactivado en la práctica.
      htfDiagnostics: state.htfDiagnostics || {},
      // FIX (7.3, sesión 25/8): qué proveedor quedó excluido por agotar su cupo
      // diario, cuándo y para qué símbolo fue la última vez — antes no había forma
      // de confirmarlo sin inferirlo de los logs de Render (ver engine.js,
      // logQuotaExcluded). Complementa a htfDiagnostics con el mismo criterio.
      providerQuotaExclusions: state.providerQuotaExclusions || {},
      // Sección 14 (26/8): racha de pérdidas consecutivas por símbolo+estrategia
      // (consecutiveLosses, ckey = "SYMBOL_strategyKey") y qué combinaciones ya se
      // auto-desactivaron por circuit breaker (autoDisabledStrategies, con cuándo y
      // con qué racha). Antes solo existían en engine.js (state.consecutiveLosses /
      // state.autoDisabledStrategies) sin exponerse acá — no había forma de confirmar
      // si el circuit breaker venía acumulando pérdidas por combinación sin llegar
      // nunca al umbral, sin esperar a que Render conserve logs viejos.
      consecutiveLosses: state.consecutiveLosses || {},
      autoDisabledStrategies: state.autoDisabledStrategies || {},
      // NUEVO (27/9, reactivación inteligente): combinaciones que ya cumplieron el
      // cooldown de CIRCUIT_BREAKER_REACTIVATION y están juntando muestra nueva
      // (wins/losses/totalR propios, riesgo reducido, sin push) antes del veredicto
      // final — ver engine.js:checkReactivationEligibility/checkReactivationOutcome.
      reactivationTesting: state.reactivationTesting || {},
      // v4.9 (sección 14, 27/8): estado del circuit breaker agregado por estrategia
      consecutiveLossesAggregate: state.consecutiveLossesAggregate || {},
      autoDisabledStrategiesAggregate: state.autoDisabledStrategiesAggregate || {},
      autoTune: {
        threshold: state.autoConfidenceThreshold,
        stats: state.autoTuneStats
      },
      // NUEVO (20/9): estado de mercado por activo según el horario Exness de cada
      // instrumento (open / signalsAllowed / phase / reason / resumesAtUtc / estimated) más
      // lo que vio el último ciclo del feed (feedStale, feedAgeMin, signalBlockReason).
      // Sirve para confirmar sin ir a los logs por qué un activo no emite señales.
      marketStatus: Object.fromEntries(Object.keys(ASSETS).map(sym => {
        const cycle = (state.marketStatus && state.marketStatus[sym]) || {};
        return [sym, { ...getMarketStatus(sym), feedStale: cycle.feedStale, feedAgeMin: cycle.feedAgeMin, signalBlockReason: cycle.signalBlockReason || null }];
      })),
      // NUEVO (20/9, Etapa 0 de la auditoría, solo lectura): antigüedad de la última vela (¿en formación?),
      // spread realmente usado por la compuerta de costo y cupo diario de proveedores. Ver engine.js v4.8.1.
      diagnostics: getDiagnostics(),
      // NUEVO (1/12, engine v4.8.43): canales de ruptura de BTCUSD (1h 55/20) y ETHUSD (4h 20/10), compra y venta: posicion abierta,
      // niveles de la proxima vela, estado de salud (lagMin, healthy), resultados reales (stats, recent) y la regla de revision a las 60 operaciones.
      cryptoChannels: getCryptoChannelsView(),
      pullbackDaily: getPullbackDailyView(), // v4.8.44
      // Combinaciones/activos en modo sombra (señales sin push hasta juntar muestra LIVE).
      shadowMode: CONFIG.SHADOW_MODE,
      strictMode: state.strictMode,
      subscriberCount: getCount(),
      updatedAt: Date.now()
    });
  });

  // v4.8.41 (29/11): version liviana de /api/state para pegar en el chat desde el celular (menos de ~6 KB).
  // Solo lectura: no toca estado ni lógica. Resultados reales = archivo diario closed_signals:* (sin sombra).
  app.get('/api/diag', (req, res) => {
    const pick = (o, keys) => { if (!o) return null; const r = {}; keys.forEach(k => { if (o[k] !== undefined) r[k] = o[k]; }); return r; };
    try {
      const d = getDiagnostics();
      // Mercado
      const market = {};
      Object.keys(ASSETS).forEach(sym => {
        const m = getMarketStatus(sym) || {};
        market[sym] = { open: m.open, phase: m.phase, resumesAtUtc: m.resumesAtUtc || null };
      });
      // Tablero de tendencia (solo lo necesario para operar)
      const tb = d.trendBoard;
      const board = tb ? { dayRun: tb.dayRun, status: d.trendBoardStatus, notas: tb.notes || [], symbols: Object.fromEntries(Object.entries(tb.symbols || {}).map(([sym, b]) => [sym, {
        fecha: b.fecha, cierre: b.cierre, entradaSiCierraSobre: b.entradaSiCierraSobre, salidaSiCierraBajo: b.salidaSiCierraBajo,
        estado: b.estadoSistema, evento: b.evento, riesgoRelativo: b.riesgoRelativo, filtroSwap: b.filtroSwap, operable: b.operable,
        rapido20_10: b.rapido20_10 ? { entradaSiCierraSobre: b.rapido20_10.entradaSiCierraSobre, salidaSiCierraBajo: b.rapido20_10.salidaSiCierraBajo, estado: b.rapido20_10.estadoSistema, evento: b.rapido20_10.evento } : undefined
      }])) } : { status: d.trendBoardStatus };
      // Backtest de tendencia: grupos foco/cripto por variante
      const tbt = d.trendBacktest;
      const trendBt = tbt ? { status: d.trendBacktestStatus, notas: tbt.notes || [], generatedAt: tbt.generatedAt, engineVersion: tbt.engineVersion, variants: Object.fromEntries(Object.entries(tbt.variants || {}).map(([name, v]) => [name, {
        foco: v.grupoFoco ? { all: pick(v.grupoFoco.all, ['n', 'avgR', 'profitFactor', 'maxDrawdownR']), t60: pick(v.grupoFoco.first60pct, ['n', 'avgR']), t40: pick(v.grupoFoco.last40pct, ['n', 'avgR']) } : null,
        cripto: v.grupoCripto ? { all: pick(v.grupoCripto.all, ['n', 'avgR', 'profitFactor', 'maxDrawdownR']) } : null
      }])) } : { status: d.trendBacktestStatus };
      // Backtest de la app (variante actual): por estrategia y activo
      const br = d.backtestReport;
      const appBt = { status: d.backtestReportStatus };
      if (br && br.variants && br.variants.actual) {
        appBt.generatedAt = br.generatedAt; appBt.engineVersion = br.engineVersion; appBt.totalTrades = br.variants.actual.totalTrades;
        appBt.byStrategy = Object.fromEntries(Object.entries(br.variants.actual.byStrategy || {}).map(([k, v]) => [k, {
          all: v.all && pick(v.all.registered, ['n', 'avgR', 'totalR', 'profitFactor']),
          bySymbol: Object.fromEntries(Object.entries(v.bySymbol || {}).map(([sym, x]) => [sym, Object.assign(pick(x.registered, ['n', 'wins', 'losses', 'expired', 'avgR', 'totalR', 'profitFactor']), { t60: x.first60pct ? pick(x.first60pct.registered, ['n', 'avgR', 'totalR', 'profitFactor']) : undefined, t40: x.last40pct ? pick(x.last40pct.registered, ['n', 'avgR', 'totalR', 'profitFactor']) : undefined, bySide: x.bySide, byHourCordoba: x.byHourCordoba })]))
        }]));
      }
      // Resultados reales cerrados (archivo diario), por activo y estrategia
      let live = null;
      try {
        const days = JSON.parse(localStorage.getItem('closed_signals_days') || '[]');
        const all = [];
        days.forEach(dk => getClosedSignalsForDay(dk).forEach(e => all.push(e)));
        const bySym = groupBySymbol(all);
        live = { dias: days.length, total: summarizeClosedSignals(all) };
        live.total = { wins: live.total.wins, losses: live.total.losses, totalR: live.total.totalR, avgR: live.total.avgR };
        live.porActivo = Object.fromEntries(Object.entries(bySym).map(([sym, x]) => [sym, { wins: x.wins, losses: x.losses, totalR: x.totalR, avgR: x.avgR,
          estrategias: Object.fromEntries((x.strategyBreakdown || []).map(b => [b.key, { w: b.wins, l: b.losses, totalR: b.totalR, avgR: b.avgR }])) }]));
      } catch (e) { live = { error: e.message }; }
      const us500 = ASSETS.US500 || {};
      const tbUs = tb && tb.symbols && tb.symbols.US500;
      res.json({
        engineVersion: d.engineVersion,
        updatedAt: Date.now(),
        uptimeMin: Math.round(process.uptime() / 60),
        disabledBySymbol: d.disabledBySymbol,
        shadow: CONFIG.SHADOW_MODE,
        mercado: market,
        proveedores: d.providerUsage,
        twelveDataDetalle: d.twelveDataDetalle,
        tendencia: board,
        backtestTendencia: trendBt,
        backtestApp: appBt,
        resultadosReales: live,
        bloqueosExposicion: d.usdCap || {},
        canalesCripto: (() => { const c = getCryptoChannelsView(); return c ? { problema: c.problem, activos: Object.fromEntries(Object.entries(c.symbols).map(([sym, x]) => [sym, { sistema: x.system, posicion: x.pos ? (x.pos.side === 1 ? 'long' : 'short') : null, entrada: x.pos ? x.pos.entry : null, stop: x.pos ? x.pos.stop : null, sano: x.healthy, atrasoMin: x.lagMin, estado: x.status, ops: x.stats.n, ganadas: x.stats.wins, totalR: x.stats.totalR, promedioR: x.stats.avgR }])) } : null; })(),
        pullbackDiario: (() => { const c = getPullbackDailyView(); return c ? { problema: c.problem, activos: Object.fromEntries(Object.entries(c.symbols).map(([sym, x]) => [sym, { sistema: x.system, posicion: x.pos ? { entrada: x.pos.entry, stop: x.pos.stop, velas: x.pos.barsHeld, riesgoPct: x.pos.riskPct } : null, entradaPendiente: x.pending ? { cierreSeñal: x.pending.close, atr: x.pending.atr, riesgoPct: x.pending.riskPct } : null, salidaPendiente: !!x.exitPending, indicadores: x.indicators, estado: x.status, sano: x.healthy, ultimaRevision: x.lastCheckAt, ops: x.stats.n, ganadas: x.stats.wins, totalR: x.stats.totalR, promedioR: x.stats.avgR }])) } : null; })(),
        escalaUS500: { multiplicador: us500.priceMultiplier || null, cierreTablero: tbUs ? tbUs.cierre : null, fechaTablero: tbUs ? tbUs.fecha : null, nota: 'cierreTablero / multiplicador = cierre de SPY; comparar el cierre de tablero con el cierre publicado del S&P 500 (diferencia aceptable menos de 0,3%)' },
        suscriptores: getCount()
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // NUEVO (20/9): avance del modo sombra — por activo en sombra y estrategia, cuántas operaciones
  // LIVE lleva (wins/losses/R) contra la muestra mínima que habilita al Motor de Rentabilidad a
  // decidir con las reglas normales, más las últimas señales en sombra del historial.
  app.get('/api/shadow', (req, res) => {
    const cfg = CONFIG.SHADOW_MODE || {};
    const min = (CONFIG.PROFITABILITY_ENGINE_V1 && CONFIG.PROFITABILITY_ENGINE_V1.minLiveSample) || 12;
    const progress = {};
    (cfg.symbols || []).forEach(sym => {
      progress[sym] = {};
      const live = (state.liveStrategyStatsBySymbol && state.liveStrategyStatsBySymbol[sym]) || {};
      (CONFIG.ENABLED_STRATEGIES || []).forEach(key => {
        const st = live[key] || { wins: 0, losses: 0, totalR: 0, avgR: 0 };
        const sample = (st.wins || 0) + (st.losses || 0);
        progress[sym][key] = { sample, minLiveSample: min, wins: st.wins || 0, losses: st.losses || 0, totalR: st.totalR || 0, avgR: st.avgR || 0, graduated: sample >= min };
      });
    });
    res.json({
      enabled: !!cfg.enabled, symbols: cfg.symbols || [], minLiveSample: min, progress,
      recentShadowSignals: (state.signalHistory || []).filter(h => h.shadow).slice(0, 30),
      updatedAt: Date.now()
    });
  });

  app.get('/api/vapid-public-key', (req, res) => {
    res.json({ key: process.env.VAPID_PUBLIC_KEY || null });
  });

  app.post('/api/subscribe', async (req, res) => {
    if (!req.body || !req.body.endpoint) return res.status(400).json({ error: 'Suscripción inválida' });
    try {
      await addSubscription(req.body);
      res.json({ ok: true });
    } catch (e) {
      console.error('Error guardando suscripción:', e.message);
      res.status(500).json({ error: 'No se pudo guardar la suscripción' });
    }
  });

  app.post('/api/unsubscribe', async (req, res) => {
    try {
      if (req.body && req.body.endpoint) await removeSubscription(req.body.endpoint);
      res.json({ ok: true });
    } catch (e) {
      console.error('Error borrando suscripción:', e.message);
      res.status(500).json({ error: 'No se pudo borrar la suscripción' });
    }
  });

  // Disparo manual (por si quieres forzar un chequeo desde el panel, no depende del scheduler).
  app.post('/api/check-now', async (req, res) => {
    refreshAllData(true).catch(e => console.error('Error en check-now:', e.message));
    res.json({ ok: true, started: true });
  });

  // NUEVO: dispara BacktestEngine.runAll(true) a demanda, con force=true (recalibración
  // completa de autoConfidenceThreshold/patternStats/strategyStatsBySymbol). Se agregó tras
  // el fix de ATR (Wilder, ronda de custom-strategies.js/engine.js): el auto-tune runAll(false)
  // que corre solo al arrancar el server NO fuerza recalibración, así que el cambio de ATR
  // nunca se reflejaba en los umbrales de confianza hasta correr esto manualmente. Es un GET
  // (no POST) a propósito, para poder dispararlo abriendo la URL directo desde el navegador
  // sin necesitar curl ni Postman. isRunning evita que se pise con otra corrida en simultáneo.
  let recalibrateRunning = false;
  app.get('/api/recalibrate', async (req, res) => {
    if (recalibrateRunning) {
      return res.status(409).json({ ok: false, error: 'Ya hay una recalibración en curso, esperá a que termine.' });
    }
    recalibrateRunning = true;
    res.json({ ok: true, started: true, message: 'Recalibración iniciada, revisá los logs de Render para ver el progreso.' });
    try {
      await BacktestEngine.runAll(true);
      console.log('[recalibrate] BacktestEngine.runAll(true) terminó OK');
    } catch (e) {
      console.error('[recalibrate] Error corriendo BacktestEngine.runAll(true):', e.message);
    } finally {
      recalibrateRunning = false;
    }
  });

  // ---------------------------------------------------------
  // Historial navegable por día/semana/mes (solo lectura, para el panel).
  // Lee los keys `closed_signals:YYYY-MM-DD` que engine.js escribe cada vez que una
  // señal se resuelve win/loss (ver appendClosedSignal en engine.js). No toca
  // pt_v4_signals ni ninguna lógica de trading/auto-tune.
  // ---------------------------------------------------------
  function localDayKeyFromDate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // (20/9) Las operaciones en modo sombra (US500/GBPUSD juntando muestra) se dejan afuera de los
  // resúmenes del panel: no son operaciones reales y inflarían/ensuciarían el winrate. Su avance
  // se ve en /api/shadow.
  function getClosedSignalsForDay(dayKey) {
    try { return JSON.parse(localStorage.getItem(`closed_signals:${dayKey}`) || '[]').filter(e => !e.shadow); }
    catch (e) { return []; }
  }

  // CAMBIO (13/8, módulo de historial visual): antes strategyBreakdown solo traía
  // {key, count, pct} — cuántas señales cerradas (ganadas+perdidas juntas) aportó cada
  // estrategia al total del período, sin distinguir cuántas de esas fueron ganadas o
  // perdidas. Para el desglose activo→estrategia (winrate por estrategia) hace falta
  // wins/losses/winRate reales por estrategia, no solo el conteo. Se agregan esos campos
  // sin sacar ninguno de los que ya existían.
  function summarizeClosedSignals(entries) {
    const wins = entries.filter(e => e.result === 'win').length;
    const losses = entries.filter(e => e.result === 'loss').length;
    const total = wins + losses;
    const winRate = total ? +((wins / total) * 100).toFixed(1) : null;
    // FIX (25/9): winrate no es rentabilidad — una estrategia puede tener buen % de
    // aciertos y perder plata (SL grandes, TP chicos) o al revés. Se suma rMultiple real
    // sobre TODAS las entries que lo tengan numérico (incluye 'expired', que también
    // impacta el resultado real aunque no cuente para winrate), no solo win/loss.
    const withR = entries.filter(e => typeof e.rMultiple === 'number');
    const totalR = +withR.reduce((sum, e) => sum + e.rMultiple, 0).toFixed(2);
    const avgR = withR.length ? +(totalR / withR.length).toFixed(2) : null;
    const byStrategy = {};
    entries.forEach(e => {
      const key = e.source || 'smc';
      if (!byStrategy[key]) byStrategy[key] = { wins: 0, losses: 0, totalR: 0, rCount: 0 };
      if (e.result === 'win') byStrategy[key].wins++;
      else if (e.result === 'loss') byStrategy[key].losses++;
      if (typeof e.rMultiple === 'number') { byStrategy[key].totalR += e.rMultiple; byStrategy[key].rCount++; }
    });
    const strategyBreakdown = Object.entries(byStrategy)
      .map(([key, s]) => {
        const stotal = s.wins + s.losses;
        const sTotalR = +s.totalR.toFixed(2);
        return {
          key, wins: s.wins, losses: s.losses, count: stotal,
          winRate: stotal ? +((s.wins / stotal) * 100).toFixed(1) : null,
          pct: total ? +((stotal / total) * 100).toFixed(1) : 0,
          totalR: sTotalR,
          avgR: s.rCount ? +(sTotalR / s.rCount).toFixed(2) : null
        };
      })
      .sort((a, b) => b.count - a.count);
    return { wins, losses, total, winRate, totalR, avgR, strategyBreakdown };
  }

  // Mismo resumen que arriba, pero separado por activo (incluye BTCUSD/ETHUSD ya retirados,
  // para no perder su historial) —
  // para la navegación Período → Activo → Estrategia del módulo de historial. Reutiliza
  // summarizeClosedSignals sobre el subconjunto de entries de cada símbolo, así la lógica
  // de cálculo de winrate/strategyBreakdown queda en un solo lugar.
  function groupBySymbol(entries) {
    const bySymbol = {};
    entries.forEach(e => {
      const sym = e.symbol || 'unknown';
      if (!bySymbol[sym]) bySymbol[sym] = [];
      bySymbol[sym].push(e);
    });
    const result = {};
    Object.keys(bySymbol).forEach(sym => { result[sym] = summarizeClosedSignals(bySymbol[sym]); });
    return result;
  }

  // Lista de días que tienen al menos una señal cerrada — así el panel arma la lista
  // cronológica sin tener que adivinar fechas ni barrer keys a ciegas.
  app.get('/api/history/days', (req, res) => {
    let days;
    try { days = JSON.parse(localStorage.getItem('closed_signals_days') || '[]'); }
    catch (e) { days = []; }
    res.json({ days });
  });

  // :period = day | week | month. :date = YYYY-MM-DD, cualquier día dentro del
  // período que se quiere consultar (para 'week' y 'month' se calcula el rango
  // completo a partir de esa fecha ancla).
  app.get('/api/history/:period/:date', (req, res) => {
    const { period, date } = req.params;
    const anchor = new Date(`${date}T00:00:00`);
    if (isNaN(anchor.getTime())) return res.status(400).json({ error: 'Fecha inválida, formato esperado YYYY-MM-DD' });

    let days = [];
    if (period === 'day') {
      days = [anchor];
    } else if (period === 'week') {
      // Semana de lunes a domingo, calculada a partir de la fecha ancla.
      const dow = anchor.getDay(); // 0=domingo
      const diffToMonday = dow === 0 ? -6 : 1 - dow;
      const monday = new Date(anchor);
      monday.setDate(anchor.getDate() + diffToMonday);
      days = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
    } else if (period === 'month') {
      const year = anchor.getFullYear(), month = anchor.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      days = Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1));
    } else {
      return res.status(400).json({ error: "period debe ser 'day', 'week' o 'month'" });
    }

    const dayKeys = days.map(localDayKeyFromDate);
    const entries = dayKeys.flatMap(getClosedSignalsForDay);
    const summary = summarizeClosedSignals(entries);
    // bySymbol: mismo resumen (wins/losses/winRate/strategyBreakdown) pero recortado a
    // cada activo — así el panel puede mostrar primero el total del período y, al
    // elegir un activo, el desglose por estrategia de ESE activo únicamente.
    const bySymbol = groupBySymbol(entries);
    res.json({ period, anchor: date, days: dayKeys, ...summary, bySymbol });
  });

  // ---------------------------------------------------------
  // Rentabilidad real por combinación símbolo+estrategia (P0, 25/9). Solo lectura,
  // no toca engine.js ni custom-strategies.js. Recorre TODO el historial cerrado vía
  // getClosedSignalsForDay (ya filtra !e.shadow, igual que /api/history), agrupa por
  // symbol_key y aplica el mismo piso de muestra que usa el circuit breaker
  // (CONFIG.CIRCUIT_BREAKER.qualifiedMinSample) para no mostrar una racha corta como
  // si fuera un patrón real. Devuelve ordenado de mejor a peor avgR, separando lo que
  // tiene muestra suficiente de lo que todavía no.
  app.get('/api/profitability', (req, res) => {
    let days;
    try { days = JSON.parse(localStorage.getItem('closed_signals_days') || '[]'); }
    catch (e) { days = []; }
    const entries = days.flatMap(getClosedSignalsForDay);

    const byCombo = {};
    entries.forEach(e => {
      const symbol = e.symbol || 'unknown';
      const key = e.source || 'smc';
      const comboKey = `${symbol}_${key}`;
      if (!byCombo[comboKey]) byCombo[comboKey] = { symbol, key, wins: 0, losses: 0, totalR: 0, rCount: 0 };
      const c = byCombo[comboKey];
      if (e.result === 'win') c.wins++;
      else if (e.result === 'loss') c.losses++;
      if (typeof e.rMultiple === 'number') { c.totalR += e.rMultiple; c.rCount++; }
    });

    const minSample = (CONFIG.CIRCUIT_BREAKER && CONFIG.CIRCUIT_BREAKER.qualifiedMinSample) || 15;
    const combos = Object.values(byCombo).map(c => {
      const total = c.wins + c.losses;
      const totalR = +c.totalR.toFixed(2);
      return {
        symbol: c.symbol,
        strategy: c.key,
        wins: c.wins,
        losses: c.losses,
        total,
        winRate: total ? +((c.wins / total) * 100).toFixed(1) : null,
        totalR,
        avgR: c.rCount ? +(totalR / c.rCount).toFixed(2) : null,
        sampleSufficient: total >= minSample
      };
    });

    const qualified = combos.filter(c => c.sampleSufficient).sort((a, b) => (b.avgR || 0) - (a.avgR || 0));
    const unqualified = combos.filter(c => !c.sampleSufficient).sort((a, b) => (b.total || 0) - (a.total || 0));

    res.json({
      minSample,
      best: qualified[0] || null,
      worst: qualified.length ? qualified[qualified.length - 1] : null,
      qualified,
      unqualified
    });
  });

  // ---------------------------------------------------------
  // NUEVO (27/9, plan de rentabilidad punto 13 — "IA como analista"): reusa EXACTAMENTE
  // el mismo cálculo de /api/profitability (mismo piso de muestra qualifiedMinSample,
  // misma fuente 100% LIVE vía getClosedSignalsForDay, que ya excluye shadow) — se
  // factoriza acá para no duplicar la lógica entre los dos endpoints.
  // La IA es analista, no decide operaciones: el prompt se lo prohíbe explícitamente
  // (regla del propio plan, punto 13). Nunca se le pasan señales activas ni se usa su
  // respuesta para generar ni bloquear ninguna señal — es de solo lectura, un texto
  // que Soy lee, exactamente como pidió el plan.
  function computeProfitabilityCombos() {
    let days;
    try { days = JSON.parse(localStorage.getItem('closed_signals_days') || '[]'); }
    catch (e) { days = []; }
    const entries = days.flatMap(getClosedSignalsForDay);

    const byCombo = {};
    entries.forEach(e => {
      const symbol = e.symbol || 'unknown';
      const key = e.source || 'smc';
      const comboKey = `${symbol}_${key}`;
      if (!byCombo[comboKey]) byCombo[comboKey] = { symbol, key, wins: 0, losses: 0, totalR: 0, rCount: 0 };
      const c = byCombo[comboKey];
      if (e.result === 'win') c.wins++;
      else if (e.result === 'loss') c.losses++;
      if (typeof e.rMultiple === 'number') { c.totalR += e.rMultiple; c.rCount++; }
    });

    const minSample = (CONFIG.CIRCUIT_BREAKER && CONFIG.CIRCUIT_BREAKER.qualifiedMinSample) || 15;
    const combos = Object.values(byCombo).map(c => {
      const total = c.wins + c.losses;
      const totalR = +c.totalR.toFixed(2);
      return {
        symbol: c.symbol, strategy: c.key, wins: c.wins, losses: c.losses, total,
        winRate: total ? +((c.wins / total) * 100).toFixed(1) : null,
        totalR, avgR: c.rCount ? +(totalR / c.rCount).toFixed(2) : null,
        sampleSufficient: total >= minSample
      };
    });
    return {
      minSample,
      qualified: combos.filter(c => c.sampleSufficient).sort((a, b) => (b.avgR || 0) - (a.avgR || 0)),
      unqualified: combos.filter(c => !c.sampleSufficient).sort((a, b) => (b.total || 0) - (a.total || 0))
    };
  }

  // DeepSeek: API compatible con el formato de OpenAI (POST /chat/completions), precio
  // por token muy bajo — apropiado para un análisis puntual de un puñado de filas de
  // stats, no para tráfico por señal. Se agrega DEEPSEEK_API_KEY en las variables de
  // entorno de Render (no confundir con ninguna cuenta de la app de chat: las apps de
  // chat con plan gratuito NO dan una API key server-side utilizable acá — la key sale
  // del panel de developer de la plataforma, platform.deepseek.com).
  async function callDeepSeekAnalysis(qualified, unqualified, minSample) {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      const err = new Error('DEEPSEEK_API_KEY no configurada en las variables de entorno de Render');
      err.code = 'NO_API_KEY';
      throw err;
    }
    const tableLine = c => `${c.symbol} | ${c.strategy} | ${c.total} ops | ${c.winRate}% winrate | ${c.avgR}R promedio | ${c.totalR}R total`;
    const prompt = [
      `Datos REALES de operaciones LIVE de PulseTrade PRO (nunca shadow/backtest), agrupados por símbolo+estrategia.`,
      `Combinaciones con muestra suficiente (>=${minSample} operaciones cerradas, el mismo piso que usa el circuit breaker):`,
      qualified.length ? qualified.map(tableLine).join('\n') : '(ninguna combinación llegó todavía a la muestra mínima)',
      ``,
      `Combinaciones con muestra insuficiente (informativo, no sacar conclusiones fuertes todavía):`,
      unqualified.length ? unqualified.map(tableLine).join('\n') : '(ninguna)'
    ].join('\n');

    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: 'Sos un analista cuantitativo de trading. Se te da una tabla de resultados REALES ' +
              '(ya cerrados, LIVE) de un motor de señales, agrupados por símbolo+estrategia. Tu única tarea ' +
              'es detectar patrones: qué combinación rinde, cuál no, si hay algo inusual (ej. una estrategia ' +
              'que solo funciona en un símbolo, un horario, o que empeoró con el tiempo). ' +
              'NUNCA sugieras abrir una operación, NUNCA inventes una señal, NUNCA dictamines "comprar/vender ' +
              'ahora" — no tenés precio en vivo ni contexto de mercado actual, solo el historial cerrado. ' +
              'Si la muestra es chica, decilo explícitamente en vez de sacar una conclusión fuerte. Respondé ' +
              'en español, en prosa corta, sin inventar números que no están en la tabla.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3
      })
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      const err = new Error(`DeepSeek respondió ${res.status}: ${body.slice(0, 300)}`);
      err.code = 'API_ERROR';
      throw err;
    }
    const data = await res.json();
    return data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || null;
  }

  // Bajo demanda (etapa 1, regla del proyecto: una modificación por vez). Si funciona
  // bien acá, el siguiente paso natural es programarlo 1x/día y avisar por push —
  // deliberadamente NO se agrega automático todavía, para verificar esta parte sola
  // primero.
  app.get('/api/ai-analysis', async (req, res) => {
    const { qualified, unqualified, minSample } = computeProfitabilityCombos();
    try {
      const analysis = await callDeepSeekAnalysis(qualified, unqualified, minSample);
      res.json({ minSample, analysis, basedOn: { qualified, unqualified }, generatedAt: Date.now() });
    } catch (e) {
      const status = e.code === 'NO_API_KEY' ? 501 : 502;
      res.status(status).json({ error: e.message, code: e.code || 'UNKNOWN' });
    }
  });

  // Usado por el "pinger" externo (cron-job.org) para mantener despierto el server gratuito
  // Y como probe de salud.
  app.get('/health', (req, res) => res.json({ ok: true, uptime: process.uptime() }));

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`PulseTrade backend escuchando en :${PORT}`));

  // ---- Motor en segundo plano: corre solo, sin depender de ningún celular abierto ----
  // El backtest de calibración se corre 2 minutos después del arranque, para no pedirle datos
  // a Twelve Data al mismo tiempo que el primer chequeo (juntos superaban el límite gratuito
  // de 8 pedidos/minuto y todo fallaba).
  setTimeout(() => BacktestEngine.runAll(false), 2 * 60 * 1000);

  // Arranca el scheduler autoajustable de engine.js: hace el primer chequeo inmediato y a partir
  // de ahí decide solo cada cuánto volver a refrescar (15 min normal / 1 min en Kill Zone NY).
  // Reemplaza al viejo cron.schedule('*/5 * * * *', runCycle) — NO agregar un cron aparte acá,
  // se duplicarían los requests contra los proveedores y empeoraría el rate limit.
  startAutoRefreshLoop();
})().catch(e => {
  console.error('Error fatal iniciando el servidor:', e);
  process.exit(1);
});
