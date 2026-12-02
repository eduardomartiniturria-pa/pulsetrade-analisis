'use strict';
// ============================================================
// crypto-channels.js v1.0 (1/12/2026) — Canales de ruptura en BTCUSD y ETHUSD, compra y venta.
// ============================================================
// Por que existe: las 4 estrategias de la app (Kill Zone NY, Supply and Demand, Session Breakout VWAP, London Open Retest)
// pierden en cripto en el backtest externo (velas Binance ene-2025 a nov-2026, spread descontado). Lo que si dio ganancia,
// y se mantuvo en las dos mitades del periodo y con el doble de spread, son canales de ruptura (Donchian) comprando y vendiendo:
//   BTCUSD: velas de 1 hora, entra si cierra sobre el maximo de 55 velas (o bajo el minimo de 55), sale si cierra al otro lado del canal de 20, stop 2 ATR.
//   ETHUSD: velas de 4 horas, canal 20/10, mismo stop.
// Es un modulo APARTE del flujo de senales intradia: no toca estrategias, SL/TP, umbrales ni el historial de oro/US500.
// Mismo mecanismo que el tablero de tendencia diaria: calcula, guarda su propio estado, avisa por push y se muestra en el panel;
// la operacion la carga el usuario a mano en MT5.
//
// Reglas (identicas a las del backtest, ver bt.py):
//  - Solo velas CERRADAS. Canal de entrada: maximo/minimo de las N velas anteriores a la vela que cierra (sin incluirla).
//  - Sin posicion: cierre > maximo(N) => COMPRA; cierre < minimo(N) => VENTA (si cumple la compuerta de costo: spread <= 25% del stop).
//  - Con posicion: primero se revisa el stop (toca el extremo de la vela); si no, la salida por canal (COMPRA: cierra bajo el minimo de M; VENTA: cierra sobre el maximo de M).
//  - Tras una salida o un stop no se abre otra posicion en la misma vela.
//  - Entrada y salida se toman al CIERRE de la vela que da la senal (en cripto 24/7 la apertura siguiente es practicamente ese precio).
//  - Stop = entrada -/+ 2 x ATR(20, Wilder) de la vela de la senal. Resultado en R neto de spread estimado.
// Estado: todo lo que hace falta para seguir esta posicion vive en el objeto `st` de cada simbolo (se guarda en localStorage -> Supabase).
// Ningun dato garantiza rentabilidad futura: el backtest cubre solo ~2 anos y se eligieron las mejores variantes de 8 probadas.

const HOUR = 3600000;

// spread: USD por unidad, mismo orden de magnitud que TREND_EXTRA_SPREAD_PIPS de engine.js (BTC ~30, ETH ~1.5). Ajustar con el real de la cuenta.
const SYSTEMS = {
  BTCUSD: { name: 'BTC/USD', label: 'Canal 1h 55/20', hours: 1, nIn: 55, nOut: 20, stopAtr: 2, atrN: 20, spread: 30,  decimals: 2 },
  ETHUSD: { name: 'ETH/USD', label: 'Canal 4h 20/10', hours: 4, nIn: 20, nOut: 10, stopAtr: 2, atrN: 20, spread: 1.5, decimals: 2 }
};
const COST_GATE = 0.25;        // misma compuerta que la app: se descarta si el spread supera el 25% del stop
const MIN_BARS_WARMUP = 30;    // velas minimas para que el ATR ya haya convergido
const MAX_TRADES_KEPT = 300;

// Velas de 1h (cronologicas, con la ultima posiblemente en formacion) -> velas del marco del sistema.
// Con hours=4 se arman velas de 4h alineadas a 00/04/08/12/16/20 UTC (igual que el backtest); se descarta un primer bloque incompleto.
function aggregateBars(hourly, hours, nowMs) {
  const tfMs = hours * HOUR;
  if (hours === 1) {
    return hourly.map(c => ({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close, closed: c.time + tfMs <= nowMs }));
  }
  const out = [];
  let cur = null;
  for (const c of hourly) {
    const b = Math.floor(c.time / tfMs) * tfMs;
    if (!cur || cur.time !== b) {
      if (cur) out.push(cur);
      cur = { time: b, open: c.open, high: c.high, low: c.low, close: c.close, firstHour: c.time, lastHour: c.time };
    } else {
      cur.high = Math.max(cur.high, c.high); cur.low = Math.min(cur.low, c.low); cur.close = c.close; cur.lastHour = c.time;
    }
  }
  if (cur) out.push(cur);
  return out
    .filter(b => b.firstHour === b.time)                                  // bloque que empieza a mitad: se descarta
    .map(b => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close,
                 closed: b.time + tfMs <= nowMs && b.lastHour === b.time + tfMs - HOUR }));
}

// ATR de Wilder (igual a ewm(alpha=1/n, adjust=False) del backtest) y canales (maximo/minimo de las N velas ANTERIORES).
function indicators(bars, cfg) {
  const n = bars.length;
  const atr = new Array(n).fill(null), hiIn = new Array(n).fill(null), loIn = new Array(n).fill(null), hiOut = new Array(n).fill(null), loOut = new Array(n).fill(null);
  let a = null;
  for (let i = 0; i < n; i++) {
    const b = bars[i];
    const tr = i === 0 ? b.high - b.low : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close));
    a = a === null ? tr : a + (tr - a) / cfg.atrN;
    atr[i] = a;
    if (i >= cfg.nIn)  { let h = -Infinity, l = Infinity; for (let k = i - cfg.nIn;  k < i; k++) { if (bars[k].high > h) h = bars[k].high; if (bars[k].low < l) l = bars[k].low; } hiIn[i] = h;  loIn[i] = l; }
    if (i >= cfg.nOut) { let h = -Infinity, l = Infinity; for (let k = i - cfg.nOut; k < i; k++) { if (bars[k].high > h) h = bars[k].high; if (bars[k].low < l) l = bars[k].low; } hiOut[i] = h; loOut[i] = l; }
  }
  return { atr, hiIn, loIn, hiOut, loOut };
}

// Niveles para la PROXIMA vela (incluyen la ultima vela cerrada): lo que se muestra en el panel.
function nextLevels(closed, cfg) {
  const n = closed.length;
  if (n < Math.max(cfg.nIn, cfg.nOut) + 1) return null;
  const rng = (m) => { let h = -Infinity, l = Infinity; for (let k = n - m; k < n; k++) { if (closed[k].high > h) h = closed[k].high; if (closed[k].low < l) l = closed[k].low; } return { h, l }; };
  const ind = indicators(closed, cfg);
  const i = rng(cfg.nIn), o = rng(cfg.nOut);
  return { entryLongAbove: i.h, entryShortBelow: i.l, exitLongBelow: o.l, exitShortAbove: o.h, atr: ind.atr[n - 1], lastClose: closed[n - 1].close, lastBarTime: closed[n - 1].time };
}

function closeTrade(sym, cfg, st, exitPrice, exitTime, reason) {
  const p = st.pos;
  const gross = p.side * (exitPrice - p.entry) / p.risk;
  const net = gross - cfg.spread / p.risk;
  const trade = {
    symbol: sym, side: p.side === 1 ? 'long' : 'short', entryTime: p.entryTime, exitTime, entry: p.entry, exit: exitPrice, stop: p.stop,
    reason, rGross: +gross.toFixed(3), r: +net.toFixed(3), riskPct: p.riskPct != null ? p.riskPct : null
  };
  st.pos = null;
  return trade;
}

// Procesa un simbolo. `hourly` = velas de 1h cronologicas (la ultima puede estar en formacion). Muta `st`. Devuelve { events, trades }.
// ctx.allowSide(side) -> false para no abrir esa direccion (ej. VENTA con la tendencia diaria comprada). ctx.pushWindowMs: frescura maxima de un aviso.
function processSymbol(sym, st, hourly, nowMs, ctx) {
  const cfg = SYSTEMS[sym];
  const tfMs = cfg.hours * HOUR;
  const events = [], trades = [];
  const bars = aggregateBars(hourly, cfg.hours, nowMs);
  const closed = bars.filter(b => b.closed);
  const forming = bars.length && !bars[bars.length - 1].closed ? bars[bars.length - 1] : null;
  if (closed.length < Math.max(cfg.nIn, MIN_BARS_WARMUP) + 2) { st.status = 'pocas velas (' + closed.length + ')'; return { events, trades }; }
  const ind = indicators(closed, cfg);
  const freshMs = (ctx && ctx.pushWindowMs) || Math.min(1.5 * tfMs, 2 * HOUR);
  const allow = (ctx && ctx.allowSide) || (() => true);

  if (st.lastBarTime == null) {
    // Primera vez: no se reconstruye el pasado (no se avisan entradas viejas). Se empieza a seguir desde la ultima vela cerrada.
    st.lastBarTime = closed[closed.length - 1].time;
    st.pos = null;
    st.startedAt = nowMs;
  } else {
    for (let i = 0; i < closed.length; i++) {
      const b = closed[i];
      if (b.time <= st.lastBarTime) continue;
      const barEnd = b.time + tfMs;
      const fresh = nowMs - barEnd <= freshMs;
      let didExit = false;
      if (st.pos) {
        const p = st.pos;
        if ((p.side === 1 && b.low <= p.stop) || (p.side === -1 && b.high >= p.stop)) {
          const t = closeTrade(sym, cfg, st, p.stop, barEnd, 'stop'); trades.push(t);
          events.push({ type: 'STOP', side: t.side, barTime: b.time, price: p.stop, trade: t, fresh });
          didExit = true;
        } else if ((p.side === 1 && ind.loOut[i] != null && b.close < ind.loOut[i]) || (p.side === -1 && ind.hiOut[i] != null && b.close > ind.hiOut[i])) {
          const t = closeTrade(sym, cfg, st, b.close, barEnd, 'channel'); trades.push(t);
          events.push({ type: 'SALIDA', side: t.side, barTime: b.time, price: b.close, level: p.side === 1 ? ind.loOut[i] : ind.hiOut[i], trade: t, fresh });
          didExit = true;
        }
      }
      if (!st.pos && !didExit && st.skipEntryBar !== b.time && i >= Math.max(cfg.nIn, MIN_BARS_WARMUP) && ind.hiIn[i] != null) {
        const side = b.close > ind.hiIn[i] ? 1 : (b.close < ind.loIn[i] ? -1 : 0);
        if (side && allow(side === 1 ? 'long' : 'short')) {
          const risk = cfg.stopAtr * ind.atr[i];
          if (cfg.spread <= COST_GATE * risk) {
            st.pos = { side, entryTime: barEnd, signalBar: b.time, entry: b.close, stop: b.close - side * risk, risk, atr: ind.atr[i], riskPct: null };
            events.push({ type: 'ENTRADA', side: side === 1 ? 'long' : 'short', barTime: b.time, price: b.close, stop: st.pos.stop, risk, atr: ind.atr[i],
                          level: side === 1 ? ind.hiIn[i] : ind.loIn[i], exitLevel: side === 1 ? ind.loOut[i] : ind.hiOut[i], fresh });
          } else {
            events.push({ type: 'DESCARTADA', side: side === 1 ? 'long' : 'short', barTime: b.time, reason: 'spread', fresh: false });
          }
        }
      }
      st.lastBarTime = b.time;
    }
  }

  // Stop en la vela en formacion: avisa apenas se toca, sin esperar al cierre. La vela queda marcada para no abrir otra posicion en ella.
  if (st.pos && forming && forming.time > st.lastBarTime) {
    const p = st.pos;
    if ((p.side === 1 && forming.low <= p.stop) || (p.side === -1 && forming.high >= p.stop)) {
      const t = closeTrade(sym, cfg, st, p.stop, nowMs, 'stop'); trades.push(t);
      events.push({ type: 'STOP', side: t.side, barTime: forming.time, price: p.stop, trade: t, fresh: true });
      st.skipEntryBar = forming.time;
    }
  }
  if (st.skipEntryBar != null && st.skipEntryBar < st.lastBarTime) st.skipEntryBar = null;

  const last = hourly[hourly.length - 1];
  st.lastPrice = last.close; st.lastPriceTime = last.time; st.lastPriceAt = nowMs;
  st.levels = nextLevels(closed, cfg);
  st.status = 'ok';
  return { events, trades };
}

function summarize(trades) {
  const n = trades.length;
  const wins = trades.filter(t => t.r > 0).length;
  const totalR = +trades.reduce((s, t) => s + t.r, 0).toFixed(2);
  return { n, wins, losses: n - wins, winRate: n ? +((wins / n) * 100).toFixed(1) : null, totalR, avgR: n ? +(totalR / n).toFixed(3) : null };
}

module.exports = { SYSTEMS, COST_GATE, MAX_TRADES_KEPT, aggregateBars, indicators, nextLevels, processSymbol, summarize };
