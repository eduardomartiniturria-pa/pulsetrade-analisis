'use strict';
// ============================================================
// pullback-daily.js v1.0 (2/12/2026) — Pullback diario COMPRANDO en US500 y XAUUSD (reemplaza a las intradia apagadas).
// ============================================================
// Por que existe: kill_zone_ny salio de US500 (-0,32R en 19 operaciones) y session_breakout_vwap salio de XAUUSD (-0,10R en 66).
// Pedido del usuario (2/12): lo que se saca se reemplaza con algo de evidencia real, no se deja el hueco. Se probaron las ideas con datos
// propios y publicos ANTES de escribir una linea (velas diarias, spread y deslizamiento 0,03% por operacion, stop 2 ATR, sin mirar el futuro):
//   S&P 500 (arch, 1999-2018, 416 operaciones, ~21 por año): comprar tras un cierre debil (IBS < 0,2 o RSI(2) < 10) con el cierre sobre la media de 200 dias;
//     +0,07R / +0,07R / +0,10R por operacion en los tres tramos (1999-2007, 2008-2012, 2013-2018), factor de ganancia 1,38 / 1,38 / 1,51. Aciertos ~69%.
//   Oro (MT4, 2004-2025, 142 operaciones, ~6,5 por año): comprar con RSI(2) < 10 sobre la media de 200 dias, sale sobre la media de 5 dias;
//     +0,18R (2004-2011), -0,03R (2012-2018, mercado bajista, 32 operaciones), +0,06R (2019-2025). Mas debil y dependiente del regimen: por eso corre a
//     riesgo reducido y con revision a las 60 operaciones. En oro el IBS NO funciona (+0,00% en 2004-2011 y -0,05% en 2012-2018) y las VENTAS pierden: no se usan.
// Honestidad: el edge es chico (R por operacion bajo, muchas ganadas chicas y pocas perdidas grandes) y son compras en activos que subieron mucho.
// Ningun dato garantiza rentabilidad futura. Es un modulo APARTE (no toca estrategias intradia, SL/TP, umbrales ni el historial de oro/US500).
//
// Mecanica (identica al backtest, barra por barra con velas diarias CERRADAS):
//  - Señal al CIERRE de la vela i: sin posicion, setup cumplido y cierre > SMA200 => ENTRADA (aviso). Spread <= 25% del stop o se descarta.
//  - La entrada se toma a la APERTURA de la vela i+1; stop = entrada - 2 x ATR(14, Wilder) de la vela de la señal.
//  - Con posicion: si el minimo de la vela toca el stop => STOP (a precio de stop, o a la apertura si abrio por debajo). Si no, y la vela cumple la
//    condicion de salida (US500: IBS > 0,8; oro: cierre sobre SMA5) o ya pasaron 10 velas => SALIDA (se ejecuta a la apertura de la vela siguiente).
//  - Tras una salida a mercado se puede evaluar una nueva señal en la vela donde se ejecuto; tras un stop, recien en la siguiente.
//  - R neto = (salida - entrada - spread) / (2 x ATR).
// Estado: vive en el objeto `st` de cada simbolo (se guarda en localStorage -> Supabase). Sin dependencias.

const DAY = 86400000;

const SYSTEMS = {
  US500: {
    name: 'US500', label: 'Pullback diario IBS/RSI(2)', setup: 'ibs_rsi2', smaN: 200, exitKind: 'ibs', exitIbs: 0.8,
    stopAtr: 2, atrN: 14, maxHold: 10, spread: 0.6, decimals: 2, riskPct: 0.5,
    entryText: 'a la apertura de Nueva York de mañana (9:30)', exitText: 'a la apertura de Nueva York de mañana (9:30)'
  },
  XAUUSD: {
    name: 'XAU/USD', label: 'Pullback diario RSI(2)', setup: 'rsi2', smaN: 200, exitKind: 'sma5',
    stopAtr: 2, atrN: 14, maxHold: 10, spread: 0.35, decimals: 2, riskPct: 0.5,
    entryText: 'apenas abra el mercado del oro (si ya está abierto, ahora)', exitText: 'apenas abra el mercado del oro (si ya está abierto, ahora)'
  }
};
const COST_GATE = 0.25;          // misma compuerta que la app: se descarta si el spread supera el 25% del stop
const MAX_TRADES_KEPT = 300;
const MIN_BARS = 230;            // SMA200 + margen para que RSI y ATR ya hayan convergido
const FRESH_MS = 20 * 3600000;   // un aviso de una vela de hace mas de 20 h se procesa en silencio (ej. reinicio largo)

// Velas diarias (cronologicas; la ultima puede estar en formacion) -> velas CERRADAS sin fin de semana.
// Una vela diaria del proveedor lleva la fecha 00:00 UTC; esta cerrada cuando paso un dia completo (+ margen de 5 min para que el proveedor la publique).
function closedDaily(candles, nowMs) {
  return candles
    .filter(c => { const d = new Date(c.time).getUTCDay(); return d !== 0 && d !== 6; })   // oro y US500 no tienen dia en fin de semana: vela fantasma
    .filter(c => c.time + DAY + 5 * 60000 <= nowMs)
    .map(c => ({ time: c.time, open: +c.open, high: +c.high, low: +c.low, close: +c.close }));
}

// Indicadores iguales a los del backtest: IBS, RSI Wilder (semilla = media de los primeros p cambios), SMA, ATR Wilder (semilla = media de los primeros n TR).
function indicators(bars, cfg) {
  const n = bars.length;
  const ibs = new Array(n).fill(null), rsi2 = new Array(n).fill(null), sma = new Array(n).fill(null), sma5 = new Array(n).fill(null), atr = new Array(n).fill(null);
  const p = 2;
  let au = 0, ad = 0;
  const tr = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const b = bars[i];
    const rg = b.high - b.low;
    ibs[i] = rg === 0 ? 0.5 : (b.close - b.low) / rg;
    tr[i] = i === 0 ? b.high - b.low : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close));
    // RSI(2)
    if (i === 0) { rsi2[i] = 50; }
    else {
      const dl = b.close - bars[i - 1].close, up = dl > 0 ? dl : 0, dn = dl < 0 ? -dl : 0;
      if (i < p) { rsi2[i] = 50; }
      else if (i === p) {
        let su = 0, sd = 0;
        for (let k = 1; k <= p; k++) { const d2 = bars[k].close - bars[k - 1].close; su += d2 > 0 ? d2 : 0; sd += d2 < 0 ? -d2 : 0; }
        au = su / p; ad = sd / p;
        rsi2[i] = 100 - 100 / (1 + au / (ad === 0 ? 1e-12 : ad));
      } else {
        au = (au * (p - 1) + up) / p; ad = (ad * (p - 1) + dn) / p;
        rsi2[i] = 100 - 100 / (1 + au / (ad === 0 ? 1e-12 : ad));
      }
    }
    if (i >= cfg.smaN - 1) { let s = 0; for (let k = i - cfg.smaN + 1; k <= i; k++) s += bars[k].close; sma[i] = s / cfg.smaN; }
    if (i >= 4) { let s = 0; for (let k = i - 4; k <= i; k++) s += bars[k].close; sma5[i] = s / 5; }
    if (i === cfg.atrN) { let s = 0; for (let k = 1; k <= cfg.atrN; k++) s += tr[k]; atr[i] = s / cfg.atrN; }
    else if (i > cfg.atrN) atr[i] = (atr[i - 1] * (cfg.atrN - 1) + tr[i]) / cfg.atrN;
  }
  return { ibs, rsi2, sma, sma5, atr };
}

function setupMet(cfg, ind, i, close) {
  if (ind.sma[i] == null || ind.atr[i] == null || !(close > ind.sma[i])) return null;
  if (cfg.setup === 'ibs_rsi2') {
    if (ind.ibs[i] < 0.2) return { by: 'ibs', ibs: ind.ibs[i], rsi2: ind.rsi2[i] };
    if (ind.rsi2[i] < 10) return { by: 'rsi2', ibs: ind.ibs[i], rsi2: ind.rsi2[i] };
    return null;
  }
  if (ind.rsi2[i] < 10) return { by: 'rsi2', ibs: ind.ibs[i], rsi2: ind.rsi2[i] };
  return null;
}
function exitMet(cfg, ind, i, close) {
  if (cfg.exitKind === 'ibs') return ind.ibs[i] > cfg.exitIbs;
  return ind.sma5[i] != null && close > ind.sma5[i];
}

function closeTrade(sym, cfg, st, exitPrice, exitTime, reason) {
  const p = st.pos;
  const gross = (exitPrice - p.entry) / p.risk;
  const net = gross - cfg.spread / p.risk;
  const trade = {
    symbol: sym, side: 'long', entryTime: p.entryTime, exitTime, entry: p.entry, exit: exitPrice, stop: p.stop, reason,
    rGross: +gross.toFixed(3), r: +net.toFixed(3), riskPct: p.riskPct != null ? p.riskPct : null, bars: p.barsHeld
  };
  st.pos = null;
  return trade;
}

// Procesa un simbolo. `daily` = velas diarias del proveedor (cronologicas, la ultima posiblemente en formacion). Muta `st`. Devuelve { events, trades }.
// ctx.riskHeadroomPct() -> % de riesgo que todavia cabe bajo el tope total de la app (si es < 0,1 la entrada se descarta). ctx.nowMs opcional para pruebas.
function processSymbol(sym, st, daily, nowMs, ctx) {
  const cfg = SYSTEMS[sym];
  const events = [], trades = [];
  const closed = closedDaily(daily, nowMs);
  if (closed.length < MIN_BARS) { st.status = 'pocas velas (' + closed.length + ')'; return { events, trades }; }
  const ind = indicators(closed, cfg);

  if (st.lastBarTime == null) {
    // Primera vez: se empieza a seguir desde la penultima vela cerrada, asi la ultima se evalua como nueva (no se reconstruye el pasado ni se avisan entradas viejas).
    st.lastBarTime = closed[closed.length - 2].time;
    st.pos = null; st.pending = null; st.exitPending = null;
    st.startedAt = nowMs;
  }
  for (let i = 0; i < closed.length; i++) {
    const b = closed[i];
    if (b.time <= st.lastBarTime) continue;
    const barEnd = b.time + DAY;
    const fresh = nowMs - barEnd <= FRESH_MS;
    let didStop = false;

    // 1) salida a mercado señalada en la vela anterior: se ejecuta a la apertura de esta vela
    if (st.exitPending && st.pos) {
      const t = closeTrade(sym, cfg, st, b.open, b.time, st.exitPending.reason);
      trades.push(t);
      st.exitPending = null;
    }
    // 2) entrada señalada en la vela anterior: se toma a la apertura de esta vela
    if (st.pending && !st.pos) {
      const risk = cfg.stopAtr * st.pending.atr;
      st.pos = { side: 1, entryTime: b.time, signalBar: st.pending.signalBar, entry: b.open, stop: b.open - risk, risk, atr: st.pending.atr, barsHeld: 0, riskPct: st.pending.riskPct != null ? st.pending.riskPct : cfg.riskPct };
      st.pending = null;
    } else if (st.pos && !st.exitPending) {
      st.pos.barsHeld++;
    }
    // 3) con posicion: stop primero; si no, condicion de salida
    if (st.pos) {
      const p = st.pos;
      if (b.low <= p.stop) {
        const px = Math.min(p.stop, b.open);
        const t = closeTrade(sym, cfg, st, px, barEnd, 'stop'); trades.push(t);
        events.push({ type: 'STOP', side: 'long', barTime: b.time, price: px, trade: t, fresh });
        didStop = true;
      } else if (exitMet(cfg, ind, i, b.close) || p.barsHeld >= cfg.maxHold) {
        const reason = p.barsHeld >= cfg.maxHold && !exitMet(cfg, ind, i, b.close) ? 'tiempo' : (cfg.exitKind === 'ibs' ? 'ibs' : 'sma5');
        st.exitPending = { reason, barTime: b.time };
        events.push({ type: 'SALIDA', side: 'long', barTime: b.time, price: b.close, reason, bars: p.barsHeld, ibs: ind.ibs[i], sma5: ind.sma5[i], fresh });
      }
    }
    // 4) sin nada abierto ni pendiente: ¿hay señal de entrada al cierre de esta vela?
    if (!st.pos && !st.pending && !st.exitPending && !didStop) {
      const s = setupMet(cfg, ind, i, b.close);
      if (s) {
        const risk = cfg.stopAtr * ind.atr[i];
        const headroom = ctx && ctx.riskHeadroomPct ? ctx.riskHeadroomPct() : cfg.riskPct;
        if (!(cfg.spread <= COST_GATE * risk)) {
          events.push({ type: 'DESCARTADA', side: 'long', barTime: b.time, reason: 'spread', fresh: false });
        } else if (headroom < 0.1) {
          events.push({ type: 'DESCARTADA', side: 'long', barTime: b.time, reason: 'tope de riesgo abierto total', fresh: false });
        } else {
          const riskPct = +Math.min(cfg.riskPct, headroom).toFixed(2);
          st.pending = { signalBar: b.time, atr: ind.atr[i], riskPct, close: b.close, by: s.by };
          events.push({ type: 'ENTRADA', side: 'long', barTime: b.time, price: b.close, stop: b.close - risk, risk, atr: ind.atr[i], by: s.by,
                        ibs: s.ibs, rsi2: s.rsi2, sma: ind.sma[i], sma5: ind.sma5[i], riskPct, fresh });
        }
      }
    }
    st.lastBarTime = b.time;
  }
  const last = closed[closed.length - 1];
  st.lastClose = last.close; st.lastCloseTime = last.time;
  st.indicators = { ibs: ind.ibs[closed.length - 1], rsi2: ind.rsi2[closed.length - 1], sma200: ind.sma[closed.length - 1], sma5: ind.sma5[closed.length - 1], atr: ind.atr[closed.length - 1] };
  st.status = 'ok';
  return { events, trades };
}

function summarize(trades) {
  const n = trades.length;
  const wins = trades.filter(t => t.r > 0).length;
  const totalR = +trades.reduce((s, t) => s + t.r, 0).toFixed(2);
  return { n, wins, losses: n - wins, winRate: n ? +((wins / n) * 100).toFixed(1) : null, totalR, avgR: n ? +(totalR / n).toFixed(3) : null };
}

module.exports = { SYSTEMS, COST_GATE, MAX_TRADES_KEPT, MIN_BARS, closedDaily, indicators, processSymbol, summarize };
