'use strict';
// ============================================================
// PULSE TRADE - trend-backtest.js v3.4 (29/11) - BACKTEST Y TABLERO DE TENDENCIA EN VELAS DIARIAS
// ============================================================
// SOLO MEDICION Y AVISO. No genera señales de la app, no toca estrategias ni nada que opere en vivo.
// v2: ademas del backtest, runBoard() calcula el TABLERO DIARIO de tendencia (niveles, stop sugerido y eventos de
// entrada/salida/stop del sistema 55/20 de solo compras) para operarlo a mano en MT5 desde el celular.
// v3.4 (29/11): se descartan las velas diarias de SABADO y DOMINGO (UTC) en XAUUSD, US500, EURUSD y GBPUSD (sinFinDeSemana). Motivo: el 29/11 el tablero del oro trajo una vela del sabado 28/11 (mercado cerrado, cierre 3654,49 contra 3654,40 del viernes). Una vela asi cuenta como un dia mas del canal de 55 y mete un rango casi cero en el ATR(20) (stop mas chico y niveles corridos). El historico de 20 años ya viene solo con dias habiles (~261 velas por año), asi que el resultado del backtest NO cambia. Cripto (BTC y ETH) opera 7 dias y queda igual. Cada descarte se anota en `notes`.
// v3 (26/11):
//  - CORRECCION: el corte 60/40 de los grupos (foco, cripto, todos) usaba la fecha del activo mas corto (ETH) para
//    todos. Ahora cada operacion se asigna al tramo segun el corte PROPIO de su activo.
//  - SWAP: se puede cargar el swap largo por dia de cada activo (SWAP_LARGO_DIA o deps.swapLargoDia) y se descuenta
//    en el backtest; el tablero muestra cuanto cuesta en R sostener ~50 dias y si pasa el filtro (<= 0,15R).
//  - TABLERO RAPIDO 20/10: oro y US500 agregan `rapido20_10` (mismo formato que el 55/20). Los campos del 55/20 no cambian.
//  - RIESGO: cada activo trae `riesgoRelativo` (oro = 1; US500 = 0,5 desde v3.3; cripto = 0,5 repartido entre BTC y ETH, un solo cupo).
// v3.1 (28/11): swap en 0 para los 4 activos. Exness aplica swap-free por defecto a XAUUSD, a TODAS las criptomonedas y a TODOS los indices (Help Center, "Swap-free status"); ver SWAP_LARGO_DIA.
// v3.3 (28/11): US500 pasa a riesgo relativo x0,5 (RIESGO_REL). Motivo: backtest de tendencia 28/11, US500 +0,31R por operacion en 53 (PF 1,8; caida maxima 4,2R) contra +0,82R del oro; con 1% de riesgo base el total abierto da oro 1 + US500 0,5 + cripto 0,5 = 2%, justo el tope. Sube a x1 si se confirma el swap-free y el rendimiento sigue. NO cambia senales, niveles ni el backtest en R.
// v3.2 (28/11): variantes con SALIDA MAS LENTA (55/30, 55/40, 55/50, solo compras) para medirlas con los datos de la app, y se retiran las variantes largos+cortos: la evidencia externa muestra
//  que las ventas pierden en activos que suben (Nasdaq 2010-2026: 55 dias corto PF 0,16) y que las salidas rapidas rinden peor que las lentas. NO cambia el tablero ni los avisos (siguen en 55/20).
//  Criterio fijado ANTES de ver datos: una salida mas lenta reemplaza al 20 solo si en AMBOS tramos 60/40 del grupo foco (XAUUSD + US500) el avgR supera al de 55/20 y el peor drawdown no empeora mas de 25%.
// Motivo: la evidencia externa (seguimiento de tendencia en horizontes largos, donde el costo pesa poco)
// es lo unico con respaldo de decadas. Antes de escribir una estrategia en vivo se prueba aca con ~20 años
// de velas diarias (5000 velas por activo de Twelve Data: 4 pedidos en total, una sola vez al dia como maximo).
//
// Sistema probado (clasico de canal de Donchian, sin parametros optimizados):
//  - Entrada: el cierre diario supera el maximo de las ultimas N velas (largo) o pierde el minimo (corto). Entra al ABRIR del dia siguiente.
//  - Stop inicial: 2.5 x ATR(20) desde la entrada (intradiario; si abre con gap mas alla del stop, sale a la apertura).
//  - Salida: el cierre rompe el minimo (largo) / maximo (corto) de las ultimas M velas. Sale al ABRIR del dia siguiente.
//  - Una sola posicion por activo; vuelve a entrar solo con una nueva ruptura estando fuera.
// Variantes (pocas, a proposito, para no ajustar al ruido): solo compras; entrada 55 con salida 20/30/40/50, y el 20/10 como referencia rapida.
//
// Como leer el resultado (criterio fijado ANTES de ver datos):
//  una variante es candidata solo si en AMBOS tramos (primer 60% y ultimo 40% del tiempo) el R promedio neto del grupo
//  foco (XAUUSD + US500) es > 0, con al menos 40 operaciones y profit factor > 1.2. Con 5 variantes x 4 activos hay 20
//  combinaciones: alguna dara bien por azar. Se compara siempre contra comprar-y-mantener y contra tiempoEnMercadoPct.

const MIN_BARS = 400;
const DAY_MS = 24 * 60 * 60 * 1000;

const VARIANTS = [
  { key: 'donchian_55_20_largos', entryN: 55, exitN: 20, longOnly: true, description: 'Canal 55/20, solo compras (el sistema actual).' },
  { key: 'donchian_55_30_largos', entryN: 55, exitN: 30, longOnly: true, description: 'Canal 55/30, solo compras (salida mas lenta).' },
  { key: 'donchian_55_40_largos', entryN: 55, exitN: 40, longOnly: true, description: 'Canal 55/40, solo compras (salida mas lenta).' },
  { key: 'donchian_55_50_largos', entryN: 55, exitN: 50, longOnly: true, description: 'Canal 55/50, solo compras (salida mas lenta).' },
  { key: 'donchian_20_10_largos', entryN: 20, exitN: 10, longOnly: true, description: 'Canal 20/10 (mas rapido), solo compras: referencia.' }
];
const ATR_N = 20;
const STOP_ATR = 2.5;
const FOCUS_SYMBOLS = ['XAUUSD', 'US500'];
const CRYPTO_SYMBOLS = ['BTCUSD', 'ETHUSD'];

// ------------------------------------------------------------
// CONFIGURACION v3 (lo unico que hay que tocar a mano)
// ------------------------------------------------------------
// Swap largo por dia, en UNIDADES DE PRECIO por unidad del activo (costo = numero positivo; si MT5 te acredita, negativo).
// Ej.: si el swap largo del oro es -0,60 USD por dia por onza, cargar 0.60. null = sin dato (no se descuenta nada).
// Se saca de las especificaciones del contrato en MT5 (Exness). Tambien se puede pasar por deps.swapLargoDia.
// 28/11 (decision): swap = 0 en los 4 activos. Segun el Help Center de Exness ("Swap-free status") todas las cuentas son swap-free por defecto en
// XAUUSD, todas las criptomonedas y todos los indices (incluye US500). Vale MIENTRAS el estado swap-free del Personal Area (Exness benefits >
// Trading conditions > Swap-Free) diga calificado. Exness puede retirarlo (algoritmo de actividad: muchas ordenes abiertas de noche) y puede
// cobrar una comision administrativa por lote y por noche (US500 1 USD, USTEC 5, XAUUSD 250). Si eso pasa, cargar aca el swap real.
// Referencia de terceros del 26/11 sin swap-free, por noche por unidad: US500 1.48, BTCUSD 13.41, ETHUSD 0.378; oro ~0.52 USD por onza.
const SWAP_LARGO_DIA = { XAUUSD: 0, US500: 0, BTCUSD: 0, ETHUSD: 0 };
const SWAP_MAX_R = 0.15;       // filtro: el swap de SWAP_DIAS_REF dias no debe superar 0,15R
const SWAP_DIAS_REF = 50;      // duracion de referencia de una operacion (40-65 dias en el backtest)
const RIESGO_REL = { XAUUSD: 1, US500: 0.5, BTCUSD: 0.5, ETHUSD: 0.5 }; // multiplicador del riesgo base por operacion
const CUPO_CRIPTO_REL = 0.5;   // BTC y ETH cuentan como UN solo cupo: el total de cripto no pasa de este multiplicador
const TOPE_RIESGO_ABIERTO_PCT = 2; // tope de riesgo abierto total (% de la cuenta), informativo
const BOARD_PARAMS = { entryN: 55, exitN: 20, longOnly: true };
const FAST_PARAMS = { entryN: 20, exitN: 10, longOnly: true };

// v3.4: velas de fin de semana (UTC) en activos que cierran sabado y domingo = dato fantasma; se descartan y se anota cuantas.
const SOLO_DIAS_HABILES = { XAUUSD: true, US500: true, EURUSD: true, GBPUSD: true };
function sinFinDeSemana(sym, candles, notes) {
  if (!SOLO_DIAS_HABILES[sym] || !candles || !candles.length) return candles;
  const out = candles.filter(c => { const d = new Date(c.time).getUTCDay(); return d !== 0 && d !== 6; });
  const n = candles.length - out.length;
  if (n > 0 && notes) notes.push(`${sym}: ${n} vela(s) diaria(s) de fin de semana descartada(s) (mercado cerrado; no cuentan como dia del canal ni del ATR)`);
  return out;
}

function swapDia(deps, sym) {
  const o = deps && deps.swapLargoDia ? deps.swapLargoDia[sym] : undefined;
  const v = (o !== undefined && o !== null) ? o : SWAP_LARGO_DIA[sym];
  return (typeof v === 'number' && isFinite(v)) ? v : null;
}

function atrSeries(c, n) {
  const out = new Array(c.length).fill(null);
  if (c.length <= n) return out;
  const tr = new Array(c.length).fill(0);
  for (let i = 1; i < c.length; i++) {
    tr[i] = Math.max(c[i].high - c[i].low, Math.abs(c[i].high - c[i - 1].close), Math.abs(c[i].low - c[i - 1].close));
  }
  let sum = 0;
  for (let i = 1; i <= n; i++) sum += tr[i];
  let a = sum / n;
  out[n] = a;
  for (let i = n + 1; i < c.length; i++) { a = (a * (n - 1) + tr[i]) / n; out[i] = a; } // Wilder / RMA
  return out;
}

function highestHigh(c, from, to) { let h = -Infinity; for (let i = from; i <= to; i++) if (c[i].high > h) h = c[i].high; return h; }
function lowestLow(c, from, to) { let l = Infinity; for (let i = from; i <= to; i++) if (c[i].low < l) l = c[i].low; return l; }

// Simula un sistema sobre velas diarias CERRADAS ordenadas de mas vieja a mas nueva.
// swapPerDay (opcional): costo del swap por dia calendario en unidades de precio; se descuenta en R al cerrar.
function simulate(c, params, spreadPrice, swapPerDay) {
  const atr = atrSeries(c, ATR_N);
  const warm = Math.max(params.entryN, ATR_N) + 1;
  const trades = [];
  let pos = null, pendEntry = null, pendExit = false;
  const close = (p, price, idx, reason) => {
    const holdCal = Math.max(1, (c[idx].time - c[p.entryIdx].time) / DAY_MS);
    const rGross = p.dir * (price - p.entry) / p.risk;
    const swapR = (typeof swapPerDay === 'number' && isFinite(swapPerDay)) ? (swapPerDay * holdCal) / p.risk : 0;
    const rNet = rGross - (spreadPrice / p.risk) - swapR;
    trades.push({
      entryTime: c[p.entryIdx].time, exitTime: c[idx].time, dir: p.dir, rNet: +rNet.toFixed(3),
      holdDays: holdCal, reason
    });
  };
  for (let t = warm; t < c.length; t++) {
    const bar = c[t];
    if (pos && pendExit) { close(pos, bar.open, t, 'canal'); pos = null; pendExit = false; }
    if (!pos && pendEntry) {
      const risk = STOP_ATR * pendEntry.atr;
      pos = { dir: pendEntry.dir, entry: bar.open, risk, stop: pendEntry.dir > 0 ? bar.open - risk : bar.open + risk, entryIdx: t };
      pendEntry = null;
    }
    if (pos) {
      if (pos.dir > 0 && bar.low <= pos.stop) { close(pos, bar.open < pos.stop ? bar.open : pos.stop, t, 'stop'); pos = null; pendExit = false; }
      else if (pos.dir < 0 && bar.high >= pos.stop) { close(pos, bar.open > pos.stop ? bar.open : pos.stop, t, 'stop'); pos = null; pendExit = false; }
    }
    if (pos) {
      if (pos.dir > 0 && bar.close < lowestLow(c, t - params.exitN, t - 1)) pendExit = true;
      else if (pos.dir < 0 && bar.close > highestHigh(c, t - params.exitN, t - 1)) pendExit = true;
    } else if (!pendEntry && atr[t] != null) {
      if (bar.close > highestHigh(c, t - params.entryN, t - 1)) pendEntry = { dir: 1, atr: atr[t] };
      else if (!params.longOnly && bar.close < lowestLow(c, t - params.entryN, t - 1)) pendEntry = { dir: -1, atr: atr[t] };
    }
  }
  return {
    trades, openAtEnd: pos ? 1 : 0,
    openPos: pos ? { dir: pos.dir, entry: pos.entry, stop: pos.stop, risk: pos.risk, entryTime: c[pos.entryIdx].time } : null,
    pendEntry, pendExit
  };
}

function stats(trades, totalDays) {
  if (!trades.length) return { n: 0 };
  const sorted = trades.slice().sort((a, b) => a.exitTime - b.exitTime);
  let wins = 0, sumPos = 0, sumNeg = 0, total = 0, peak = 0, dd = 0, cum = 0, hold = 0, best = -Infinity, worst = Infinity;
  sorted.forEach(t => {
    const r = t.rNet;
    if (r > 0) { wins++; sumPos += r; } else sumNeg += r;
    total += r; cum += r; if (cum > peak) peak = cum; if (peak - cum > dd) dd = peak - cum;
    hold += t.holdDays; if (r > best) best = r; if (r < worst) worst = r;
  });
  const n = sorted.length;
  return {
    n, wins, losses: n - wins, winRatePct: Math.round((wins / n) * 100),
    avgR: +(total / n).toFixed(3), totalR: +total.toFixed(2),
    profitFactor: sumNeg < 0 ? +(sumPos / Math.abs(sumNeg)).toFixed(2) : null,
    maxDrawdownR: +dd.toFixed(2), avgHoldDays: +(hold / n).toFixed(1),
    bestR: +best.toFixed(2), worstR: +worst.toFixed(2),
    timeInMarketPct: totalDays ? Math.round((hold / totalDays) * 100) : null
  };
}

function byYear(trades) {
  const o = {};
  trades.forEach(t => {
    const y = new Date(t.exitTime).getUTCFullYear();
    if (!o[y]) o[y] = { n: 0, totalR: 0 };
    o[y].n++; o[y].totalR = +(o[y].totalR + t.rNet).toFixed(2);
  });
  return o;
}

function splitTrades(trades, cutoff) {
  return { first60pct: trades.filter(t => t.entryTime < cutoff), last40pct: trades.filter(t => t.entryTime >= cutoff) };
}

function pack(trades, totalDays, cutoff) {
  const sp = splitTrades(trades, cutoff);
  return { all: stats(trades, totalDays), first60pct: stats(sp.first60pct, null), last40pct: stats(sp.last40pct, null) };
}

// v3: grupo de activos con el corte 60/40 PROPIO de cada activo (no el del activo mas corto).
function packPool(syms, tradesBySym, cutoffBySym) {
  const act = syms.filter(s => tradesBySym[s]);
  const all = act.flatMap(s => tradesBySym[s]);
  const first = act.flatMap(s => tradesBySym[s].filter(t => t.entryTime < cutoffBySym[s]));
  const last = act.flatMap(s => tradesBySym[s].filter(t => t.entryTime >= cutoffBySym[s]));
  return { all: stats(all, null), first60pct: stats(first, null), last40pct: stats(last, null) };
}

async function run(deps) {
  const report = {
    version: 2, status: 'ok', generatedAt: Date.now(), engineVersion: deps.engineVersion,
    data: {}, notes: [],
    assumptions: [
      'Señal al cierre de la vela diaria; entrada y salida por canal al ABRIR del dia siguiente. El stop es intradiario (con gap, sale a la apertura).',
      'Stop inicial 2.5 x ATR(20). Una posicion por activo, sin pirámide y sin reentradas hasta salir.',
      'Spread estimado descontado una vez por operacion; sin slippage. El swap/financiamiento nocturno se descuenta SOLO en los activos con swap cargado (data[sym].swapAplicado); donde dice false NO esta descontado y en operaciones de semanas puede restar de forma material.',
      'Velas diarias en UTC (corte 00:00 UTC), no el cierre de Exness. US500 usa SPY x multiplicador, sin ajuste por dividendos.',
      'R promedio es por operacion con riesgo igual. Con ~15-40 operaciones por activo en 20 años el resultado de un solo activo es orientativo: mirar el grupo foco (XAUUSD+US500) y los dos tramos.',
      'Tramos 60/40: desde v3 cada activo se corta en SU PROPIO 60% del tiempo (antes los grupos usaban la fecha del activo mas corto). Ver `cortes` en cada grupo.',
      'Criterio de lectura fijado antes de ver datos: candidata solo si en AMBOS tramos (60/40) el avgR del grupo foco es > 0, con n >= 40 y profit factor > 1.2. 5 variantes x 4 activos = 20 combinaciones: alguna sale bien por azar.',
      'Comparar siempre con buyAndHold y timeInMarketPct: en un activo que subio mucho, un sistema de solo compras se ve bien sin tener ventaja propia.'
    ],
    variants: {}
  };
  const series = {};
  const symbols = deps.symbols || [];
  for (let i = 0; i < symbols.length; i++) {
    const sym = symbols[i];
    if (deps.shouldAbort && deps.shouldAbort()) throw new Error('abortado (proveedor en cooldown)');
    deps.progress && deps.progress(`bajando velas diarias ${sym} (${i + 1}/${symbols.length})`);
    let candles = null;
    try { candles = await deps.fetchD1(sym); } catch (e) { report.notes.push(`${sym}: ${e.message}`); }
    if (candles && candles.length) {
      const todayStart = Math.floor(Date.now() / DAY_MS) * DAY_MS;
      candles = candles.filter(c => c.time < todayStart); // solo velas cerradas
      candles = sinFinDeSemana(sym, candles, report.notes);
    }
    if (!candles || candles.length < MIN_BARS) { report.notes.push(`${sym}: pocas velas diarias (${candles ? candles.length : 0}), se omite.`); continue; }
    series[sym] = candles;
    const first = candles[0], last = candles[candles.length - 1];
    report.data[sym] = {
      bars: candles.length, from: new Date(first.time).toISOString().slice(0, 10), to: new Date(last.time).toISOString().slice(0, 10),
      buyAndHoldPct: first.close ? +(((last.close / first.close) - 1) * 100).toFixed(1) : null,
      swapAplicado: swapDia(deps, sym) != null
    };
    if (i < symbols.length - 1 && deps.sleep) await deps.sleep(12000); // 5 pedidos/min: deja cupo por minuto al motor en vivo
  }
  const spreadPrice = sym => {
    const a = deps.assets && deps.assets[sym];
    const pips = deps.spreadPips && deps.spreadPips[sym];
    return a && pips ? pips * (a.pipSize || 0) : 0;
  };
  for (const v of VARIANTS) {
    const out = { description: v.description, params: { entradaVelas: v.entryN, salidaVelas: v.exitN, stopATR: STOP_ATR, soloLargos: v.longOnly }, bySymbol: {} };
    const tradesBySym = {};
    const cutoffBySym = {};
    for (const sym of Object.keys(series)) {
      const c = series[sym];
      const sim = simulate(c, { entryN: v.entryN, exitN: v.exitN, longOnly: v.longOnly }, spreadPrice(sym), swapDia(deps, sym));
      tradesBySym[sym] = sim.trades;
      const cutoff = c[Math.floor(c.length * 0.6)].time;
      cutoffBySym[sym] = cutoff;
      const totalDays = (c[c.length - 1].time - c[0].time) / DAY_MS;
      out.bySymbol[sym] = { ...pack(sim.trades, totalDays, cutoff), byYear: byYear(sim.trades), openAtEnd: sim.openAtEnd, cutoff: new Date(cutoff).toISOString().slice(0, 10) };
      if (deps.yieldFn) await deps.yieldFn();
    }
    // Cada operacion va al tramo segun el corte propio de su activo.
    const cortesDe = syms => { const o = {}; syms.filter(s => cutoffBySym[s]).forEach(s => { o[s] = new Date(cutoffBySym[s]).toISOString().slice(0, 10); }); return o; };
    const allSyms = Object.keys(series);
    out.grupoFoco = { simbolos: FOCUS_SYMBOLS.filter(s => series[s]), corte: 'propio de cada activo', cortes: cortesDe(FOCUS_SYMBOLS), ...packPool(FOCUS_SYMBOLS, tradesBySym, cutoffBySym) };
    out.grupoCripto = { simbolos: CRYPTO_SYMBOLS.filter(s => series[s]), corte: 'propio de cada activo', cortes: cortesDe(CRYPTO_SYMBOLS), ...packPool(CRYPTO_SYMBOLS, tradesBySym, cutoffBySym) };
    out.todosLosActivos = { simbolos: allSyms, corte: 'propio de cada activo', cortes: cortesDe(allSyms), ...packPool(allSyms, tradesBySym, cutoffBySym) };
    report.variants[v.key] = out;
  }
  report.finishedAt = Date.now();
  return report;
}

// ------------------------------------------------------------
// TABLERO DIARIO (sistema principal: canal 55/20, solo compras, stop 2.5 ATR; rapido 20/10 en oro y US500)
// ------------------------------------------------------------
function dateStr(t) { return new Date(t).toISOString().slice(0, 10); }

// Los campos del 55/20 conservan nombre y formato de v2. v3 agrega swapR50, filtroSwap y operable.
function boardFor(c, spreadPrice, decimals, params, swapPerDay) {
  const P = params || BOARD_PARAMS;
  const n = c.length;
  const last = c[n - 1];
  const atr = atrSeries(c, ATR_N)[n - 1];
  const sim = simulate(c, P, spreadPrice, swapPerDay);
  const round = v => (v == null || !isFinite(v)) ? null : +v.toFixed(decimals != null ? decimals : 2);
  const levelEntrada = highestHigh(c, n - P.entryN, n - 1); // el cierre de mañana debe superar este maximo de N dias
  const levelSalida = lowestLow(c, n - P.exitN, n - 1);     // el cierre de mañana bajo este minimo de M dias => salir
  const stopSugerido = atr != null ? last.close - STOP_ATR * atr : null;
  const lastTrade = sim.trades.length ? sim.trades[sim.trades.length - 1] : null;
  let evento = null;
  if (sim.pendEntry) evento = 'ENTRADA';
  else if (sim.pendExit) evento = 'SALIDA';
  else if (lastTrade && lastTrade.exitTime === last.time && lastTrade.reason === 'stop') evento = 'STOP';
  // Costo de swap de SWAP_DIAS_REF dias medido en R con el riesgo actual (2.5 ATR).
  const riskNow = atr != null ? STOP_ATR * atr : null;
  const swapR50 = (typeof swapPerDay === 'number' && isFinite(swapPerDay) && riskNow) ? +((swapPerDay * SWAP_DIAS_REF) / riskNow).toFixed(3) : null;
  const filtroSwap = swapR50 == null ? 'sin dato' : (swapR50 <= SWAP_MAX_R ? 'ok' : 'bloquea');
  return {
    fecha: dateStr(last.time), barTime: last.time, cierre: round(last.close), atr20: round(atr),
    entradaSiCierraSobre: round(levelEntrada), salidaSiCierraBajo: round(levelSalida),
    stopSugerido: round(stopSugerido), stopDistanciaPct: (atr != null && last.close) ? +((STOP_ATR * atr / last.close) * 100).toFixed(1) : null,
    estadoSistema: sim.openPos ? 'comprado' : 'fuera',
    posicionSistema: sim.openPos ? { desde: dateStr(sim.openPos.entryTime), entrada: round(sim.openPos.entry), stopInicial: round(sim.openPos.stop) } : null,
    evento,
    swapR50, filtroSwap, operable: filtroSwap !== 'bloquea'
  };
}


async function runBoard(deps) {
  const board = {
    version: 2, generatedAt: Date.now(), engineVersion: deps.engineVersion,
    sistema: 'Canal 55/20, solo compras, stop 2.5 x ATR(20)',
    sistemaRapido: 'Canal 20/10, solo compras, stop 2.5 x ATR(20) (solo XAUUSD y US500, campo rapido20_10)',
    reglas: { topeRiesgoAbiertoPct: TOPE_RIESGO_ABIERTO_PCT, swapMaxR: SWAP_MAX_R, swapDiasRef: SWAP_DIAS_REF, cupoCriptoRelativo: CUPO_CRIPTO_REL },
    symbols: {}, notes: []
  };
  const symbols = deps.symbols || [];
  for (let i = 0; i < symbols.length; i++) {
    const sym = symbols[i];
    if (deps.shouldAbort && deps.shouldAbort()) throw new Error('abortado (proveedor en cooldown)');
    let candles = null;
    try { candles = await deps.fetchD1(sym); } catch (e) { board.notes.push(`${sym}: ${e.message}`); }
    if (candles && candles.length) {
      const todayStart = Math.floor(Date.now() / DAY_MS) * DAY_MS;
      candles = candles.filter(c => c.time < todayStart); // solo velas cerradas
      candles = sinFinDeSemana(sym, candles, board.notes);
    }
    if (!candles || candles.length < 120) {
      board.notes.push(`${sym}: pocas velas diarias (${candles ? candles.length : 0}), se omite.`);
    } else {
      const a = deps.assets && deps.assets[sym];
      const pips = deps.spreadPips && deps.spreadPips[sym];
      const spreadPrice = a && pips ? pips * (a.pipSize || 0) : 0;
      const dec = a ? a.decimals : 2;
      const sw = swapDia(deps, sym);
      const entry = boardFor(candles, spreadPrice, dec, BOARD_PARAMS, sw);
      if (FOCUS_SYMBOLS.indexOf(sym) >= 0) entry.rapido20_10 = boardFor(candles, spreadPrice, dec, FAST_PARAMS, sw);
      board.symbols[sym] = entry;
    }
    if (i < symbols.length - 1 && deps.sleep) await deps.sleep(12000);
  }
  // Riesgo relativo por activo. BTC y ETH son la misma apuesta: comparten un unico cupo (CUPO_CRIPTO_REL).
  const criptoActivas = CRYPTO_SYMBOLS.filter(s => {
    const b = board.symbols[s];
    return b && (b.estadoSistema === 'comprado' || b.evento === 'ENTRADA') && b.filtroSwap !== 'bloquea';
  });
  Object.keys(board.symbols).forEach(sym => {
    const base = RIESGO_REL[sym] != null ? RIESGO_REL[sym] : 1;
    board.symbols[sym].riesgoRelativo = CRYPTO_SYMBOLS.indexOf(sym) >= 0
      ? +(Math.min(base, CUPO_CRIPTO_REL) / Math.max(1, criptoActivas.length)).toFixed(2)
      : base;
  });
  return board;
}

module.exports = { run, runBoard, boardFor, simulate, stats, VARIANTS, sinFinDeSemana };
