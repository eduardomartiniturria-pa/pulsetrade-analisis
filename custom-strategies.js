// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.26 (7/12, kill_zone_ny en oro: solo VENTAS)
// ============================================================
// Cambios v4.26 (7/12): unico cambio funcional, en evaluateAll. kill_zone_ny en XAUUSD solo emite VENTAS (las compras se descartan).
//  Motivo (backtest del 7/12, ~20 meses de oro, mismo codigo en vivo y en el reporte): compras 25 operaciones, 4 ganadas / 18 perdidas / 3 vencidas, -0,41R por operacion, -10,32R, PF 0,46; ventas 17 operaciones, +0,08R, +1,39R, PF 1,17. Todo el resultado negativo del oro (-8,93R) sale de las compras. Coherente con el oro bajo su media de 200 dias (cierre 3.784 contra SMA200 4.333).
//  Muestra chica en ventas (17): se revisa cuando haya 40+ ventas en el backtest. Revertir: dejar KILL_ZONE_NY_ONLY_SHORT_SYMBOLS = [].
//  No toca detectKillZoneNY, SL/TP, horarios ni otras estrategias.
// Cambios v4.25 (28/11): unico cambio funcional, en detectSessionBreakoutVwap (Modo A, breakout).
// Diagnostico: el Modo A comparaba cada vela contra el maximo/minimo de las 10 velas anteriores. En un tirón
// sostenido, CADA vela que cierra mas arriba rompe de nuevo ese maximo movil, asi que la estrategia reentraba
// vela tras vela en el mismo movimiento (observado en vivo: 5 señales en la misma direccion apenas cerraba la
// anterior) y las entradas tardias llevan el stop lejos de la estructura y el objetivo +1R lejos del precio.
// Regla nueva (SBV_FIRST_BREAKOUT_ONLY = true): si en las SBV_FIRST_BREAKOUT_LOOKBACK velas anteriores (6 = 1,5 h
// en M15) alguna ya habia roto su propio rango de 10 velas en la misma direccion (y del lado correcto del VWAP),
// el movimiento ya empezó: no hay señal, y tampoco se evalua el Modo B en esa vela (no se convierte una
// continuacion descartada en una operacion contraria). Sin cambios en rango, VWAP, SL, objetivo ni Modo B.
// Para volver a la conducta anterior: SBV_FIRST_BREAKOUT_ONLY = false (o withBacktestFlags({sbvFirstBreakout:false}, fn)).
// ============================================================
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.24 (6/11, soporte para backtest; sin cambios de logica)
// ============================================================
// Cambios v4.24 (6/11): dos cambios de infraestructura, ninguno altera lo que decide una estrategia.
//  1) getLondonTimeParts / getNYTimeParts / getCordobaTimeParts pasan a makeTimePartsFn(): el Intl.DateTimeFormat
//     se crea una sola vez por zona (antes se creaba en cada llamada, miles de veces por ciclo) y los resultados
//     por timestamp se guardan en un cache acotado. Mismo resultado (verificado sobre ~30.000 timestamps en las 3
//     zonas, incluidos los cambios de horario de verano): evaluateAll pasa de ~13 ms a ~0,3 ms por ventana.
//  2) KZ_RETEST_ENTRY_ENABLED y SBV_BREAKOUT_EXIT_R pasan de const a let, y se exporta withBacktestFlags(flags, fn):
//     cambia esos dos flags SOLO durante la ejecucion sincrona de fn y los restaura siempre (finally). Lo usa
//     backtest-report.js para comparar, sobre los mismos datos, el codigo actual contra el anterior. El motor en
//     vivo nunca queda con un flag cambiado porque fn es sincronica (no cede el control mientras dura).
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.23 (5/11, estrategia nueva: london_open_retest)
// ============================================================
// Cambios v4.23 (5/11): estrategia NUEVA 'london_open_retest' (Apertura de Londres) para EURUSD, GBPUSD y XAUUSD.
// Motivo: el plan de rentabilidad dejo la app con 3 estrategias y casi todo el flujo en dos setups (supply_demand
// casi no dispara: 1 operacion en vivo). El propio codigo ya documentaba (decision del 5/10) que en forex el edge
// de la ruptura de apertura esta en Londres y no en Nueva York; kill_zone_ny se saco de forex por eso. Esta
// estrategia llena ese hueco con la MISMA mecanica corregida en la v4.22 (entrada en el retesteo, no a mercado).
// Decisiones de diseno (criterio de trader, sin datos propios todavia):
//  - Rango de apertura = 8:00-8:30 hora de Londres (2 velas M15; con 15 min el rango es ruido). Se calcula en
//    Europe/London, asi sigue el horario de verano britanico sin offsets fijos. Si el rango mide mas de
//    LO_MAX_RANGE_ATR (3) x ATR, el movimiento del dia ya ocurrio y no se opera.
//  - Ruptura valida: la primera vela que cierra fuera del rango, abre antes de las 9:30 Londres, y pasa los
//    filtros: no va contra la tendencia H1 (getH1Bias), cierra del lado correcto del VWAP anclado a las 8:00
//    de Londres (no al dia de NY, que arrancaria 3 h antes de la apertura) y tiene cuerpo real (>= 0.6 ATR y
//    >= 0.6 del rango de la vela).
//  - Entrada y SL: igual que kill_zone_ny v4.22 (retesteo del nivel, ruptura falsa si cierra dentro del rango,
//    SL pasado el nivel/mecha + 0.35 ATR, riesgo entre 0.5 y 1.5 ATR).
//  - Objetivo UNICO en 1.5R (tp2 = null, cierra todo): con retesteo y stop corto el 1.5R es alcanzable y la
//    app no paga solo en un TP2 lejano.
//  - Convive con session_breakout_vwap (que tambien opera la mañana de Londres): el tope de exposicion de
//    engine.js (max 1 abierta por simbolo y direccion) evita duplicar la misma apuesta.
//  - Para apagarla: LONDON_OPEN_RETEST_ENABLED = false en este archivo Y sacar 'london_open_retest' de
//    CONFIG.ENABLED_STRATEGIES en engine.js (assertStrategyFlagsSync exige que coincidan).
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.22 (5/11, kill_zone_ny: entrada en el retesteo del nivel roto)
// ============================================================
// Cambios v4.22 (5/11): unico cambio, en detectKillZoneNY. La entrada pasa de "a mercado en el cierre de la
// vela de ruptura" a "en el retesteo del nivel roto". Diagnostico (datos del 4/11, 37 operaciones en vivo,
// 12G/25P, -5.24R): solo 3 de 10 operaciones medidas llegaron a +1R. Causa estructural: se entraba al final del
// tirón (caso XAUUSD del 27/10: entrada ~85 pips por encima del nivel roto, SL de 247 pips), asi que el SL
// quedaba lejos (punto medio del rango) y los objetivos (1.5R/2R) quedaban a cientos de pips: el precio tenia que
// recorrer mucho mas para dar lo mismo, y cualquier rebote lo sacaba. Ademas, entrar en la vela de ruptura no
// filtra las rupturas falsas.
//  Regla nueva (KZ_RETEST_ENTRY_ENABLED = true):
//   1) La ruptura valida es la misma de siempre (cierre fuera del rango 9:30-9:45 NY, filtros H1, VWAP, cuerpo
//      minimo y vela que abre antes de las 10:45 NY). Ya NO dispara en esa vela.
//   2) Si una vela posterior CIERRA de vuelta dentro del rango, la ruptura fue falsa: no hay señal ese dia.
//   3) La señal sale en la PRIMERA vela posterior que toca el nivel roto (tolerancia KZ_RETEST_TOUCH_ATR x ATR),
//      cierra del lado correcto del nivel y del VWAP, dentro de las KZ_RETEST_MAX_CANDLES velas siguientes.
//   4) Entrada = cierre de la vela de retesteo. SL = debajo (compra) / encima (venta) de lo mas extremo entre el
//      nivel y la mecha del retesteo, + KZ_RETEST_SL_ATR x ATR. Riesgo minimo KZ_RETEST_MIN_RISK_ATR x ATR; si el
//      riesgo supera KZ_RETEST_MAX_RISK_ATR x ATR no se opera (la entrada ya no esta cerca del nivel).
//   5) TP1 1.5R / TP2 2R: sin cambios. Mide el resultado exit-assist/tpComparison como hasta ahora.
//  Costo: salen menos señales (solo las rupturas que vuelven a probar el nivel y lo sostienen). Para volver a la
//  entrada anterior: KZ_RETEST_ENTRY_ENABLED = false.
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.21 (5/11, session_breakout_vwap: salida unica en +1R)
// ============================================================
// Cambios v4.21 (5/11): unico cambio funcional, en evaluateAll. session_breakout_vwap en modo 'breakout'
// pasa de TP1 1.5R / TP2 2R (la app pagaba TP2) a OBJETIVO UNICO en +1R (tp1 = entrada +- 1R, tp2 = null,
// cierra y paga en +1R). Motivo (/api/state del 4/11, 13 operaciones reales): 9 de 13 llegaron a +1R a
// favor (69%) pero solo llegaban a TP2 las que corrian mas; registrado +0.93R contra +3.93R si se hubiera
// cerrado todo en +1R (ya neto de spread, medido con mfeR exacto). Muestra chica (n = 13): se aplica
// porque la cuenta es del propio tpComparison y no toca la entrada ni el SL; se revisa con ~40 operaciones.
//  - El puntaje de confianza se calcula ANTES con el tp1 original (1.5R): con tp1 en 1R computeContextualScore
//    restaria 10 por "RR ajustado" y las señales saldrian con 55 contra el umbral de 65 (se descartarian todas).
//  - El modo 'vwap_reversion' NO cambia (su objetivo es el VWAP y ya tiene tp2 = null).
//  - engine.js (ensanche de SL del oro) conserva el RR de tp1, asi que en XAUUSD el objetivo sigue en +1R del SL ya ensanchado.
//  - HISTORY_PENALTY_ENABLED (v4.20) queda en false: el historial viejo de session_breakout_vwap se midio con la
//    salida en TP2 y ya no describe a la estrategia con la salida nueva.
//  - Para volver a la salida anterior: SBV_BREAKOUT_EXIT_R = null.
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.20 (4/11, computeContextualScore: sin castigo por historial)
// ============================================================
// Cambios v4.20 (4/11): único cambio, en computeContextualScore. Se saca el castigo por historial
// desfavorable (-hasta 15 puntos con >=10 operaciones y <=35% de aciertos). Motivo: todas las señales
// salen con 65 (50 base + 15 por H1) y el piso es 65, así que cualquier resta las descartaba sin
// registrarlas. Una combinación descartada no cierra operaciones, no suma muestra y el castigo nunca
// se revertía (misma trampa sin salida que las reglas sacadas en engine.js v4.8.27/v4.8.28). Evidencia
// del /api/state del 4/11: EURUSD session_breakout_vwap (3G/7L) salió con 59 contra 65 (-6 = 15 x 10/25);
// XAUUSD kill_zone_ny (4G/9L) da 58 (-7). El bonus por historial favorable NO se toca. No cambia
// estrategias, entradas, SL/TP, filtros ni exports. Para volver al comportamiento anterior: poner
// HISTORY_PENALTY_ENABLED = true (constante junto a computeContextualScore).
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.19 (9/10, kill_zone_ny: ventana de ruptura hasta 11:00 NY)
// ============================================================
// Cambios v4.19 (9/10): único cambio, en detectKillZoneNY. La ruptura solo es válida si la vela
// abre antes de las 10:45 NY (KZ_MAX_BREAKOUT_OPEN_MIN). Ver comentario junto a la constante.
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.18 (7/10, kill_zone_ny: filtro H1 + SL al 50% del rango)
// ============================================================
// Cambios v4.18 (7/10, sesión Claude — decisión de Soy tras comparar kill_zone_ny contra
// sistemas de ORB documentados en la web, dos puntos pendientes de esa sesión):
// 1) FILTRO H1: detectKillZoneNY ahora recibe htfCandles (2º parámetro) y usa el mismo
//    getH1Bias() que ya usan session_breakout_vwap y supply_demand — sin costo de cupo
//    extra (engine.js ya pedía htfCandles cada ciclo para esas dos). Una ruptura que va
//    clara y explícitamente en contra de la tendencia H1 se descarta (H1 'no_trade' no
//    bloquea nada, mismo criterio que B2 del 23/9). evaluateAll() ahora pasa htfCandles a
//    detectKillZoneNY en la llamada a safeRun.
// 2) SL AL 50% DEL RANGO: el fix del 5/10 seguía usando el rango completo (rangeLow/
//    rangeHigh) como base del SL. La literatura de ORB documentada usa el punto medio del
//    rango (50%), no el extremo opuesto completo — el rango completo arriesgaba ~el doble
//    por operación de lo que reportan esos sistemas. Mismo colchón de 0.25x ATR14, ahora
//    aplicado desde rangeMid en vez de rangeLow/rangeHigh.
// Motivación de ambos cambios: XAUUSD_kill_zone_ny venía en -2.05R/13 operaciones LIVE sin
// filtro H1 y con el doble de riesgo por operación del estándar documentado — ningún otro
// parámetro de la estrategia cambió (ventana 9:30-9:45, confirmación por cierre, filtro
// VWAP, filtro de cuerpo mínimo, TP en 1.5R/2R sobre el nuevo riesgo).
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.17 (1/10, kill_zone_ny: ruptura rechazada por VWAP)
// ============================================================
// Cambios v4.17 (1/10): único cambio, en detectKillZoneNY (kill_zone_ny).
// - Problema (confirmado con simulación y con los gráficos del 1/10): la función tomaba la
//   primera vela que cerraba fuera del rango 9:30-9:45 NY y recién después le aplicaba el filtro
//   de VWAP (agregado el 28/9). Si esa primera ruptura era rechazada por el VWAP, la función
//   devolvía "sin señal" y el resto del día quedaba muerto aunque después el precio rompiera
//   para el otro lado, a favor del VWAP. El 1/10 pasó en EURUSD y GBPUSD (tirón alcista corto
//   a las 9:45 NY, luego caída de ~60 pips sin ninguna señal de Kill Zone).
// - Ahora el filtro de VWAP se aplica DENTRO de la búsqueda: la ruptura válida es la primera
//   vela que cierra fuera del rango y además pasa el filtro. Sigue disparando una sola vez, solo
//   en la vela exacta de la confirmación; SL, TP y rango de referencia no cambian.
// - Sin cambios en engine.js (los flags de assertStrategyFlagsSync no se tocan), ni en
//   supply_demand ni en session_breakout_vwap.
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.16 (23/9, auditoría punto E: S1 y B2)
// ============================================================
// Cambios v4.16 (23/9, hallazgos S1 y B2 de la auditoría del punto E — decisiones de diseño
// aprobadas por el usuario):
// - S1, supply_demand (findImpulseZones): la "vela base (cuerpo chico)" solo exigía cuerpo <= 50%
//   del cuerpo del impulso; con impulsos grandes eso dejaba pasar bases de más de 1 ATR. Ahora además
//   exige cuerpo de la base <= SD_BASE_MAX_BODY_ATR (0.5) x ATR (mismo timeframe donde se buscan las
//   zonas). Genera menos zonas, todas de base realmente chica.
// - B2, session_breakout_vwap Modo B (vwap_reversion): operaba contra la corriente aunque la
//   tendencia H1 fuera fuerte. Ahora, si getH1Bias() da tendencia clara (precio, EMA20 y EMA50
//   alineadas), NO se toma la reversión en contra: LONG bloqueado con H1 bajista, SHORT bloqueado
//   con H1 alcista. H1 lateral, EMAs cruzadas o htfCandles insuficientes/ausentes NO bloquean (mismo
//   criterio permisivo que el filtro H1 de supply_demand). El Modo A (breakout) no cambia.
//   detectSessionBreakoutVwap ahora recibe htfCandles como 2º parámetro (evaluateAll ya lo tenía).
// - Sin cambios en engine.js ni en kill_zone_ny.
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.15 (23/9, auditoría punto E: B1)
// ============================================================
// Cambios v4.15 (23/9, hallazgo B1 de la auditoría del punto E):
// - detectSessionBreakoutVwap, Modo B (vwap_reversion): el "rechazo" se cumplía si la mecha del
//   lado del rechazo superaba 1.5x la mecha opuesta, sin importar el tamaño de la vela (una vela
//   con mecha de 0.2 pips contra 0.1 pips ya calificaba). Combinado con RSI extremo contra la
//   tendencia, era el punto más débil de la estrategia (XAUUSD -3.03R). Ahora exige el mismo
//   criterio de pin bar que ya usa supply_demand (isPinBar: mecha >= 55% del rango y cuerpo
//   <= 35%), conserva el cierre a favor de la reversión (close > open / close < open) y suma un
//   piso de tamaño: rango de la vela >= SBV_REJECTION_MIN_RANGE_ATR (0.5) x ATR14.
// - Comentarios desactualizados corregidos (cabecera de session_breakout_vwap y lista de
//   estrategias activas de v4.12). Sin efecto en el trading.
// - Sin cambios en el Modo A, kill_zone_ny ni supply_demand.
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.14 (20/9, activos sin crypto)
// ============================================================
// Cambios v4.14 (20/9): activos de la app = XAUUSD, EURUSD, US500, GBPUSD (BTC/ETH salieron).
// - Activas: kill_zone_ny (los 4), supply_demand (los 4), session_breakout_vwap (EURUSD,
//   XAUUSD y GBPUSD — ver SESSION_BREAKOUT_VWAP_SYMBOLS).
// - Apagadas por flag (código conservado): eth_momentum_breakout, session_false_breakout,
//   price_action_rsi_ema, rsi_divergence, eth_vwap_scalp. engine.js verifica al arrancar
//   que cada flag coincida con CONFIG.ENABLED_STRATEGIES.
// - Sin cambios en la lógica de detección de ninguna estrategia.
// ============================================================
// ESTRATEGIAS INDEPENDIENTES - PulseTrade PRO v4.13 (18/9, auditoría completa)
// ============================================================
// Cambios v4.13 (18/9, auditoría completa a pedido de Soy — "revisa todo completo"):
// - detectSessionBreakoutVwap, Modo B (vwap_reversion): el SL quedaba pegado exacto
//   a la mecha de la vela de señal (last.low/last.high), sin ningún colchón de ATR —
//   a diferencia del Modo A, corregido el 15/9. Candidato fuerte al mal resultado de
//   este modo en XAUUSD (-3.03R, apagado por circuit breaker): activo con mechas
//   ruidosas frente al broker real. Ahora usa el mismo colchón que el Modo A (0.25x
//   ATR14). El cálculo de ATR se subió al inicio de la función (antes solo existía
//   adentro del bloque del Modo A) para que ambos modos lo usen.
// - Mismo Modo B: sin piso de RR mínimo — si el VWAP quedaba cerca de la entrada,
//   disparaba igual con relación riesgo:beneficio mala (a diferencia de supply_demand,
//   que exige RR>=2). Se agrega el mismo piso que ya usa el Modo A de esta estrategia
//   (1:1.5): si el VWAP no da para eso, se descarta la señal.
// Cambios v4.12 (16/9, plan de rentabilidad — ver respaldo consolidado del mismo día):
// - ELIMINADAS DEL CÓDIGO (no solo desactivadas): Pivots Breakout & Reversal,
//   EMA Cross Scalping, Bollinger Squeeze Breakout. Las 3 sin tesis de mercado real
//   y sin indicio de que fueran a mejorar con más muestra (evidencia: -9.75R, -3.27R
//   y -1.85R respectivamente en el período 27/8-14/9, ver respaldo). Las funciones
//   auxiliares que otras estrategias siguen usando (findStrictPivotHighs/Lows,
//   calculateBollingerSeries, getHtfTrendDirection) se conservaron.
// - Session False Breakout restringida a BTCUSD/ETHUSD (antes los 4 activos) — sin
//   edge en EURUSD/XAUUSD ni siquiera acotando a Londres/NY (-3.89R y -0.3R).
// (Lista histórica al 16/9 — hoy solo están activas kill_zone_ny, supply_demand y
// session_breakout_vwap; ver v4.14 arriba. Las demás están apagadas por flag.)
// Las estrategias activas ahora son: Kill Zone Apertura NY, Price Action + RSI + EMA
// (fuera de whitelist en engine.js, sin cambios acá), Supply and Demand, Divergencia
// RSI (ídem, fuera de whitelist), ETH VWAP Trend Scalp (ídem), ETH Momentum
// Breakout, Session Breakout + VWAP Reversion, Session False Breakout — motor único
// de señales, sin filtro global de confluencia (premium/discount, HTF trend, etc).
// Cada una se evalúa por sí sola, con su propia gestión de riesgo, tal como fueron
// definidas.
// (Sesión 19/8: se sacaron EUR London Pullback VWAP y XAU VWAP Reversion
// Scalp por usar datos de volumen simulados/estimados en OTC — decisión
// del usuario de operar solo con datos reales. El motor SMC se eliminó
// por completo de engine.js el mismo día — v4.5, ver changelog en el
// encabezado de ese archivo — así que estas 8 ya no comparten ciclo con
// ningún análisis SMC: son la única fuente de señales.)
//
// Cómo se integra en engine.js (dentro de refreshAsset(), en cada ciclo):
//   const CustomStrategies = require('./custom-strategies');
//   const customSignals = CustomStrategies.evaluateAll(ohlcv.candles, symbol, asset, htfOhlcv?.candles);
//   customSignals.forEach(sig => resolveCustomSignal(symbol, quote, sig, asset));
// (resolveCustomSignal vive en engine.js, no en este archivo)
//
// NOTA: htfCandles es opcional, pero si no se pasa, "Supply and Demand"
// pierde el filtro de tendencia mayor (EMA20/EMA50 en HTF) y arma sus
// zonas con el mismo timeframe de entrada. Pasarlo siempre que se pueda.
// ============================================================

// ---------------------------------------------------------
// CORRECCIONES APLICADAS EN ESTA VERSIÓN (ver changelog al final)
// ---------------------------------------------------------

// ---------------------------------------------------------
// INDICADORES BASE (RSI, MACD, SMA, EMA) - no existían en engine.js
// ---------------------------------------------------------

function calculateSMASeries(candles, period) {
  const closes = candles.map(c => c.close);
  const out = new Array(closes.length).fill(null);
  for (let i = period - 1; i < closes.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += closes[j];
    out[i] = sum / period;
  }
  return out;
}

// CORREGIDO: antes existía una copia idéntica de esta función llamada
// calculateEMASeriesFromIndex0. Se unificó en una sola, usada tanto para
// EMA20/EMA50/EMA9/EMA21 como para el cálculo interno del MACD.
function calculateEMASeries(candles, period) {
  const closes = candles.map(c => c.close);
  const out = new Array(closes.length).fill(null);
  if (closes.length < period) return out;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = ema;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

function calculateRSISeries(candles, period = 14) {
  const closes = candles.map(c => c.close);
  const out = new Array(closes.length).fill(null);
  if (closes.length < period + 1) return out;
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff; else losses -= diff;
  }
  let avgGain = gains / period, avgLoss = losses / period;
  out[period] = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
  }
  return out;
}

// MACD estándar (12,26,9): línea MACD, línea señal, histograma
function calculateMACDSeries(candles, fast = 12, slow = 26, signalPeriod = 9) {
  const n = candles.length;
  const emaFastFull = calculateEMASeries(candles, fast);
  const emaSlowFull = calculateEMASeries(candles, slow);
  const macdLine = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    if (emaFastFull[i] !== null && emaSlowFull[i] !== null) macdLine[i] = emaFastFull[i] - emaSlowFull[i];
  }
  // señal = EMA9 de la línea MACD (solo sobre los valores no-null)
  const macdValues = [];
  const macdIndexMap = [];
  macdLine.forEach((v, i) => { if (v !== null) { macdValues.push(v); macdIndexMap.push(i); } });
  const signalLine = new Array(n).fill(null);
  if (macdValues.length >= signalPeriod) {
    const k = 2 / (signalPeriod + 1);
    let ema = macdValues.slice(0, signalPeriod).reduce((a, b) => a + b, 0) / signalPeriod;
    signalLine[macdIndexMap[signalPeriod - 1]] = ema;
    for (let i = signalPeriod; i < macdValues.length; i++) {
      ema = macdValues[i] * k + ema * (1 - k);
      signalLine[macdIndexMap[i]] = ema;
    }
  }
  const histogram = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    if (macdLine[i] !== null && signalLine[i] !== null) histogram[i] = macdLine[i] - signalLine[i];
  }
  return { macdLine, signalLine, histogram };
}

// ---------------------------------------------------------
// Utilidades de tiempo (hora real de Nueva York, con DST automático)
// ---------------------------------------------------------
// Se usa el timezone real 'America/New_York' en vez de un offset fijo
// (ej. "ARG = NY + 1h"), porque ese offset cambia con el horario de
// verano de EE.UU. (EDT/EST) y un valor fijo queda mal la mitad del año.

// v4.24 (6/11): fabrica de funciones de hora por zona. Mismo resultado que antes (weekday, dateKey, hour,
// minute), pero el Intl.DateTimeFormat se crea UNA sola vez por zona (antes se creaba en cada llamada, que se
// repite miles de veces por ciclo y por backtest) y los resultados por timestamp se guardan en un cache acotado.
// Devuelve un objeto nuevo en cada llamada, asi que ningun llamador comparte estado con otro.
function makeTimePartsFn(timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: 'numeric', minute: 'numeric', hour12: false
  });
  const cache = new Map();
  return function (ms) {
    let t = cache.get(ms);
    if (!t) {
      const parts = fmt.formatToParts(new Date(ms));
      const get = k => parts.find(p => p.type === k).value;
      t = [get('weekday'), `${get('year')}-${get('month')}-${get('day')}`, parseInt(get('hour'), 10) % 24, parseInt(get('minute'), 10)];
      if (cache.size > 60000) cache.clear();
      cache.set(ms, t);
    }
    return { weekday: t[0], dateKey: t[1], hour: t[2], minute: t[3] };
  };
}

const getLondonTimeParts = makeTimePartsFn('Europe/London');

const getNYTimeParts = makeTimePartsFn('America/New_York');

// ---------------------------------------------------------
// Flags de estrategias por símbolo (ver uso en evaluateAll())
// ---------------------------------------------------------
// NOTA (limpieza, esta revisión): getLondonTimeParts() vivía acá y se
// eliminó — quedó sin ningún llamador tras sacar las funciones de sesión
// de Open Market NY (isLondonSession/isLondonNYOverlap/isNYOpenWindow, ver
// nota más abajo). Todas las estrategias activas usan exclusivamente hora
// de Nueva York (getNYTimeParts). Si se necesita hora de Londres de nuevo,
// se reincorpora junto con lo que la use, no antes.

// v4.9 (27/8): ver justificación completa junto al uso, en evaluateAll().
// Debe coincidir manualmente con si 'eth_vwap_scalp' está en
// engine.js:CONFIG.ENABLED_STRATEGIES — no hay lectura cruzada entre archivos.
const ETH_VWAP_SCALP_ENABLED = false;

// v4.10 (29/8): ESTRATEGIA NUEVA — ver detectEthMomentumBreakout() más abajo.
// Debe coincidir manualmente con si 'eth_momentum_breakout' está en
// engine.js:CONFIG.ENABLED_STRATEGIES — no hay lectura cruzada entre archivos.
// (20/9) APAGADA: era solo para ETHUSD, que salió de la app. La función se conserva.
const ETH_MOMENTUM_BREAKOUT_ENABLED = false;

// NUEVO (20/9): flags para las demás estrategias apagadas, así evaluateAll() no las calcula
// cada ciclo para descartarlas después en la whitelist (cómputo y logs "[v4.6] ignorada"
// sin efecto). Deben coincidir con engine.js:CONFIG.ENABLED_STRATEGIES — engine.js lo
// verifica al arrancar (assertStrategyFlagsSync) y aborta si no coinciden.
const PRICE_ACTION_RSI_EMA_ENABLED = false;
const RSI_DIVERGENCE_ENABLED = false;
// Session False Breakout (Unger): era solo BTC/ETH (16/9: sin edge en forex/oro). Con crypto
// fuera queda sin símbolos. Para reactivarla: flag en true, símbolos acá y en ENABLED_STRATEGIES.
const SESSION_FALSE_BREAKOUT_ENABLED = false;
const SESSION_FALSE_BREAKOUT_SYMBOLS = [];
// Session Breakout + VWAP: EURUSD/XAUUSD (origen) + GBPUSD (20/9, sesión de Londres = su caso
// natural; ventanas Córdoba 05-08 y 10-13 = 08-11 y 13-16 UTC). US500 NO: sin volumen real
// confiable el VWAP cae a fallback de precio y las ventanas no coinciden con la apertura del
// cash de EE.UU.
const SESSION_BREAKOUT_VWAP_SYMBOLS = ['EURUSD', 'XAUUSD', 'GBPUSD'];
// DECISIÓN (5/10, auditoría de rentabilidad — app en neto negativo, decisión de trading del
// usuario, no bug de código): kill_zone_ny sale de EURUSD y GBPUSD, queda solo en XAUUSD y
// US500. Motivo: el concepto de "opening range breakout" en la apertura de NY (9:30 ET) tiene
// REVERTIDO (7/10, decisión de Soy, cruce de dos respaldos paralelos del 6/10): la
// restricción a XAUUSD/US500 duró 2 días (5/10-7/10). Motivo de la reversión: contradice
// los propios resultados reales de la app — EURUSD era, de los 4 activos, el de MEJOR
// registro en kill_zone_ny (4G/4P, +3.00R total, +0.38R promedio), y XAUUSD el PEOR
// (4G/9P, -2.05R, -0.16R promedio, encima en prueba de reactivación del circuit
// breaker). La restricción sacó el activo que mejor venía rindiendo y dejó el que peor
// rinde, basada en una hipótesis externa (ventaja de ORB en la apertura de Londres para
// EUR/GBP) nunca contrastada contra la evidencia propia. Con 7-13 operaciones nada está
// demostrado en ningún sentido — pero entre evidencia propia e hipótesis externa sin
// contrastar, gana la propia. Vuelve a correr en los 4 activos. Si en el futuro se
// quiere explorar un ORB anclado al open de Londres para EUR/GBP, debe ser una
// estrategia nueva y separada, no una restricción de esta.
const KILL_ZONE_NY_SYMBOLS = ['XAUUSD', 'EURUSD', 'GBPUSD', 'US500'];
// v4.26 (7/12): en estos activos kill_zone_ny solo emite ventas (ver cabecera).
const KILL_ZONE_NY_ONLY_SHORT_SYMBOLS = ['XAUUSD'];

// NOTA (limpieza, esta revisión): existían acá 3 funciones de ventana de
// sesión (isLondonSession, isLondonNYOverlap, isNYOpenWindow) que definían
// el concepto de "Open Market NY" (13:30-16:00 hora Londres = 8:30-11:00 NY
// aprox., más amplio que el rango puntual 9:30-9:45 de Kill Zone). Quedaron
// huérfanas desde que se sacaron eur_london_pullback_vwap y
// xau_vwap_reversion (únicas que las usaban) — ninguna estrategia activa
// las llamaba, y el nombre "ny_open_kill_zone" que tenía Kill Zone hacía
// pensar que ya usaba esta ventana ampliada, cuando en realidad opera solo
// con 9:30-9:45 (ver detectKillZoneNY). Se eliminó el código muerto en vez
// de dejarlo "por las dudas": si se implementa una estrategia real de Open
// Market NY, se define de cero, con su propio nombre y enganchada a
// ENABLED_STRATEGIES — no reflotando funciones sin uso.

// ---------------------------------------------------------
// VWAP intradía con bandas de desvío estándar
// ---------------------------------------------------------
// Se reinicia cada día de trading (día calendario en hora de Nueva York,
// mismo criterio que ya usa Kill Zone NY, para que todas las estrategias
// del archivo compartan el mismo corte de "día").
//
// LIMITACIÓN CONOCIDA: EURUSD y XAUUSD son instrumentos OTC/forex — no
// existe un volumen de mercado centralizado real para ellos, y según el
// proveedor de datos activo (ver ASSETS.EURUSD/XAUUSD.providerPriority en
// engine.js) el campo `volume` puede venir en 0 o no ser confiable. Si el
// volumen acumulado del día da 0, esta función cae automáticamente a un
// promedio simple del precio típico (equivalente a un VWAP sin ponderar)
// en vez de dividir por cero, y lo deja registrado con console.warn para
// poder verificarlo en los logs de producción.
// CORRECCIÓN (27/8): el comentario original acá decía que ETHUSD sí tenía
// volumen real "vía Binance/CoinGecko". Confirmado con engine.js que es
// falso en producción: Binance da 451 desde Render (nunca se usa), y el
// providerPriority de ETHUSD prioriza CoinGecko, cuyo fetchOHLCV (basado en
// /market_chart) hardcodea volume:0 en cada vela — nunca trae volumen real.
// Por eso ETHUSD cae al mismo fallback que EURUSD/XAUUSD. Ver ETH_VWAP_SCALP_ENABLED
// más abajo: por este motivo la estrategia que depende de esto quedó deshabilitada.
function calculateVWAPSeries(candles) {
  const n = candles.length;
  const vwap = new Array(n).fill(null);
  const upperBand = new Array(n).fill(null);
  const lowerBand = new Array(n).fill(null);
  let dateKey = null;
  let cumPV = 0, cumVol = 0, cumTP = 0, count = 0, cumSqDiffPV = 0;
  let usedVolumeFallback = false;

  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const dk = getNYTimeParts(c.time).dateKey;
    if (dk !== dateKey) {
      // Nuevo día de trading: reiniciar acumuladores
      dateKey = dk;
      cumPV = 0; cumVol = 0; cumTP = 0; count = 0; cumSqDiffPV = 0;
    }
    const typicalPrice = (c.high + c.low + c.close) / 3;
    const vol = c.volume || 0;
    cumVol += vol;
    cumPV += typicalPrice * vol;
    cumTP += typicalPrice;
    count++;

    let vwapNow;
    if (cumVol > 0) {
      vwapNow = cumPV / cumVol;
    } else {
      // Fallback: sin volumen confiable, promedio simple del precio típico
      usedVolumeFallback = true;
      vwapNow = cumTP / count;
    }
    vwap[i] = vwapNow;

    // Desvío estándar acumulado del día respecto al VWAP (para las bandas)
    const diff = typicalPrice - vwapNow;
    cumSqDiffPV += (cumVol > 0 ? (diff * diff * vol) : (diff * diff));
    const variance = cumVol > 0 ? (cumSqDiffPV / cumVol) : (cumSqDiffPV / count);
    const std = Math.sqrt(Math.max(0, variance));
    upperBand[i] = vwapNow + 2 * std;
    lowerBand[i] = vwapNow - 2 * std;
  }

  if (usedVolumeFallback) {
    console.warn('[custom-strategies] VWAP calculado sin volumen confiable (fallback a precio típico promedio) — revisar proveedor de datos para este símbolo.');
  }

  return { vwap, upperBand, lowerBand };
}

// ---------------------------------------------------------
// Sesgo direccional en H1 (EMA20/EMA50), reutilizado por las estrategias
// VWAP que requieren contexto de tendencia mayor antes de operar en M5/M15
// ---------------------------------------------------------
function getH1Bias(htfCandles) {
  if (!htfCandles || htfCandles.length < 50) return { bias: 'no_trade', reason: 'HTF insuficiente (menos de 50 velas H1)' };
  const ema20 = calculateEMASeries(htfCandles, 20);
  const ema50 = calculateEMASeries(htfCandles, 50);
  const i = htfCandles.length - 1;
  const price = htfCandles[i].close;
  const e20 = ema20[i], e50 = ema50[i];
  if (e20 === null || e50 === null) return { bias: 'no_trade', reason: 'EMA H1 no calculable aún' };
  if (price > e20 && price > e50 && e20 > e50) return { bias: 'long', reason: `H1 alcista: precio ${price.toFixed(5)} > EMA20 (${e20.toFixed(5)}) > EMA50 (${e50.toFixed(5)})` };
  if (price < e20 && price < e50 && e20 < e50) return { bias: 'short', reason: `H1 bajista: precio ${price.toFixed(5)} < EMA20 (${e20.toFixed(5)}) < EMA50 (${e50.toFixed(5)})` };
  return { bias: 'no_trade', reason: 'H1 lateral o EMAs cruzadas sin dirección clara' };
}

// ---------------------------------------------------------
// ESTRATEGIA NUEVA: SESSION BREAKOUT + VWAP REVERSION (EURUSD / XAUUSD)
// ---------------------------------------------------------
// Origen: estrategia armada por el usuario (Soy) a partir de una charla con
// otro asistente externo, organizada y adaptada acá al patrón del archivo —
// no es una recomendación propia de PulseTrade.
// NOTA HISTÓRICA IMPORTANTE: existieron antes eur_london_pullback_vwap y
// xau_vwap_reversion (ver notas arriba, cerca de getNYTimeParts), eliminadas
// como código muerto porque nada las llamaba — no por mal rendimiento
// documentado. Esta es una implementación nueva, con nombre propio
// (session_breakout_vwap), no una reactivación de aquellas.
// Símbolos: EURUSD, XAUUSD y GBPUSD (SESSION_BREAKOUT_VWAP_SYMBOLS; filtro por
// símbolo en evaluateAll, mismo patrón que eth_vwap_scalp/eth_momentum_breakout).
// Ventanas horarias fijas en hora de Córdoba, Argentina (UTC-3, sin horario
// de verano): 05:00-08:00 y 10:00-13:00. Fuera de esas ventanas, sin señal.
// Dos modos, se evalúan en orden (A tiene prioridad si dispara ese ciclo):
//   A) Breakout de rango de sesión: rompe el rango de las ~2.5h previas
//      (10 velas M15) con cierre a favor del VWAP del día.
//   B) Reversión a VWAP: RSI en extremo (<30 / >70) + vela de rechazo,
//      apuntando de vuelta al VWAP como objetivo (no un múltiplo fijo de R).
// LIMITACIÓN CONOCIDA (ver calculateVWAPSeries más arriba): EURUSD/XAUUSD no
// tienen volumen real confiable según el proveedor activo -> el VWAP acá cae
// al fallback de precio típico promedio, no es VWAP ponderado por volumen
// real de mercado. Sigue siendo útil como referencia de nivel medio del día,
// pero no es VWAP institucional puro.
// FLAG MANUAL: debe coincidir con si 'session_breakout_vwap' está en
// engine.js:CONFIG.ENABLED_STRATEGIES — no hay lectura cruzada entre
// archivos. Hoy está en true (activa).
const SESSION_BREAKOUT_VWAP_ENABLED = true;

const getCordobaTimeParts = makeTimePartsFn('America/Argentina/Cordoba');

function isCordobaSessionWindow(parts) {
  const m = parts.hour * 60 + parts.minute;
  const inWindow1 = m >= (5 * 60) && m < (8 * 60);   // 05:00-08:00
  const inWindow2 = m >= (10 * 60) && m < (13 * 60); // 10:00-13:00
  return inWindow1 || inWindow2;
}

// Piso de tamaño para la vela de rechazo del Modo B (rango >= este múltiplo del ATR14). Ajustable.
const SBV_REJECTION_MIN_RANGE_ATR = 0.5;
// v4.25 (28/11): solo la primera ruptura de cada movimiento en el Modo A (ver changelog v4.25).
let SBV_FIRST_BREAKOUT_ONLY = true;
const SBV_FIRST_BREAKOUT_LOOKBACK = 6;   // velas M15 previas que se revisan (1,5 h)
// Direccion de ruptura de la vela idx segun la misma regla del Modo A: cierra fuera del rango de las 10 velas
// anteriores (minimo 6) y del lado correcto del VWAP. Devuelve 'long', 'short' o null.
function sbvBreakoutDirAt(candles, vwapArr, idx) {
  if (idx < 6) return null;
  const rc = candles.slice(Math.max(0, idx - 10), idx);
  if (rc.length < 6) return null;
  const v = vwapArr[idx];
  if (v == null) return null;
  const hi = Math.max(...rc.map(c => c.high));
  const lo = Math.min(...rc.map(c => c.low));
  const close = candles[idx].close;
  if (close > hi && close > v) return 'long';
  if (close < lo && close < v) return 'short';
  return null;
}
// FIX (5/10, filtro de cuerpo mínimo en detectKillZoneNY): ver comentario en el punto donde
// se usan. 0.6 en ambos casos, valor medio del rango 0.6-0.8x ATR que reportan los sistemas
// reales de NY ORB encontrados en la investigación (ajustable si con datos propios conviene
// otro número).
const KZ_MIN_BODY_RATIO_ATR = 0.6;
const KZ_MIN_BODY_RATIO_RANGE = 0.6;
// FIX v4.19 (9/10, auditoría de rentabilidad): última vela de ruptura válida para kill_zone_ny.
// Desde v4.17 la búsqueda de ruptura no tenía límite de hora, y el 9/10 disparó una señal
// GBPUSD a las 14:15 NY (4h30 después de la apertura): eso ya no es una ruptura de la
// apertura y su SL (punto medio del rango de las 9:30) quedaba lejos de la acción. Se
// restituye la estructura original: solo cuenta una ruptura cuya vela abra antes de las
// 10:45 NY (cierra a las 11:00 NY, fin de la ventana de apertura). Pasada esa hora, sin señal.
// Sigue valiendo v4.17: una ruptura rechazada por VWAP/H1/cuerpo NO gasta la oportunidad
// DENTRO de esta ventana. No cambia rango de referencia, filtros, SL ni TP.
const KZ_MAX_BREAKOUT_OPEN_MIN = 10 * 60 + 45;
// v4.22 (5/11): entrada en el retesteo del nivel roto (ver changelog de la v4.22). Ajustables.
let KZ_RETEST_ENTRY_ENABLED = true;
const KZ_RETEST_MAX_CANDLES = 8;       // el retesteo debe ocurrir dentro de las 8 velas siguientes a la ruptura (2 h en M15)
const KZ_RETEST_TOUCH_ATR = 0.15;      // la vela debe llegar a menos de 0.15 x ATR del nivel (o cruzarlo)
const KZ_RETEST_SL_ATR = 0.35;         // colchon del SL pasado el nivel / la mecha del retesteo
const KZ_RETEST_MIN_RISK_ATR = 0.5;    // piso de riesgo (evita stops de ruido)
const KZ_RETEST_MAX_RISK_ATR = 1.5;    // techo de riesgo (si lo supera, la entrada quedo lejos del nivel: no se opera)

function detectSessionBreakoutVwap(candles, htfCandles = null) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null, tp2: null, mode: null };
  if (!candles || candles.length < 30) return result;

  const last = candles[candles.length - 1];
  const lastCB = getCordobaTimeParts(last.time);
  if (lastCB.weekday === 'Sat' || lastCB.weekday === 'Sun') return result;
  if (!isCordobaSessionWindow(lastCB)) return result;

  const { vwap } = calculateVWAPSeries(candles);
  const lastVwap = vwap[vwap.length - 1];
  if (lastVwap == null) return result;

  // FIX (18/9, auditoría completa): antes el ATR se calculaba adentro del bloque del
  // Modo A y no estaba disponible para el Modo B (vwap_reversion), que hasta ahora
  // ponía el SL pegado exacto a la mecha de la vela de señal (last.low/last.high),
  // sin ningún colchón — a diferencia del Modo A, que sí usa buffer de ATR desde el
  // fix del 15/9. Se saca acá arriba para que ambos modos lo usen.
  const atr = calculateATR(candles) || 0;

  // --- Modo A: breakout del rango de sesión (~2.5h previas, 10 velas M15) ---
  const rangeLookback = 10;
  const rangeCandles = candles.slice(-1 - rangeLookback, -1);
  if (rangeCandles.length >= 6) {
    const rangeHigh = Math.max(...rangeCandles.map(c => c.high));
    const rangeLow = Math.min(...rangeCandles.map(c => c.low));
    const entry = last.close;
    // FIX (15/9, auditoría): antes el SL de este modo iba al extremo opuesto del rango
    // completo de 10 velas (rangeLow/rangeHigh) mientras el TP era solo 1.5x-2x ese
    // riesgo — con 5 operaciones reales en producción, 0% winrate. El riesgo real
    // terminaba siendo "todo el ancho del rango + lo que ya rompió el precio", mucho
    // más grande que en las demás estrategias del archivo, que anclan el SL a
    // estructura reciente (ver detectSessionFalseBreakout: SL = 2x ATR14). Ahora usa el
    // mismo patrón: extremo de las últimas 3 velas ± un cuarto de ATR de buffer, no el
    // rango completo de 10. Reduce el riesgo por operación sin tocar la condición de
    // entrada (rangeHigh/rangeLow siguen siendo el gatillo de ruptura, no el ancla del SL).
    const structLookback = candles.slice(-4, -1);
    const structLow = structLookback.length ? Math.min(...structLookback.map(c => c.low)) : rangeLow;
    const structHigh = structLookback.length ? Math.max(...structLookback.map(c => c.high)) : rangeHigh;
    const lastIdx = candles.length - 1;
    const rawDir = (last.close > rangeHigh && last.close > lastVwap) ? 'long'
                 : (last.close < rangeLow && last.close < lastVwap) ? 'short' : null;
    if (rawDir && SBV_FIRST_BREAKOUT_ONLY) {
      for (let k = 1; k <= SBV_FIRST_BREAKOUT_LOOKBACK; k++) {
        if (sbvBreakoutDirAt(candles, vwap, lastIdx - k) === rawDir) return result; // el movimiento ya empezó
      }
    }
    if (last.close > rangeHigh && last.close > lastVwap) {
      result.bullish = true; result.entry = entry; result.sl = structLow - atr * 0.25; result.mode = 'breakout';
      result.details.push(`Ruptura alcista del rango de sesión (${rangeLow.toFixed(5)}-${rangeHigh.toFixed(5)}), precio sobre VWAP (${lastVwap.toFixed(5)})`);
    } else if (last.close < rangeLow && last.close < lastVwap) {
      result.bearish = true; result.entry = entry; result.sl = structHigh + atr * 0.25; result.mode = 'breakout';
      result.details.push(`Ruptura bajista del rango de sesión (${rangeLow.toFixed(5)}-${rangeHigh.toFixed(5)}), precio bajo VWAP (${lastVwap.toFixed(5)})`);
    }
  }

  // --- Modo B: reversión a VWAP (solo si no disparó el breakout este ciclo) ---
  if (!result.bullish && !result.bearish) {
    const rsiSeries = calculateRSISeries(candles, 14);
    const lastRsi = rsiSeries[rsiSeries.length - 1];
    if (lastRsi != null) {
      // FIX (23/9, hallazgo B1 de la auditoría del punto E): antes el rechazo era solo
      // "mecha del lado del rechazo > 1.5x la mecha opuesta", sin importar el tamaño de la vela.
      // Ahora exige pin bar real (isPinBar, el mismo criterio que supply_demand), mantiene el
      // cierre a favor de la reversión y pide un rango mínimo respecto del ATR14 para que una
      // vela diminuta no califique. Si no hay ATR calculable (atr = 0), el piso de tamaño no se
      // aplica y queda solo el criterio de pin bar.
      const rangeLast = last.high - last.low;
      const bigEnough = !(atr > 0) || rangeLast >= atr * SBV_REJECTION_MIN_RANGE_ATR;
      const isRejectionBull = last.close > last.open && isPinBar(last, 'bull') && bigEnough;
      const isRejectionBear = last.close < last.open && isPinBar(last, 'bear') && bigEnough;
      // FIX (18/9, auditoría completa): SL sin colchón (pegado exacto a la mecha de la
      // vela de señal) — candidato fuerte al mal resultado de este modo en XAUUSD
      // (-3.03R, terminó apagado por circuit breaker), un activo con mechas ruidosas
      // frente al broker real (por eso ya existe TP_CONFIRMATION_BUFFER_PIPS_BY_SYMBOL
      // en engine.js). Mismo colchón que ya usa el Modo A de esta estrategia: 0.25x ATR14.
      // v4.16 (B2): la reversión no se toma contra una tendencia H1 clara (ver cabecera v4.16).
      // Sin datos H1 suficientes, getH1Bias devuelve 'no_trade' y no bloquea nada.
      const h1Bias = getH1Bias(htfCandles);
      if (lastRsi < 30 && isRejectionBull && h1Bias.bias === 'short') {
        console.log(`[session_breakout_vwap] Modo B LONG bloqueado por filtro H1 (${h1Bias.reason})`);
      } else if (lastRsi > 70 && isRejectionBear && h1Bias.bias === 'long') {
        console.log(`[session_breakout_vwap] Modo B SHORT bloqueado por filtro H1 (${h1Bias.reason})`);
      } else if (lastRsi < 30 && isRejectionBull) {
        result.bullish = true; result.entry = last.close; result.sl = last.low - atr * 0.25; result.mode = 'vwap_reversion';
        result.details.push(`RSI en sobreventa (${lastRsi.toFixed(1)}) con vela de rechazo, buscando reversión hacia VWAP (${lastVwap.toFixed(5)})`);
      } else if (lastRsi > 70 && isRejectionBear) {
        result.bearish = true; result.entry = last.close; result.sl = last.high + atr * 0.25; result.mode = 'vwap_reversion';
        result.details.push(`RSI en sobrecompra (${lastRsi.toFixed(1)}) con vela de rechazo, buscando reversión hacia VWAP (${lastVwap.toFixed(5)})`);
      }
    }
  }

  if (!result.bullish && !result.bearish) return result;

  const risk = Math.abs(result.entry - result.sl);
  if (result.mode === 'breakout') {
    result.tp1 = result.bullish ? result.entry + risk * 1.5 : result.entry - risk * 1.5;
    result.tp2 = result.bullish ? result.entry + risk * 2 : result.entry - risk * 2;
  } else {
    // vwap_reversion: el objetivo es el VWAP mismo, no un múltiplo fijo de R
    // (el oro/EUR no siempre retestean el VWAP exacto — se prioriza fidelidad
    // a la estrategia original sobre inventar un TP2 que nadie pidió)
    result.tp1 = lastVwap;
    result.tp2 = null;
    // FIX (18/9, auditoría completa): antes sin piso de RR — si el VWAP quedaba cerca
    // de la entrada, la señal disparaba igual con una relación riesgo:beneficio mala
    // (a diferencia de supply_demand, que sí exige RR>=2). Mismo piso mínimo que ya usa
    // el Modo A de esta estrategia (1:1.5): si el VWAP no da para eso, se descarta la
    // señal en vez de tomarla con RR desfavorable. Ajustable si con datos reales
    // conviene otro número.
    const rr = risk > 0 ? Math.abs(result.tp1 - result.entry) / risk : 0;
    if (rr < 1.5) { result.bullish = false; result.bearish = false; }
  }

  return result;
}

// ---------------------------------------------------------
// ESTRATEGIA 1: KILL ZONE APERTURA DE NUEVA YORK (9:30 AM real)
// ---------------------------------------------------------
// v4.11 (30/8): función y key renombrados de detectNYOpenKillZone /
// 'ny_open_kill_zone' a detectKillZoneNY / 'kill_zone_ny'. El nombre viejo
// mezclaba "ny_open" (Open Market NY, ventana 8:30-11:00 NY) con
// "kill_zone" (este método, vela única 9:30-9:45) en un solo identificador,
// aunque el código SIEMPRE ejecutó solo los parámetros de Kill Zone — no
// era un bug de lógica, era un nombre ambiguo. Ahora coincide 1:1 con
// engine.js:CONFIG.ENABLED_STRATEGIES ('kill_zone_ny').
// Implementación fiel al método de la infografía. Sin agregados propios
// (nada de Silver Bullet, MACD, Order Blocks ni FVG acá):
//   1. Vela de referencia: 9:30-9:45 hora de Nueva York (una sola, TF 15m,
//      o el rango agregado de esas velas si el TF es menor a 15m).
//   2. Confirmación: la PRIMERA vela después de las 9:45 que CIERRA por
//      encima del máximo (compra) o por debajo del mínimo (venta) de la
//      vela de referencia.
//   3. Entrada: en el cierre de esa misma vela de confirmación.
//   4. Stop Loss: del otro lado del rango de referencia (mínimo para
//      compra, máximo para venta).
//   5. Take Profit: mínimo 1.5R, ideal 2R (tp1 = 1.5R, tp2 = 2R).
//   6. Si no hay ruptura confirmada -> no hay señal (cubre el escenario
//      de mercado lateral sin necesidad de ningún filtro adicional).
//   7. Si la ruptura ya ocurrió en una vela anterior, no se repite la
//      señal (solo dispara en la vela exacta de la confirmación).
//   8. NUEVO (28/9): filtro de VWAP — la ruptura solo es válida si el cierre
//      de la vela de confirmación queda del lado correcto del VWAP del día
//      (arriba para compra, abajo para venta). Ver comentario en el cuerpo
//      de la función. Agregado a partir de investigación externa (ORB
//      simple pierde edge con el tiempo sin filtros adicionales).
// Gestión de riesgo sugerida por la infografía (no está en el código,
// es decisión de tamaño de posición): 0.5%-1% del capital por operación.

function detectKillZoneNY(candles, htfCandles = null) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null, tp2: null, mode: null };
  if (!candles || candles.length < 5) return result;

  // FILTRO H1 (7/10, sesión Claude — decisión de Soy, punto 1 pendiente): mismo
  // getH1Bias() que ya usan session_breakout_vwap y supply_demand, sin costo de cupo
  // extra — engine.js ya pide htfCandles cada ciclo para esas dos, kill_zone_ny solo
  // pasa a leer un dato que el motor ya tenía en memoria. Mismo criterio que B2
  // (v4.16): H1 'no_trade' (lateral, EMAs cruzadas o HTF insuficiente) NO bloquea
  // nada, solo bloquea una ruptura que va clara y explícitamente en contra de la
  // tendencia H1. Aplicado DENTRO del loop de búsqueda (como el filtro de VWAP y el
  // de cuerpo mínimo): una ruptura rechazada por H1 no gasta la oportunidad del día,
  // sigue buscando si aparece una ruptura más tarde a favor de la tendencia mayor.
  // Motivación: XAUUSD_kill_zone_ny venía en -2.05R/13 operaciones LIVE sin este
  // filtro, mientras session_breakout_vwap y supply_demand (ambas con filtro H1)
  // venían en positivo.
  const h1Bias = getH1Bias(htfCandles);

  const last = candles[candles.length - 1];
  const lastNY = getNYTimeParts(last.time);
  if (lastNY.weekday === 'Sat' || lastNY.weekday === 'Sun') return result;

  const openMin = 9 * 60 + 30;   // 9:30 NY
  const refEndMin = 9 * 60 + 45; // 9:45 NY
  const nowMin = lastNY.hour * 60 + lastNY.minute;
  if (nowMin < refEndMin) return result; // la vela de referencia todavía no cerró

  // Ubicar las velas del mismo día que caen dentro de 9:30-9:45 NY
  let windowStartIdx = -1, windowEndIdx = -1;
  for (let i = candles.length - 1; i >= 0 && i >= candles.length - 200; i--) {
    const p = getNYTimeParts(candles[i].time);
    if (p.dateKey !== lastNY.dateKey) break; // se salió del día de hoy
    const m = p.hour * 60 + p.minute;
    if (m >= openMin && m < refEndMin) {
      if (windowEndIdx === -1) windowEndIdx = i;
      windowStartIdx = i;
    } else if (m < openMin) {
      break; // ya pasamos la apertura, no hay más velas de referencia que buscar
    }
  }
  if (windowStartIdx === -1 || windowEndIdx === -1) return result;

  // La primera vela de la ventana debe ser justo la de las 9:30 (no una
  // posterior por datos faltantes), para no calcular un rango incompleto.
  const firstWindowNY = getNYTimeParts(candles[windowStartIdx].time);
  if (firstWindowNY.hour * 60 + firstWindowNY.minute !== openMin) return result;

  const windowCandles = candles.slice(windowStartIdx, windowEndIdx + 1);
  const rangeHigh = Math.max(...windowCandles.map(c => c.high));
  const rangeLow = Math.min(...windowCandles.map(c => c.low));

  // Velas posteriores a la ventana de referencia, mismo día -> zona de confirmación
  const confirmCandles = candles.slice(windowEndIdx + 1).filter(c => getNYTimeParts(c.time).dateKey === lastNY.dateKey);
  if (!confirmCandles.length) return result;

  // FILTRO VWAP (28/9, investigación externa sobre ORB — ver auditoría): la ruptura
  // simple sin filtros pierde consistencia con el tiempo. Se exige que el cierre de
  // la vela de confirmación esté del lado correcto del VWAP del día (arriba para
  // compra, abajo para venta) — mismo cálculo que ya usa session_breakout_vwap
  // (calculateVWAPSeries, con su fallback a precio típico si el proveedor no trae
  // volumen real). Reduce falsos breakouts, a costa de menos señales.
  //
  // FIX v4.17 (1/10, confirmado con simulación y con 3 casos reales del 1/10 — EURUSD,
  // GBPUSD y la misma mecánica en XAUUSD): antes se tomaba como "la" ruptura a la PRIMERA
  // vela que cerraba fuera del rango y DESPUÉS se le aplicaba el filtro de VWAP. Si esa
  // primera ruptura era rechazada por el VWAP (típico en un día bajista: un tirón alcista
  // corto a las 9:45 que cierra sobre el máximo pero bajo el VWAP), la función devolvía
  // "sin señal" y, como la búsqueda siempre volvía a encontrar esa misma primera vela, el
  // resto del día quedaba muerto: ni la ruptura bajista posterior, a favor del VWAP, podía
  // disparar. Ahora una ruptura rechazada por el VWAP NO gasta la oportunidad del día: la
  // "primera ruptura" es la primera vela que cierra fuera del rango Y pasa el filtro de
  // VWAP. Lo demás no cambia: sigue disparando solo en la vela exacta de la confirmación
  // (si esa vela ya pasó, no se repite) y el SL/TP se calcula igual.
  // FILTRO DE CUERPO MÍNIMO (5/10, auditoría de rentabilidad — investigación externa):
  // sistemas reales de NY Open Range Breakout con estadística documentada (XAUUSD, 58-68%
  // winrate) coinciden en exigir que la vela de ruptura tenga cuerpo real, no solo un cierre
  // que roza el rango: cuerpo >= KZ_MIN_BODY_RATIO_ATR (0.6) x ATR14 Y cuerpo >= KZ_MIN_BODY_RATIO_RANGE
  // (0.6) del rango total de la vela (descarta velas de mecha larga con cuerpo chico — misma
  // idea que bigEnough/isPinBar ya usa el Modo B de session_breakout_vwap más arriba en este
  // archivo). Sin este filtro, una vela que apenas roza el rango con un cuerpo diminuto
  // confirma ruptura igual que una vela de convicción real — justo el tipo de falso breakout
  // que la literatura de ORB en gold/forex señala como la causa principal de resultados
  // pobres sin filtro de calidad de vela.
  const vwapSeries = calculateVWAPSeries(candles).vwap;
  const firstConfirmIdxInCandles = candles.length - confirmCandles.length;
  let breakoutCandle = null, direction = null, breakoutIdx = -1;
  for (let i = 0; i < confirmCandles.length; i++) {
    const c = confirmCandles[i];
    const cNY = getNYTimeParts(c.time);
    if (cNY.hour * 60 + cNY.minute > KZ_MAX_BREAKOUT_OPEN_MIN) break; // fuera de la ventana de apertura (v4.19): velas ordenadas, no hay más candidatas
    let dir = null;
    if (c.close > rangeHigh) dir = 'bull';
    else if (c.close < rangeLow) dir = 'bear';
    if (!dir) continue;
    if (h1Bias.bias === 'short' && dir === 'bull') continue; // rechazada por H1: no gasta la oportunidad
    if (h1Bias.bias === 'long' && dir === 'bear') continue;
    const vwapHere = vwapSeries[firstConfirmIdxInCandles + i];
    if (vwapHere != null) {
      if (dir === 'bull' && c.close <= vwapHere) continue; // rechazada por VWAP: no gasta la oportunidad
      if (dir === 'bear' && c.close >= vwapHere) continue;
    }
    const cAtr = calculateATR(candles.slice(0, firstConfirmIdxInCandles + i + 1)) || 0;
    const bodySize = Math.abs(c.close - c.open);
    const candleRange = c.high - c.low;
    const bodyOkAtr = !(cAtr > 0) || bodySize >= cAtr * KZ_MIN_BODY_RATIO_ATR;
    const bodyOkRange = !(candleRange > 0) || (bodySize / candleRange) >= KZ_MIN_BODY_RATIO_RANGE;
    if (!bodyOkAtr || !bodyOkRange) continue; // ruptura débil (mecha, sin cuerpo real): no gasta la oportunidad
    breakoutCandle = c; direction = dir; breakoutIdx = i;
    break;
  }
  if (!breakoutCandle) return result; // sin ruptura confirmada (y válida) todavía

  // v4.22 (5/11): ENTRADA EN EL RETESTEO del nivel roto (ver changelog de la v4.22).
  if (KZ_RETEST_ENTRY_ENABLED) {
    const atrR = calculateATR(candles) || 0;
    if (!(atrR > 0)) return result;
    const isBull = direction === 'bull';
    const level = isBull ? rangeHigh : rangeLow;
    const touchTol = atrR * KZ_RETEST_TOUCH_ATR;
    const lastSearchIdx = Math.min(confirmCandles.length - 1, breakoutIdx + KZ_RETEST_MAX_CANDLES);
    let retestIdx = -1;
    for (let j = breakoutIdx + 1; j <= lastSearchIdx; j++) {
      const c = confirmCandles[j];
      const backInside = isBull ? c.close <= level : c.close >= level;
      if (backInside) return result; // ruptura falsa: volvió a cerrar dentro del rango, no se opera
      const touched = isBull ? c.low <= level + touchTol : c.high >= level - touchTol;
      if (touched) { retestIdx = j; break; }
    }
    if (retestIdx === -1) return result;                     // todavía no volvió al nivel (o ya pasó la ventana)
    const retest = confirmCandles[retestIdx];
    if (retest !== last) return result;                      // el retesteo ya pasó antes, no repetir señal
    const vwapAtRetest = vwapSeries[firstConfirmIdxInCandles + retestIdx];
    if (vwapAtRetest != null && (isBull ? retest.close <= vwapAtRetest : retest.close >= vwapAtRetest)) return result; // perdió el VWAP
    const entryR = retest.close;
    const base = isBull ? Math.min(retest.low, level) : Math.max(retest.high, level);
    let slR = isBull ? base - atrR * KZ_RETEST_SL_ATR : base + atrR * KZ_RETEST_SL_ATR;
    let riskR = Math.abs(entryR - slR);
    if (riskR < atrR * KZ_RETEST_MIN_RISK_ATR) {
      riskR = atrR * KZ_RETEST_MIN_RISK_ATR;
      slR = isBull ? entryR - riskR : entryR + riskR;
    }
    if (riskR > atrR * KZ_RETEST_MAX_RISK_ATR) return result; // entrada lejos del nivel: no vale la pena
    result.bullish = isBull; result.bearish = !isBull;
    result.entry = entryR; result.sl = slR; result.mode = 'retest_confirmation';
    result.tp1 = isBull ? entryR + riskR * 1.5 : entryR - riskR * 1.5;
    result.tp2 = isBull ? entryR + riskR * 2 : entryR - riskR * 2;
    result.details.push(`Ruptura del ${isBull ? 'máximo' : 'mínimo'} de la vela 9:30-9:45 NY y retesteo sostenido del nivel (${level.toFixed(5)})`);
    return result;
  }

  if (breakoutCandle !== last) return result; // la ruptura ya pasó antes, no repetir señal

  // FIX (5/10, auditoría de rentabilidad): el SL quedaba exactamente en rangeLow/rangeHigh
  // — el extremo de UNA sola vela de 15 minutos (la de 9:30-9:45 NY), sin ningún colchón.
  // Mismo síntoma que ya se corrigió en session_breakout_vwap Modo B el 18/9 ("SL pegado a
  // la mecha de la vela, candidato fuerte al mal resultado histórico") y que supply_demand
  // nunca tuvo (siempre usó atr*0.2 de colchón).
  // FIX v4.18 (7/10, sesión Claude — decisión de Soy, punto 2 pendiente, investigación
  // externa de sistemas de NY Open Range Breakout documentados): la corrección del 5/10
  // seguía usando el rango COMPLETO (rangeLow/rangeHigh) como base del SL, ampliado con el
  // colchón de 0.25x ATR14. La literatura de ORB documentada usa el PUNTO MEDIO del rango
  // (50%) como SL, no el extremo opuesto completo — el rango completo + colchón arriesgaba
  // ~el doble por operación de lo que reportan esos sistemas, lo que explicaba buena parte
  // del -2.05R/13 operaciones de XAUUSD_kill_zone_ny además de la falta de filtro H1 (ver
  // arriba). Ahora el SL es el punto medio del rango de referencia + el mismo colchón de
  // 0.25x ATR14 (mismo criterio de colchón que ya usan las otras dos estrategias activas,
  // solo cambia el punto de partida del rango completo al 50%). No toca el gatillo de
  // entrada ni el rango de referencia — solo dónde se corta la pérdida.
  const atr = calculateATR(candles) || 0;
  const entry = last.close;
  const rangeMid = (rangeHigh + rangeLow) / 2;
  if (direction === 'bull') {
    result.bullish = true;
    result.sl = rangeMid - atr * 0.25;
    result.details.push('Ruptura confirmada del máximo de la vela 9:30-9:45 NY');
  } else {
    result.bearish = true;
    result.sl = rangeMid + atr * 0.25;
    result.details.push('Ruptura confirmada del mínimo de la vela 9:30-9:45 NY');
  }
  result.entry = entry;
  result.mode = 'breakout_confirmation';
  const risk = Math.abs(entry - result.sl);
  result.tp1 = result.bullish ? entry + risk * 1.5 : entry - risk * 1.5; // objetivo mínimo 1.5R
  result.tp2 = result.bullish ? entry + risk * 2 : entry - risk * 2;     // objetivo ideal 2R

  return result;
}

// ---------------------------------------------------------
// ESTRATEGIA: APERTURA DE LONDRES CON RETESTEO (london_open_retest) — v4.23, 5/11
// ---------------------------------------------------------
// Ver el detalle de decisiones en el changelog de la v4.23 (cabecera del archivo).
const LONDON_OPEN_RETEST_ENABLED = true;
const LONDON_OPEN_RETEST_SYMBOLS = ['EURUSD', 'GBPUSD', 'XAUUSD'];
const LO_RANGE_START_MIN = 8 * 60;            // 8:00 Londres
const LO_RANGE_END_MIN = 8 * 60 + 30;         // 8:30 Londres
const LO_MAX_BREAKOUT_OPEN_MIN = 9 * 60 + 30; // la vela de ruptura debe abrir antes de las 9:30 Londres
const LO_MAX_RANGE_ATR = 3;                   // rango de apertura mayor a 3 x ATR: no se opera
const LO_MIN_BODY_ATR = 0.6;
const LO_MIN_BODY_RANGE = 0.6;
const LO_RETEST_MAX_CANDLES = 8;
const LO_RETEST_TOUCH_ATR = 0.15;
const LO_RETEST_SL_ATR = 0.35;
const LO_MIN_RISK_ATR = 0.5;
const LO_MAX_RISK_ATR = 1.5;
const LO_TP1_R = 1.5;

function detectLondonOpenRetest(candles, htfCandles = null) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null, tp2: null, mode: null };
  if (!candles || candles.length < 30) return result;

  const h1Bias = getH1Bias(htfCandles);
  const last = candles[candles.length - 1];
  const lastLN = getLondonTimeParts(last.time);
  if (lastLN.weekday === 'Sat' || lastLN.weekday === 'Sun') return result;
  const nowMin = lastLN.hour * 60 + lastLN.minute;
  if (nowMin < LO_RANGE_END_MIN) return result; // el rango de apertura todavia no cerro

  // Velas del dia dentro de 8:00-8:30 Londres
  let ws = -1, we = -1;
  for (let i = candles.length - 1; i >= 0 && i >= candles.length - 200; i--) {
    const p = getLondonTimeParts(candles[i].time);
    if (p.dateKey !== lastLN.dateKey) break;
    const m = p.hour * 60 + p.minute;
    if (m >= LO_RANGE_START_MIN && m < LO_RANGE_END_MIN) {
      if (we === -1) we = i;
      ws = i;
    } else if (m < LO_RANGE_START_MIN) {
      break;
    }
  }
  if (ws === -1 || we === -1 || we - ws < 1) return result; // rango incompleto (faltan velas)
  const firstP = getLondonTimeParts(candles[ws].time);
  if (firstP.hour * 60 + firstP.minute !== LO_RANGE_START_MIN) return result;

  const atr = calculateATR(candles) || 0;
  if (!(atr > 0)) return result;

  const rangeCandles = candles.slice(ws, we + 1);
  const rangeHigh = Math.max(...rangeCandles.map(c => c.high));
  const rangeLow = Math.min(...rangeCandles.map(c => c.low));
  if ((rangeHigh - rangeLow) > atr * LO_MAX_RANGE_ATR) return result; // rango ya demasiado extendido

  // VWAP anclado a las 8:00 Londres (volumen real si existe; si no, promedio del precio tipico)
  const vw = new Array(candles.length).fill(null);
  let cumPV = 0, cumV = 0, cumTP = 0, cnt = 0;
  for (let i = ws; i < candles.length; i++) {
    const c = candles[i];
    const tp = (c.high + c.low + c.close) / 3;
    const v = c.volume || 0;
    cumPV += tp * v; cumV += v; cumTP += tp; cnt++;
    vw[i] = cumV > 0 ? cumPV / cumV : cumTP / cnt;
  }

  // Ruptura valida: primera vela posterior al rango que cierra fuera y pasa los filtros
  let breakoutIdx = -1, direction = null;
  for (let i = we + 1; i < candles.length; i++) {
    const c = candles[i];
    const cLN = getLondonTimeParts(c.time);
    if (cLN.dateKey !== lastLN.dateKey) break;
    if (cLN.hour * 60 + cLN.minute > LO_MAX_BREAKOUT_OPEN_MIN) break;
    let dir = null;
    if (c.close > rangeHigh) dir = 'bull';
    else if (c.close < rangeLow) dir = 'bear';
    if (!dir) continue;
    if (h1Bias.bias === 'short' && dir === 'bull') continue;
    if (h1Bias.bias === 'long' && dir === 'bear') continue;
    if (vw[i] != null) {
      if (dir === 'bull' && c.close <= vw[i]) continue;
      if (dir === 'bear' && c.close >= vw[i]) continue;
    }
    const cAtr = calculateATR(candles.slice(0, i + 1)) || 0;
    const body = Math.abs(c.close - c.open);
    const rng = c.high - c.low;
    if (cAtr > 0 && body < cAtr * LO_MIN_BODY_ATR) continue;
    if (rng > 0 && (body / rng) < LO_MIN_BODY_RANGE) continue;
    breakoutIdx = i; direction = dir;
    break;
  }
  if (breakoutIdx === -1) return result;

  const isBull = direction === 'bull';
  const level = isBull ? rangeHigh : rangeLow;
  const touchTol = atr * LO_RETEST_TOUCH_ATR;
  const lastSearchIdx = Math.min(candles.length - 1, breakoutIdx + LO_RETEST_MAX_CANDLES);
  let retestIdx = -1;
  for (let j = breakoutIdx + 1; j <= lastSearchIdx; j++) {
    const c = candles[j];
    const backInside = isBull ? c.close <= level : c.close >= level;
    if (backInside) return result; // ruptura falsa
    const touched = isBull ? c.low <= level + touchTol : c.high >= level - touchTol;
    if (touched) { retestIdx = j; break; }
  }
  if (retestIdx === -1) return result;
  if (retestIdx !== candles.length - 1) return result; // el retesteo ya paso: no repetir
  const retest = candles[retestIdx];
  if (vw[retestIdx] != null && (isBull ? retest.close <= vw[retestIdx] : retest.close >= vw[retestIdx])) return result;

  const entry = retest.close;
  const base = isBull ? Math.min(retest.low, level) : Math.max(retest.high, level);
  let sl = isBull ? base - atr * LO_RETEST_SL_ATR : base + atr * LO_RETEST_SL_ATR;
  let risk = Math.abs(entry - sl);
  if (risk < atr * LO_MIN_RISK_ATR) {
    risk = atr * LO_MIN_RISK_ATR;
    sl = isBull ? entry - risk : entry + risk;
  }
  if (risk > atr * LO_MAX_RISK_ATR) return result;

  result.bullish = isBull; result.bearish = !isBull;
  result.entry = entry; result.sl = sl; result.mode = 'london_retest';
  result.tp1 = isBull ? entry + risk * LO_TP1_R : entry - risk * LO_TP1_R;
  result.tp2 = null; // objetivo unico: cierra todo en TP1
  result.details.push(`Ruptura del ${isBull ? 'máximo' : 'mínimo'} del rango 8:00-8:30 de Londres y retesteo sostenido del nivel (${level.toFixed(5)})`);
  return result;
}
// ---------------------------------------------------------
// ESTRATEGIA: SESSION FALSE BREAKOUT / MEAN REVERSION (estilo Andrea Unger)
// ---------------------------------------------------------
// Agregada 10/9 a pedido de Soy, a partir de un video que atribuye una
// versión simplificada de este concepto al estilo cuantitativo de Andrea
// Unger. Reglas tal cual las especificó:
//   1. Rango de referencia = High/Low de la sesión anterior (ej. Londres).
//   2. Gatillo: una vela CIERRA por debajo del Low de esa sesión -> COMPRA
//      (se apuesta a que la ruptura es falsa). Cierra por encima del High
//      -> VENTA. Es lo opuesto de un breakout: acá se opera el fade.
//   3. Gestión: sin SL/TP fijo por %. Se mantiene hasta que el precio
//      cierra más allá del extremo OPUESTO del rango -> ahí se cierra y
//      se abre en sentido contrario (Stop & Reverse).
//
// Definición de "sesión anterior": se reutiliza la ventana de Córdoba
// 05:00-13:00 ya usada en isCordobaSessionWindow() para Session Breakout +
// VWAP (~equivalente a la sesión de Londres en UTC-3), en vez de inventar
// un segundo criterio de sesión en el mismo archivo.
//
// DECISIÓN EXPLÍCITA (Soy, vía Claude, 10/9): la regla original NO define
// stop loss — el propio pedido de Soy incluye la advertencia de que sin SL
// fijo un movimiento de tendencia fuerte puede generar drawdowns grandes
// antes de tocar el extremo opuesto. Se agrega un SL de protección (2x
// ATR14 desde la entrada) que NO es parte del método original de Unger —
// es un circuit-breaker de riesgo para que la posición tenga una cota de
// pérdida máxima y para que el resto del motor (rMultiple, autoTune,
// checkHistoryOutcomes) tenga un valor con el que trabajar, ya que todo el
// sistema de tracking asume sl/tp1 fijos. tp1 = extremo opuesto del rango
// (el verdadero punto de salida de la estrategia). No se implementa acá el
// Stop & Reverse automático (abrir la posición contraria en el mismo
// instante del cierre) — la señal contraria surge sola en el próximo ciclo
// cuando el precio cierre más allá del rango siguiente, con la misma
// lógica. Encadenar el reverse automático requeriría tocar
// checkHistoryOutcomes() en engine.js, fuera del alcance de esta entrega.
function detectSessionFalseBreakout(candles, asset) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null, tp2: null, mode: null };
  if (!candles || candles.length < 30) return result;

  const last = candles[candles.length - 1];
  const lastCB = getCordobaTimeParts(last.time);
  if (lastCB.weekday === 'Sat' || lastCB.weekday === 'Sun') return result;

  const sessionStartMin = 5 * 60;  // 05:00 Córdoba (~sesión de Londres en UTC-3)
  const sessionEndMin = 13 * 60;   // 13:00 Córdoba

  // Ubicar la ventana de sesión más reciente que ya cerró por completo
  // (mismo patrón de barrido hacia atrás que detectKillZoneNY).
  let windowStartIdx = -1, windowEndIdx = -1, windowDateKey = null;
  for (let i = candles.length - 1; i >= 0 && i >= candles.length - 400; i--) {
    const p = getCordobaTimeParts(candles[i].time);
    const m = p.hour * 60 + p.minute;
    if (m >= sessionStartMin && m < sessionEndMin) {
      if (windowEndIdx === -1) { windowEndIdx = i; windowDateKey = p.dateKey; }
      if (p.dateKey === windowDateKey) windowStartIdx = i;
    } else if (windowEndIdx !== -1 && p.dateKey !== windowDateKey) {
      break; // ya nos salimos del día de la sesión encontrada
    }
  }
  if (windowStartIdx === -1 || windowEndIdx === -1) return result;

  const windowCandles = candles.slice(windowStartIdx, windowEndIdx + 1);
  const rangeHigh = Math.max(...windowCandles.map(c => c.high));
  const rangeLow = Math.min(...windowCandles.map(c => c.low));

  // Velas posteriores al cierre de la sesión de referencia
  let confirmCandles = candles.slice(windowEndIdx + 1);
  // FIX (14/9): en FX/oro real (asset.is24h === false) una ruptura confirmada durante
  // la sesión asiática o la pre-Londres (baja liquidez, spreads más anchos) es mucho
  // menos confiable que la misma ruptura durante Londres/NY. Hallazgo respaldado por
  // literatura de mercado sobre false breakouts: las rupturas medidas en sesión
  // asiática o pre-Londres muestran una tasa de fallo meaningfully mayor porque el
  // spread se ensancha y hay menos participantes reales moviendo el precio. Coincide
  // con los datos reales: EURUSD (-6R, 0G/6P) y XAUUSD (-0.3R, 3G/7P) — ambos
  // is24h:false — son las dos combinaciones negativas de esta estrategia; BTCUSD/ETHUSD
  // (is24h:true, +3.85R y +7.97R) no tienen "horas flacas" reales en cripto, así que se
  // dejan sin acotar. Se restringe la confirmación al mismo día de la sesión de
  // referencia y antes de las 21:00 Córdoba (cierre aprox. de la sesión de NY, previo a
  // la ventana asiática de baja liquidez); si no hay ruptura confirmada en ese horario,
  // se espera a la sesión de Londres del día siguiente en vez de tomar una ruptura tardía.
  if (asset && asset.is24h === false) {
    const confirmEndMin = 21 * 60;
    confirmCandles = confirmCandles.filter(c => {
      const p = getCordobaTimeParts(c.time);
      return p.dateKey === windowDateKey && (p.hour * 60 + p.minute) < confirmEndMin;
    });
  }
  if (!confirmCandles.length) return result;

  let breakoutCandle = null, direction = null;
  for (const c of confirmCandles) {
    if (c.close < rangeLow) { breakoutCandle = c; direction = 'fade_low'; break; }
    if (c.close > rangeHigh) { breakoutCandle = c; direction = 'fade_high'; break; }
  }
  if (!breakoutCandle) return result;       // sin ruptura confirmada todavía
  if (breakoutCandle !== last) return result; // ruptura ya pasó antes, no repetir señal

  const entry = last.close;
  const atr = calculateATR(candles) || 0;
  const protectiveRisk = atr > 0 ? atr * 2 : Math.abs(rangeHigh - rangeLow) * 0.5; // fallback si ATR no calculable

  if (direction === 'fade_low') {
    // Cerró por debajo del Low de la sesión -> se apuesta a ruptura falsa -> COMPRA
    result.bullish = true;
    result.sl = entry - protectiveRisk;
    result.tp1 = rangeHigh; // extremo opuesto = salida real de la estrategia
    result.details.push(`Ruptura bajista fallida del mínimo de sesión (${rangeLow.toFixed(5)}) — fade hacia el máximo (${rangeHigh.toFixed(5)})`);
  } else {
    // Cerró por encima del High de la sesión -> VENTA
    result.bearish = true;
    result.sl = entry + protectiveRisk;
    result.tp1 = rangeLow;
    result.details.push(`Ruptura alcista fallida del máximo de sesión (${rangeHigh.toFixed(5)}) — fade hacia el mínimo (${rangeLow.toFixed(5)})`);
  }
  result.entry = entry;
  result.tp2 = null; // objetivo único = extremo opuesto, no un múltiplo de R inventado
  result.mode = 'session_false_breakout';
  result.details.push('SL de protección = 2x ATR14 (no forma parte del método original, agregado por gestión de riesgo)');

  return result;
}
// NOTA (16/9, plan de rentabilidad): Pivots Breakout & Reversal (antes acá) fue
// ELIMINADA DEL CÓDIGO por decisión explícita de Soy — no solo desactivada. Evidencia:
// 8.3% winrate (1G/11P) y -9.75R en el período 27/8-14/9, la peor combinación de toda
// la app, sin indicio de edge real en ningún activo. findStrictPivotHighs/Lows se
// conservan porque Divergencia RSI (detectRsiDivergence, más abajo) también las usa.

function findStrictPivotHighs(candles) {
  const pivots = [];
  for (let i = 4; i < candles.length - 2; i++) {
    const c = candles[i];
    let ok = true;
    for (let j = 1; j <= 4; j++) if (candles[i - j].high >= c.high) ok = false;
    for (let j = 1; j <= 2; j++) if (candles[i + j].high >= c.high) ok = false;
    if (ok) pivots.push({ index: i, price: c.high });
  }
  return pivots;
}

function findStrictPivotLows(candles) {
  const pivots = [];
  for (let i = 4; i < candles.length - 2; i++) {
    const c = candles[i];
    let ok = true;
    for (let j = 1; j <= 4; j++) if (candles[i - j].low <= c.low) ok = false;
    for (let j = 1; j <= 2; j++) if (candles[i + j].low <= c.low) ok = false;
    if (ok) pivots.push({ index: i, price: c.low });
  }
  return pivots;
}

// ---------------------------------------------------------
// ESTRATEGIA 3: PRICE ACTION + RSI + EMA (Bullish/Bearish Momentum)
// ---------------------------------------------------------
// Parámetros:
//   - EMA20, EMA50 (alineación de tendencia), RSI14
//   - Zona S/R: swing points de las últimas 40 velas
//   - Compra: EMA20>EMA50 + retest de EMA50 + retest de SOPORTE + RSI<=40 + vela alcista
//   - Venta:  EMA20<EMA50 + retest de EMA50 + retest de RESISTENCIA + RSI>=60 + vela bajista
//   - Filtro opcional de volumen (vela de entrada > promedio de 20)
//   - TP1 = riesgo x2 (RR 1:2) / TP2 = próxima zona S/R visible
//   - Salida alternativa por RSI: 60 (compra) / 40 (venta)

function findBrokenSRZones(candles, lookback = 40) {
  // Zonas simples: swing highs/lows recientes del rango analizado.
  const zones = [];
  const window = candles.slice(-lookback);
  for (let i = 2; i < window.length - 2; i++) {
    const c = window[i];
    const isSwingHigh = c.high > window[i - 1].high && c.high > window[i - 2].high && c.high > window[i + 1].high && c.high > window[i + 2].high;
    const isSwingLow = c.low < window[i - 1].low && c.low < window[i - 2].low && c.low < window[i + 1].low && c.low < window[i + 2].low;
    if (isSwingHigh) zones.push({ price: c.high, type: 'resistance' });
    if (isSwingLow) zones.push({ price: c.low, type: 'support' });
  }
  return zones;
}

function detectPriceActionRsiEma(candles) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null, tp2: null };
  if (!candles || candles.length < 60) return result;

  const ema20 = calculateEMASeries(candles, 20);
  const ema50 = calculateEMASeries(candles, 50);
  const rsi = calculateRSISeries(candles, 14);

  const i = candles.length - 1;
  const last = candles[i];
  const e20 = ema20[i], e50 = ema50[i], rsiNow = rsi[i];
  if (e20 === null || e50 === null || rsiNow === null) return result;

  const zones = findBrokenSRZones(candles);
  const tolerance = (Math.max(...candles.slice(-20).map(c => c.high)) - Math.min(...candles.slice(-20).map(c => c.low))) * 0.01;

  // Volumen: vela de entrada vs promedio de últimas 20
  const vols = candles.slice(-21, -1).map(c => c.volume || 0);
  const avgVol = vols.length ? vols.reduce((a, b) => a + b, 0) / vols.length : 0;
  const volOk = !avgVol || (last.volume || 0) > avgVol;

  // --- Lado BUY ---
  // CORREGIDO: antes se pedía una zona 'resistance' para comprar. Estaba
  // invertido: para un setup de compra hay que buscar confluencia con
  // SOPORTE, no con resistencia (comprar justo debajo de una resistencia
  // sin romper no tiene sentido dentro de la lógica de price action que
  // describe la propia estrategia).
  const bullEmaAligned = e20 > e50;
  const touchedEma50Bull = last.low <= e50 + tolerance || (last.open <= e50 + tolerance && last.close >= e50 - tolerance);
  const supportZoneBuy = zones.find(z => z.type === 'support' && Math.abs(last.close - z.price) <= tolerance * 3);
  const rsiOversold = rsiNow <= 40;

  if (bullEmaAligned && touchedEma50Bull && supportZoneBuy && rsiOversold && last.close > last.open && volOk) {
    result.bullish = true;
    result.entry = last.close;
    result.sl = last.low;
    result.details.push(`Momentum alcista: EMA20>EMA50, retest EMA50 y soporte (${supportZoneBuy.price.toFixed(2)}), RSI ${rsiNow.toFixed(1)} (<=40)`);
  }

  // --- Lado SELL (espejo) ---
  // CORREGIDO: antes se pedía una zona 'support' para vender, también
  // invertido respecto al lado BUY. Ahora pide RESISTENCIA para vender.
  const bearEmaAligned = e20 < e50;
  const touchedEma50Bear = last.high >= e50 - tolerance || (last.open >= e50 - tolerance && last.close <= e50 + tolerance);
  const resistanceZoneSell = zones.find(z => z.type === 'resistance' && Math.abs(last.close - z.price) <= tolerance * 3);
  const rsiOverbought = rsiNow >= 60;

  if (!result.bullish && bearEmaAligned && touchedEma50Bear && resistanceZoneSell && rsiOverbought && last.close < last.open && volOk) {
    result.bearish = true;
    result.entry = last.close;
    result.sl = last.high;
    result.details.push(`Momentum bajista: EMA20<EMA50, retest EMA50 y resistencia (${resistanceZoneSell.price.toFixed(2)}), RSI ${rsiNow.toFixed(1)} (>=60)`);
  }

  if (result.bullish || result.bearish) {
    const risk = Math.abs(result.entry - result.sl);
    result.tp1 = result.bullish ? result.entry + risk * 2 : result.entry - risk * 2; // Opción A: RR 1:2
    // Opción C como TP2: siguiente resistencia/soporte visible
    const nextLevel = result.bullish
      ? zones.filter(z => z.type === 'resistance' && z.price > result.entry).sort((a, b) => a.price - b.price)[0]
      : zones.filter(z => z.type === 'support' && z.price < result.entry).sort((a, b) => b.price - a.price)[0];
    result.tp2 = nextLevel ? nextLevel.price : result.tp1;
    result.rsiExitLevel = result.bullish ? 60 : 40; // Opción B: salir cuando RSI llegue a 60/40
  }

  return result;
}

// ---------------------------------------------------------
// ESTRATEGIA 4: SUPPLY AND DEMAND (Oferta y Demanda)
// ---------------------------------------------------------
// Parámetros:
//   - Timeframe principal (HTF): H1/H4 -> se usa htfCandles (pedirlos en engine.js)
//   - Timeframe de entrada: M15/M5 -> se usa `candles` (el timeframe activo del motor)
//   - Zona = vela base (cuerpo chico) antes de un impulso >= 1.5x ATR
//   - "Fresca" = 0-1 toques posteriores a su formación (más de eso se descarta)
//   - Confirmación de entrada: pin bar o engulfing en la zona, a favor de la
//     tendencia mayor (EMA20 vs EMA50 en HTF)
//   - SL detrás de la zona (+/- 0.2 ATR) / TP en la zona opuesta más cercana
//   - Filtro duro: se descarta la señal si el RR resultante es menor a 1:2

// Tope del cuerpo de la vela base de una zona, en múltiplos de ATR (mismo timeframe). Ajustable.
const SD_BASE_MAX_BODY_ATR = 0.5;

function findImpulseZones(candles, atr) {
  const zones = [];
  if (!candles || candles.length < 10 || !atr) return zones;
  for (let i = 2; i < candles.length - 1; i++) {
    const base = candles[i];
    const impulse = candles[i + 1];
    const baseBody = Math.abs(base.close - base.open);
    const impulseBody = Math.abs(impulse.close - impulse.open);
    if (impulseBody < atr * 1.5) continue; // no hubo impulso real
    if (baseBody > impulseBody * 0.5) continue; // la "base" no es lo bastante chica
    // v4.16 (S1): tope absoluto — con un impulso grande el 50% relativo dejaba pasar bases de >1 ATR.
    if (baseBody > atr * SD_BASE_MAX_BODY_ATR) continue;

    const zoneLow = Math.min(base.open, base.close, base.low);
    const zoneHigh = Math.max(base.open, base.close, base.high);

    if (impulse.close > impulse.open) {
      // impulso alcista -> la base queda como zona de DEMANDA
      zones.push({ type: 'demand', low: zoneLow, high: zoneHigh, formedAt: i, touches: 0 });
    } else if (impulse.close < impulse.open) {
      // impulso bajista -> la base queda como zona de OFERTA
      zones.push({ type: 'supply', low: zoneLow, high: zoneHigh, formedAt: i, touches: 0 });
    }
  }

  zones.forEach(zone => {
    for (let j = zone.formedAt + 2; j < candles.length; j++) {
      const c = candles[j];
      const touchedZone = c.low <= zone.high && c.high >= zone.low;
      if (touchedZone) zone.touches++;
    }
  });

  return zones.filter(z => z.touches <= 1);
}

function isPinBar(candle, direction) {
  const range = candle.high - candle.low;
  if (range <= 0) return false;
  const body = Math.abs(candle.close - candle.open);
  const upperWick = candle.high - Math.max(candle.open, candle.close);
  const lowerWick = Math.min(candle.open, candle.close) - candle.low;
  if (direction === 'bull') return lowerWick >= range * 0.55 && body <= range * 0.35;
  return upperWick >= range * 0.55 && body <= range * 0.35;
}

function isEngulfing(prev, last, direction) {
  if (direction === 'bull') {
    return last.close > last.open && prev.close < prev.open &&
      last.close >= prev.open && last.open <= prev.close;
  }
  return last.close < last.open && prev.close > prev.open &&
    last.open >= prev.close && last.close <= prev.open;
}

// CORREGIDO: antes era promedio simple de las últimas `period` True Range.
// Ahora es Wilder/RMA real (igual a TradingView/MT4/MT5): semilla = promedio
// simple de los primeros `period` TR, y de ahí en adelante suavizado
// exponencial atr = (atr*(period-1) + TR) / period.
function calculateATR(candleSet, period = 14) {
  if (!candleSet || candleSet.length < period + 1) return null;
  const trueRanges = [];
  for (let i = 1; i < candleSet.length; i++) {
    const h = candleSet[i].high, l = candleSet[i].low, pc = candleSet[i - 1].close;
    trueRanges.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  if (trueRanges.length < period) return null;
  let atr = trueRanges.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }
  return atr;
}

function detectSupplyDemand(candles, htfCandles) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null };
  if (!candles || candles.length < 15) return result;

  // ATR del timeframe de entrada (M15/M5): se usa para el colchón del SL, que es
  // relativo al precio actual, no a la formación de la zona.
  const atr = calculateATR(candles);
  if (!atr) return result;

  // CORREGIDO: antes se usaba el ATR de entrada también para calificar qué cuenta
  // como "impulso" en findImpulseZones, aunque la zona se busque en htfCandles
  // (H1/H4). Un ATR de M15 es mucho más chico que uno de H1, así que casi
  // cualquier vela de H1 superaba el umbral de 1.5x y calificaba como impulso,
  // inflando la cantidad de zonas detectadas. Ahora el ATR usado para detectar
  // impulsos se calcula sobre el mismo set de velas donde se buscan las zonas.
  const zoneSource = (htfCandles && htfCandles.length >= 15) ? htfCandles : candles;
  const zoneAtr = (zoneSource === candles) ? atr : calculateATR(zoneSource);
  if (!zoneAtr) return result;
  const zones = findImpulseZones(zoneSource, zoneAtr);
  if (!zones.length) return result;

  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2];

  let htfTrend = 'neutral';
  let htfFilterNote = null;
  if (htfCandles && htfCandles.length >= 50) {
    const ema20 = calculateEMASeries(htfCandles, 20);
    const ema50 = calculateEMASeries(htfCandles, 50);
    const i = htfCandles.length - 1;
    if (ema20[i] !== null && ema50[i] !== null) htfTrend = ema20[i] > ema50[i] ? 'bullish' : (ema20[i] < ema50[i] ? 'bearish' : 'neutral');
  } else if (htfCandles && htfCandles.length > 0) {
    // FIX (7.2, sesión 25/8): antes esto caía en 'neutral' en silencio (solo quedaba un
    // console.warn en logs de Render, invisible desde el panel). Ahora, si la señal
    // termina confirmando de todas formas, el aviso se agrega a result.details para que
    // se vea en la tarjeta de la señal en la app — no hay que ir a buscarlo a los logs.
    htfFilterNote = `⚠️ Filtro de tendencia H1 desactivado (${htfCandles.length}/50 velas H1 recibidas)`;
    console.warn(`[supply_demand] htfCandles insuficiente (${htfCandles.length} velas, se necesitan >=50) — filtro de tendencia mayor desactivado`);
  } else if (!htfCandles) {
    // FIX (7.2): antes este caso (sin ningún dato HTF, ni siquiera insuficiente) no
    // generaba ni siquiera el console.warn de arriba — era el más silencioso de los tres.
    htfFilterNote = '⚠️ Sin datos HTF (H1) disponibles — filtro de tendencia mayor desactivado';
    console.warn(`[supply_demand] sin htfCandles — filtro de tendencia mayor desactivado`);
  }

  const demandZones = zones.filter(z => z.type === 'demand').sort((a, b) => b.high - a.high);
  const supplyZones = zones.filter(z => z.type === 'supply').sort((a, b) => a.low - b.low);

  const priceInZone = (zone) => last.low <= zone.high && last.high >= zone.low;

  // --- Lado COMPRA: precio en zona de demanda + confirmación alcista ---
  const demandHit = demandZones.find(z => priceInZone(z));
  if (demandHit && htfTrend !== 'bearish') {
    const confirm = isPinBar(last, 'bull') || isEngulfing(prev, last, 'bull');
    if (confirm && last.close > last.open) {
      const oppositeSupply = supplyZones.find(z => z.low > last.close);
      if (oppositeSupply) {
        result.bullish = true;
        result.entry = last.close;
        result.sl = demandHit.low - atr * 0.2;
        result.tp1 = oppositeSupply.low;
        const risk = result.entry - result.sl;
        const reward = result.tp1 - result.entry;
        if (risk > 0 && reward / risk >= 2) {
          result.details.push(`Rebote alcista en demanda fresca (${demandHit.touches} toque previo), TP en oferta siguiente`);
          if (htfFilterNote) result.details.push(htfFilterNote);
        } else {
          result.bullish = false; // no cumple RR mínima 1:2
        }
      }
    }
  }

  // --- Lado VENTA: precio en zona de oferta + confirmación bajista ---
  if (!result.bullish) {
    const supplyHit = supplyZones.find(z => priceInZone(z));
    if (supplyHit && htfTrend !== 'bullish') {
      const confirm = isPinBar(last, 'bear') || isEngulfing(prev, last, 'bear');
      if (confirm && last.close < last.open) {
        const oppositeDemand = demandZones.find(z => z.high < last.close);
        if (oppositeDemand) {
          result.bearish = true;
          result.entry = last.close;
          result.sl = supplyHit.high + atr * 0.2;
          result.tp1 = oppositeDemand.high;
          const risk = result.sl - result.entry;
          const reward = result.entry - result.tp1;
          if (risk > 0 && reward / risk >= 2) {
            result.details.push(`Rechazo bajista en oferta fresca (${supplyHit.touches} toque previo), TP en demanda siguiente`);
            if (htfFilterNote) result.details.push(htfFilterNote);
          } else {
            result.bearish = false; // no cumple RR mínima 1:2
          }
        }
      }
    }
  }

  return result;
}

// ---------------------------------------------------------
// ESTRATEGIA 5: EMA CROSS SCALPING (EMA9/EMA21 + RSI + MACD + tendencia HTF)
// ---------------------------------------------------------
// Nota: la infografía de origen promociona "90% win rate" — eso es marketing
// de plantilla, no un resultado verificable. Se implementa la lógica tal
// cual el Pine Script (cruce + filtros RSI/MACD + TP 2% / SL 1% fijos).
// Parámetros: EMA9, EMA21, RSI14 (>50 compra / <50 venta), MACD(12,26,9)
// SL = 1x ATR14 / TP1 = 2x ATR14 (RR 1:2) — ver fix v4.7 más abajo.
// Fallback a 1%/2% fijo del precio SOLO si el ATR no es calculable ese ciclo.
//
// FIX (auditoría de estrategias, sesión 14/8): un cruce de EMA en aislamiento
// es un indicador rezagado — backtests cuantitativos publicados lo ubican
// cerca de 47-51% de winrate (cruce 50/200 EMA: 51%, PF 1.31; golden cross
// diario: 49%), contra 61-64% de las entradas por order block del framework
// SMC en el mismo dataset — prácticamente una moneda al aire una vez
// descontado el spread. Apilar más indicadores rezagados (ya tenía RSI+MACD)
// no corrige eso. Lo que sí tiene soporte es exigir que el cruce vaya a
// favor de la tendencia del timeframe mayor (HTF): ahí deja de ser "cruce
// de EMA como señal" y pasa a ser "cruce de EMA como confirmación de
// entrada dentro de una tendencia ya establecida", que es el uso de medias
// móviles con evidencia real detrás. Downgrade de disparador independiente
// a filtro de confluencia: si no hay htfCandles disponibles (falla el fetch,
// activo sin HTF_MAP), la estrategia queda desactivada ese ciclo — antes
// prefería una señal sin confirmar a ninguna señal, ahora es al revés.

// Devuelve 'up', 'down' o null (datos insuficientes) según la pendiente de
// la EMA50 del timeframe mayor. Se usa como filtro de confluencia para
// estrategias basadas en indicadores rezagados, que solo tienen buen
// respaldo cuando confirman una tendencia ya establecida, no cuando
// disparan en aislamiento.
function getHtfTrendDirection(htfCandles) {
  if (!htfCandles || htfCandles.length < 55) return null;
  const emaHtf = calculateEMASeries(htfCandles, 50);
  const i = htfCandles.length - 1;
  const now = emaHtf[i], back = emaHtf[i - 5];
  if (now === null || back === null) return null;
  if (now > back) return 'up';
  if (now < back) return 'down';
  return null;
}

// NOTA (16/9, plan de rentabilidad): EMA Cross Scalping (antes acá) fue ELIMINADA DEL
// CÓDIGO por decisión explícita de Soy. Evidencia: 27.3% winrate (3G/8P) y -3.27R en
// el período 27/8-14/9, sin indicio de edge sostenido — coincide con la literatura
// consultada sobre cruces de EMA en forex/oro/cripto líquidos (arbitrados por bots).
// getHtfTrendDirection() se conserva porque computeContextualScore() la sigue usando
// para el factor de alineación H1.

// ---------------------------------------------------------
// ESTRATEGIA 6: DIVERGENCIA RSI
// ---------------------------------------------------------
// Parámetros:
//   - RSI14 sobre los pivots estrictos de precio (findStrictPivotHighs/Lows,
//     ya usados por Pivots Breakout & Reversal) — a diferencia de esa
//     estrategia, acá la divergencia se mide contra RSI (no MACD) y no
//     requiere una barrida/falsa ruptura previa: es una señal independiente.
//   - Divergencia alcista: precio hace mínimo más bajo (PL actual < PL previo)
//     mientras el RSI hace mínimo más alto en esos mismos puntos.
//   - Divergencia bajista: precio hace máximo más alto (PH actual > PH previo)
//     mientras el RSI hace máximo más bajo en esos mismos puntos.
//   - Confirmación de entrada: el RSI tiene que cruzar de vuelta el nivel
//     30 (divergencia alcista) o 70 (divergencia bajista) en la vela actual,
//     con una vela de precio a favor (verde para alcista, roja para bajista).
//     Sin esa confirmación, la divergencia queda "abierta" y no dispara nada.
//   - SL: por debajo/encima del extremo de precio del pivot actual (con
//     colchón de 0.5%). TP1 = riesgo x2 (RR 1:2). TP2 = riesgo x3.
//
// FIX (auditoría de estrategias, sesión 14/8): la divergencia RSI sola tiene
// evidencia floja como disparador independiente — se vuelve mucho más
// confiable cuando el pivot de precio donde se mide la divergencia ocurre en
// un nivel realmente estirado, no en cualquier mínimo/máximo local menor. Se
// agrega como filtro de confluencia obligatorio que el precio en ESE pivot
// haya tocado o superado la banda de Bollinger (SMA20 +/- 2 desvíos)
// correspondiente — "divergencia + nivel estadísticamente extendido", no
// divergencia sola. Downgrade de disparador independiente a señal que exige
// confluencia con otro indicador antes de emitirse.

function detectRsiDivergence(candles) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null, tp2: null };
  if (!candles || candles.length < 60) return result;

  const rsi = calculateRSISeries(candles, 14);
  const { upper: bbUpper, lower: bbLower } = calculateBollingerSeries(candles, 20, 2);
  const i = candles.length - 1;
  const last = candles[i];
  const rsiNow = rsi[i], rsiPrev = rsi[i - 1];
  if (rsiNow === null || rsiPrev === null) return result;

  const PH = findStrictPivotHighs(candles);
  const PL = findStrictPivotLows(candles);

  // --- Divergencia alcista: precio LL, RSI HL, confirmación cruzando 30 al alza ---
  if (PL.length >= 2) {
    const lastPL = PL[PL.length - 1];
    const priorPL = PL[PL.length - 2];
    const rsiAtLast = rsi[lastPL.index];
    const rsiAtPrior = rsi[priorPL.index];
    const bbLowerAtPivot = bbLower[lastPL.index];
    const touchedLowerBand = bbLowerAtPivot !== null && lastPL.price <= bbLowerAtPivot;
    if (rsiAtLast !== null && rsiAtPrior !== null && touchedLowerBand) {
      const priceLL = lastPL.price < priorPL.price;
      const rsiHL = rsiAtLast > rsiAtPrior;
      const rsiCrossUp30 = rsiPrev <= 30 && rsiNow > 30;
      if (priceLL && rsiHL && rsiCrossUp30 && last.close > last.open) {
        result.bullish = true;
        result.entry = last.close;
        result.sl = Math.min(lastPL.price, last.low) * 0.995;
        result.details.push(`Divergencia alcista RSI en banda inferior de Bollinger: precio LL (${lastPL.price.toFixed(2)}) vs RSI HL (${rsiAtPrior.toFixed(1)}→${rsiAtLast.toFixed(1)}), confirmación cruzando 30`);
      }
    }
  }

  // --- Divergencia bajista: precio HH, RSI LH, confirmación cruzando 70 a la baja ---
  if (!result.bullish && PH.length >= 2) {
    const lastPH = PH[PH.length - 1];
    const priorPH = PH[PH.length - 2];
    const rsiAtLast = rsi[lastPH.index];
    const rsiAtPrior = rsi[priorPH.index];
    const bbUpperAtPivot = bbUpper[lastPH.index];
    const touchedUpperBand = bbUpperAtPivot !== null && lastPH.price >= bbUpperAtPivot;
    if (rsiAtLast !== null && rsiAtPrior !== null && touchedUpperBand) {
      const priceHH = lastPH.price > priorPH.price;
      const rsiLH = rsiAtLast < rsiAtPrior;
      const rsiCrossDown70 = rsiPrev >= 70 && rsiNow < 70;
      if (priceHH && rsiLH && rsiCrossDown70 && last.close < last.open) {
        result.bearish = true;
        result.entry = last.close;
        result.sl = Math.max(lastPH.price, last.high) * 1.005;
        result.details.push(`Divergencia bajista RSI en banda superior de Bollinger: precio HH (${lastPH.price.toFixed(2)}) vs RSI LH (${rsiAtPrior.toFixed(1)}→${rsiAtLast.toFixed(1)}), confirmación cruzando 70`);
      }
    }
  }

  if (result.bullish || result.bearish) {
    const risk = Math.abs(result.entry - result.sl);
    result.tp1 = result.bullish ? result.entry + risk * 2 : result.entry - risk * 2; // RR 1:2
    result.tp2 = result.bullish ? result.entry + risk * 3 : result.entry - risk * 3; // RR 1:3
  }

  return result;
}

// ---------------------------------------------------------
// ESTRATEGIA 7: BOLLINGER SQUEEZE BREAKOUT
// ---------------------------------------------------------
// Parámetros:
//   - Bandas de Bollinger: SMA20 +/- 2 desvíos estándar.
//   - "Squeeze" = el ancho de banda (bandwidth = (upper-lower)/sma) tocó,
//     en alguna de las últimas 5 velas, un valor dentro del 20% más bajo
//     de los últimos 60 anchos de banda — es decir, volatilidad
//     comprimida de forma inusual para ese activo en ese período.
//   - Ruptura: la vela actual cierra por fuera de la banda (arriba de la
//     superior para alcista, abajo de la inferior para bajista) mientras
//     que la vela anterior cerraba todavía adentro — señal de arranque
//     recién confirmado, no de un movimiento ya extendido.
//   - SL: banda media (SMA20). TP1 = riesgo x2 (RR 1:2). TP2 = riesgo x3.

function calculateBollingerSeries(candles, period = 20, mult = 2) {
  const closes = candles.map(c => c.close);
  const n = closes.length;
  const sma = calculateSMASeries(candles, period);
  const upper = new Array(n).fill(null);
  const lower = new Array(n).fill(null);
  const bandwidth = new Array(n).fill(null);
  for (let i = period - 1; i < n; i++) {
    if (sma[i] === null) continue;
    let sumSq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const d = closes[j] - sma[i];
      sumSq += d * d;
    }
    const std = Math.sqrt(sumSq / period);
    upper[i] = sma[i] + mult * std;
    lower[i] = sma[i] - mult * std;
    bandwidth[i] = sma[i] ? (upper[i] - lower[i]) / sma[i] : null;
  }
  return { sma, upper, lower, bandwidth };
}

// NOTA (16/9, plan de rentabilidad): Bollinger Squeeze Breakout (antes acá) fue
// ELIMINADA DEL CÓDIGO por decisión explícita de Soy. Evidencia: 26.7% winrate
// (4G/11P) y -1.85R en el período 27/8-14/9, mala en casi todo salvo BTC en el
// pasado — sin edge sostenido. calculateBollingerSeries() se conserva porque
// Divergencia RSI (detectRsiDivergence, más arriba) también la usa (banda superior/
// inferior como filtro de "nivel extendido").

// ---------------------------------------------------------
// ESTRATEGIA 8: ETH VWAP TREND SCALP (id: eth_vwap_scalp) — solo ETHUSD
// ---------------------------------------------------------
// Requiere htfCandles (H1) para el sesgo direccional. Corre sobre `candles`
// tal cual se le pasan al motor (M15 en esta versión — ver nota de
// integración: se decidió no agregar un fetch de M5 nuevo para no gastar
// cuota extra de Twelve Data, reutilizando el mismo timeframe base que ya
// usan las otras 7 estrategias).
// SETUP 1 (reclaim de VWAP): H1 a favor, VWAP con pendiente a favor, pullback
//   reciente hacia VWAP, vela de rechazo (mecha) que cierra del lado correcto.
// SETUP 2 (breakout de rango con VWAP a favor): consolidación reciente +
//   ruptura con cuerpo real, VWAP alineado con el sesgo H1.
function detectEthVwapScalp(candles, htfCandles) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null, tp2: null, mode: null, reason: null };
  if (!candles || candles.length < 60) { result.reason = 'Velas insuficientes'; return result; }

  const h1 = getH1Bias(htfCandles);
  if (h1.bias === 'no_trade') { result.reason = h1.reason; return result; }

  const { vwap } = calculateVWAPSeries(candles);
  const i = candles.length - 1;
  const last = candles[i];
  if (vwap[i] === null || vwap[i - 5] === null) { result.reason = 'VWAP no calculable aún'; return result; }

  const vwapSlopeUp = vwap[i] > vwap[i - 5];
  const vwapSlopeDown = vwap[i] < vwap[i - 5];

  // FIX (sesión 19/8): isPinBar() solo reconoce el string 'bull' para el lado alcista
  // (cualquier otro valor, incluido 'bullish', cae en su rama else = mecha superior =
  // forma bajista). Estaba llamado como isPinBar(last, 'bullish')/isPinBar(last,
  // 'bearish') acá abajo: el lado LONG (SETUP 1) pedía por error el patrón de vela
  // BAJISTA para confirmar una entrada alcista, así que casi nunca calzaba con un
  // reclaim de VWAP real — el lado SHORT no tenía el problema (coincidía con la rama
  // else por casualidad), pero se normalizó también a 'bear' por consistencia.
  // --- SETUP 1: reclaim de VWAP ---
  if (h1.bias === 'long' && vwapSlopeUp) {
    const pulledBack = candles[i - 1].close < candles[i - 1].open && candles[i - 2].close < candles[i - 2].open;
    const rejection = isPinBar(last, 'bull') && last.close > vwap[i];
    if (pulledBack && rejection) {
      result.bullish = true; result.mode = 'vwap_reclaim';
      result.entry = last.close;
      result.sl = last.low;
      const risk = result.entry - result.sl;
      result.tp1 = result.entry + risk * 1;   // 1R, cerrar parcial + BE
      result.tp2 = result.entry + risk * 2.5;
      result.details.push(`Reclaim VWAP: ${h1.reason}; pullback + rechazo alcista sobre VWAP (${vwap[i].toFixed(2)})`);
    }
  } else if (h1.bias === 'short' && vwapSlopeDown) {
    const pulledBack = candles[i - 1].close > candles[i - 1].open && candles[i - 2].close > candles[i - 2].open;
    const rejection = isPinBar(last, 'bear') && last.close < vwap[i];
    if (pulledBack && rejection) {
      result.bearish = true; result.mode = 'vwap_reclaim';
      result.entry = last.close;
      result.sl = last.high;
      const risk = result.sl - result.entry;
      result.tp1 = result.entry - risk * 1;
      result.tp2 = result.entry - risk * 2.5;
      result.details.push(`Reclaim VWAP: ${h1.reason}; pullback + rechazo bajista bajo VWAP (${vwap[i].toFixed(2)})`);
    }
  }

  // --- SETUP 2: breakout de rango con VWAP a favor ---
  if (!result.bullish && !result.bearish) {
    const lookback = 8; // ventana de consolidación (proxy de 30-60min en M5)
    const window = candles.slice(i - lookback, i);
    const rangeHigh = Math.max(...window.map(c => c.high));
    const rangeLow = Math.min(...window.map(c => c.low));
    const rangeSize = rangeHigh - rangeLow;
    const bodyReal = Math.abs(last.close - last.open) > rangeSize * 0.5;

    if (h1.bias === 'long' && vwapSlopeUp && vwap[i] <= rangeHigh && bodyReal && last.close > rangeHigh) {
      result.bullish = true; result.mode = 'range_breakout';
      result.entry = last.close;
      result.sl = Math.min(rangeHigh, last.low);
      const risk = result.entry - result.sl;
      result.tp1 = result.entry + Math.max(rangeSize, risk * 1.5);
      result.tp2 = result.entry + Math.max(rangeSize * 1.5, risk * 2);
      result.details.push(`Ruptura de rango (${lookback} velas) a favor de H1 alcista, VWAP alineado`);
    } else if (h1.bias === 'short' && vwapSlopeDown && vwap[i] >= rangeLow && bodyReal && last.close < rangeLow) {
      result.bearish = true; result.mode = 'range_breakout';
      result.entry = last.close;
      result.sl = Math.max(rangeLow, last.high);
      const risk = result.sl - result.entry;
      result.tp1 = result.entry - Math.max(rangeSize, risk * 1.5);
      result.tp2 = result.entry - Math.max(rangeSize * 1.5, risk * 2);
      result.details.push(`Ruptura de rango (${lookback} velas) a favor de H1 bajista, VWAP alineado`);
    }
  }

  if (!result.bullish && !result.bearish && !result.reason) result.reason = 'Sin pullback/ruptura válida sobre VWAP en este ciclo';
  return result;
}

// ---------------------------------------------------------
// ELIMINADAS (sesión 19/8, decisión del usuario): EUR London Pullback VWAP
// y XAU VWAP Reversion Scalp. Ambas dependían de calculateVWAPSeries() en
// EURUSD/XAUUSD, instrumentos OTC sin volumen de mercado centralizado — el
// VWAP caía a un fallback de promedio de precio típico (dato estimado, no
// real). El usuario prefiere que la app solo opere con datos reales.
// CORRECCIÓN (27/8, ver comentario dentro de calculateVWAPSeries): la
// justificación original de que "se mantiene eth_vwap_scalp porque ETHUSD sí
// tiene volumen real" era falsa — CoinGecko (proveedor real de ETHUSD) da
// volume:0 hardcodeado en /market_chart. eth_vwap_scalp quedó apagada
// (ETH_VWAP_SCALP_ENABLED = false) por el mismo motivo que las otras dos.
// ---------------------------------------------------------

// ---------------------------------------------------------
// ESTRATEGIA 9: ETH MOMENTUM BREAKOUT — ATR (id: eth_momentum_breakout) — solo ETHUSD
// ---------------------------------------------------------
// Agregada 29/8 a pedido del usuario, tras revisar strategyStatsBySymbol real:
// en ETHUSD las dos peores estrategias (bollinger_squeeze -12.32R, pivots_
// breakout_reversal -5.40R) son ambas de tipo reversión/contra-tendencia; la
// única positiva (ny_open_kill_zone, +1.78R) es de tipo momentum/continuación.
// Esta estrategia sigue esa misma línea, evitando a propósito el problema de
// VWAP: no usa volumen en absoluto, solo precio (OHLC) + ATR, que sí son datos
// reales en los 4 activos.
// Corre sobre `candles` (M15, mismo timeframe base que las otras 7 — no se
// agrega ningún fetch nuevo para no gastar cuota extra) y usa htfCandles (H1)
// solo para el sesgo direccional vía getH1Bias(), igual que ema_cross_scalping.
// LÓGICA:
//   1. Consolidación: rango (máximo-mínimo) de las últimas 20 velas (sin
//      contar la actual) <= 1.5x ATR14 — es decir, rango angosto relativo a
//      la volatilidad reciente, no un valor fijo en precio.
//   2. Ruptura: la vela actual cierra por fuera de ese rango, con cuerpo real
//      (no solo mecha) de al menos 50% de su rango total — filtra rupturas
//      débiles.
//   3. Confirmación H1: getH1Bias() debe coincidir con la dirección de la
//      ruptura (long solo si H1 alcista, short solo si H1 bajista) — sin
//      esto, no dispara. Si no hay coincidencia, no es "señal débil": es
//      directamente descartada, igual que en ema_cross_scalping.
//   4. SL: extremo opuesto del rango de consolidación, con un colchón de
//      0.25x ATR14 (mismo criterio de holgura por volatilidad que ya usa
//      pivots_breakout_reversal, a otra escala).
//   5. TP1 = 1:2, TP2 = 1:3 (mismo esquema de RR que bollinger_squeeze).
function detectEthMomentumBreakout(candles, htfCandles) {
  const result = { bullish: false, bearish: false, details: [], entry: null, sl: null, tp1: null, tp2: null };
  if (!candles || candles.length < 40) return result;

  const atr = calculateATR(candles, 14);
  if (atr === null || atr <= 0) return result;

  const i = candles.length - 1;
  const last = candles[i];
  const lookback = 20;
  const window = candles.slice(Math.max(0, i - lookback), i); // sin incluir la vela actual
  if (window.length < lookback) return result;

  const rangeHigh = Math.max(...window.map(c => c.high));
  const rangeLow = Math.min(...window.map(c => c.low));
  const rangeSize = rangeHigh - rangeLow;
  if (rangeSize > atr * 1.5) return result; // no hubo consolidación real, sin señal

  const candleRange = last.high - last.low;
  const body = Math.abs(last.close - last.open);
  const hasRealBody = candleRange > 0 && (body / candleRange) >= 0.5;
  if (!hasRealBody) return result;

  const h1 = getH1Bias(htfCandles);

  if (last.close > rangeHigh && h1.bias === 'long') {
    result.bullish = true;
    result.entry = last.close;
    result.sl = rangeLow - atr * 0.25;
    result.details.push(`Ruptura alcista de consolidación (rango ${rangeSize.toFixed(2)} <= 1.5x ATR14) con cuerpo real, a favor de H1 (${h1.reason})`);
  } else if (last.close < rangeLow && h1.bias === 'short') {
    result.bearish = true;
    result.entry = last.close;
    result.sl = rangeHigh + atr * 0.25;
    result.details.push(`Ruptura bajista de consolidación (rango ${rangeSize.toFixed(2)} <= 1.5x ATR14) con cuerpo real, a favor de H1 (${h1.reason})`);
  } else if ((last.close > rangeHigh || last.close < rangeLow) && h1.bias === 'no_trade') {
    result.details.push(`Ruptura detectada pero sin sesgo H1 claro (${h1.reason}) — descartada`);
  }

  if (result.bullish || result.bearish) {
    const risk = Math.abs(result.entry - result.sl);
    result.tp1 = result.bullish ? result.entry + risk * 2 : result.entry - risk * 2; // RR 1:2
    result.tp2 = result.bullish ? result.entry + risk * 3 : result.entry - risk * 3; // RR 1:3
  }

  return result;
}

// ---------------------------------------------------------
// SCORING CONTEXTUAL (v4.8, sesión 25/8 — Etapa 3)
// ---------------------------------------------------------
// Decisión explícita del usuario: arranca INFORMATIVO (se calcula y se muestra
// en la tarjeta/notificación), no filtra ni bloquea ninguna señal. Recién con
// datos reales de cuánto acierta el score se evalúa si conviene usarlo para
// filtrar — no tiene sentido apagar señales en base a un criterio sin validar.
//
// 4 factores, score 0-100 (base 50). Función pura: solo usa lo que ya recibe
// evaluateAll() más symbolStats (cierra el pendiente anotado en el punto 8 del
// changelog de este archivo — pasar el historial por símbolo+estrategia como
// parámetro nuevo, ya que esta función no tiene acceso directo a Supabase/state).
//   1. RR (reward/risk) de la señal.
//   2. Alineación con tendencia H1 (reutiliza getHtfTrendDirection).
//   3. Régimen de volatilidad: ATR actual vs ATR de referencia reciente (detecta
//      señales que nacen en medio de un pico de volatilidad tipo noticia).
//   4. Historial reciente de esa combinación símbolo+estrategia (wins/losses de
//      state.strategyStatsBySymbol, si hay al menos 5 operaciones cerradas).
//      v4.20 (4/11): solo suma el bonus por historial favorable; el castigo por historial
//      desfavorable está apagado (HISTORY_PENALTY_ENABLED = false).
// v4.20 (4/11): castigo por historial desfavorable APAGADO (ver encabezado). El bonus favorable sigue activo.
const HISTORY_PENALTY_ENABLED = false;
// NUEVO v4.21 (5/11): objetivo unico de session_breakout_vwap (modo 'breakout') en multiplos de R.
// null = salida anterior (TP1 1.5R / TP2 2R). Se aplica en evaluateAll DESPUES de calcular el puntaje.
let SBV_BREAKOUT_EXIT_R = 1;
function computeContextualScore({ direction, entry, sl, tp1, candles, htfCandles, strategyKey, symbolStats, newsContext }) {
  let score = 50;
  const details = [];

  if (entry != null && sl != null && tp1 != null) {
    const risk = Math.abs(entry - sl);
    const reward = Math.abs(tp1 - entry);
    if (risk > 0) {
      // FIX (7/10): tolerancia de redondeo decimal. Con tp1 = entry ± risk*1.5, el cociente
      // reward/risk da 1.4999999999999998 en ~26% de los casos y caía en 'RR ajustado' (-10)
      // aunque el RR fuera exactamente 1.5. Se suma 1e-9 solo para la comparación.
      const rr = reward / risk + 1e-9;
      if (rr >= 2) { score += 10; details.push(`Score: RR favorable (1:${rr.toFixed(1)})`); }
      else if (rr < 1.5) { score -= 10; details.push(`Score: RR ajustado (1:${rr.toFixed(1)})`); }
    }
  }

  const htfTrend = getHtfTrendDirection(htfCandles);
  if (htfTrend) {
    const aligned = (direction === 'long' && htfTrend === 'up') || (direction === 'short' && htfTrend === 'down');
    if (aligned) { score += 15; details.push('Score: a favor de la tendencia H1'); }
    else { score -= 15; details.push('Score: en contra de la tendencia H1'); }
  }

  const atrNow = calculateATR(candles);
  if (atrNow && candles && candles.length >= 40) {
    const atrPrior = calculateATR(candles.slice(0, candles.length - 14));
    if (atrPrior) {
      const ratio = atrNow / atrPrior;
      if (ratio > 1.8) { score -= 10; details.push('Score: volatilidad muy por encima de lo reciente (posible noticia)'); }
      else if (ratio < 0.6) { score += 5; details.push('Score: volatilidad comprimida respecto a lo reciente'); }
    }
  }

  // FIX (1/9): antes el factor de historial usaba un corte binario (total >= 5) sin
  // ponderar por tamaño de muestra — con 5-6 operaciones cerradas ya aplicaba el
  // castigo/bonus completo (+10/-15), tratando un winrate estadísticamente poco
  // confiable (con n=6 el intervalo de confianza real ronda 10%-65%) como si fuera
  // certeza. Esto generaba una espiral: historial malo (aún con muestra chica) -> score
  // bajo -> la estrategia no vuelve a operar -> nunca junta más muestra -> queda
  // castigada indefinidamente. Corregido reusando el mismo shrinkage bayesiano que ya
  // usa runAutoTune() en engine.js (mismo K=15, mismo criterio en todo el motor en vez
  // de dos lógicas distintas para el mismo problema): el peso escala de forma gradual
  // con el tamaño de muestra en vez de un corte de golpe, y el mínimo para que el
  // factor participe sube de 5 a 10 (alineado con CONFIG.AUTO_TUNE.minSampleSize).
  if (symbolStats && strategyKey && symbolStats[strategyKey]) {
    const s = symbolStats[strategyKey];
    const total = (s.wins || 0) + (s.losses || 0);
    if (total >= 10) {
      const wr = s.wins / total;
      const shrinkageK = 15;
      const sampleWeight = total / (total + shrinkageK);
      if (wr >= 0.55) {
        const bonus = Math.round(10 * sampleWeight);
        score += bonus;
        details.push(`Score: historial reciente favorable (${s.wins}G/${s.losses}P, peso muestra ${sampleWeight.toFixed(2)})`);
      } else if (HISTORY_PENALTY_ENABLED && wr <= 0.35) {
        const penalty = Math.round(15 * sampleWeight);
        score -= penalty;
        details.push(`Score: historial reciente desfavorable (${s.wins}G/${s.losses}P, peso muestra ${sampleWeight.toFixed(2)})`);
      }
    }
  }

  // v4.8: newsContext = evento real de alto impacto (USD) dentro de ±60min, calculado
  // en engine.js (NewsCalendar, feed ForexFactory) y pasado acá vía evaluateAll(). A
  // diferencia del proxy de ATR de arriba ("posible noticia", ya inferido después del
  // hecho por el salto de volatilidad), esto es un dato real y puede anticiparse ANTES
  // de que el precio se mueva. Puramente informativo — mismo criterio que el resto del
  // score: ajusta, no filtra ni bloquea la señal (decisión explícita de Soy).
  if (newsContext) {
    const penalty = Math.abs(newsContext.minutesAway) <= 20 ? 20 : 10;
    score -= penalty;
    const when = newsContext.minutesAway >= 0
      ? `en ${newsContext.minutesAway}min`
      : `hace ${Math.abs(newsContext.minutesAway)}min`;
    details.push(`Score: noticia de alto impacto cerca (${newsContext.title}, ${when})`);
  }

  return { score: Math.max(0, Math.min(100, Math.round(score))), details };
}

// ---------------------------------------------------------
// EVALUACIÓN CONJUNTA (independiente, sin pasar por evalSide)
// ---------------------------------------------------------



// CORREGIDO: antes cada detectX() se llamaba directo. Si una explotaba
// (dato faltante, undefined.high, etc.), se perdían las señales de las 7
// estrategias de ese ciclo para ese símbolo, no solo la que falló. safeRun
// aísla cada llamada: si una tira excepción, se loguea y las otras 6 siguen.
function safeRun(strategyName, fn, ...args) {
  try {
    return fn(...args);
  } catch (err) {
    console.warn(`[custom-strategies] ${strategyName} falló, se omite este ciclo: ${err.message}`);
    return { bullish: false, bearish: false, details: [] };
  }
}

// Sección 13 (27/8): piso mínimo de confianza, decidido por el usuario en 55% —
// razonamiento: con 5-6 factores en computeContextualScore(), 50% (mitad de la escala)
// deja pasar señales con apenas mayoría simple a favor; 55% exige una mayoría algo más
// clara sin ser tan exigente como para dejar la app sin señales antes de tener datos
// reales del filtro en producción. Se puede pasar como parámetro desde engine.js
// (CONFIG.MIN_CONFIDENCE_SCORE) — este valor es solo el default si no se pasa nada.
const DEFAULT_MIN_CONFIDENCE_SCORE = 55;

function evaluateAll(candles, symbol, asset, htfCandles = null, symbolStats = null, newsContext = null, minConfidenceScore = null) {
  const signals = [];

  // v4.23 (5/11): Apertura de Londres con retesteo (EURUSD, GBPUSD, XAUUSD).
  if (LONDON_OPEN_RETEST_ENABLED && LONDON_OPEN_RETEST_SYMBOLS.includes(symbol)) {
    const lo = safeRun('london_open_retest', detectLondonOpenRetest, candles, htfCandles);
    if (lo.bullish || lo.bearish) {
      signals.push({
        strategy: 'london_open_retest', label: 'Apertura de Londres (8:00)',
        direction: lo.bullish ? 'long' : 'short', entry: lo.entry, sl: lo.sl, tp1: lo.tp1, tp2: lo.tp2,
        details: lo.details, mode: lo.mode, independent: true
      });
    }
  }

  if (KILL_ZONE_NY_SYMBOLS.includes(symbol)) {
    const kz = safeRun('kill_zone_ny', detectKillZoneNY, candles, htfCandles);
    if ((kz.bullish || kz.bearish) && !(kz.bullish && KILL_ZONE_NY_ONLY_SHORT_SYMBOLS.includes(symbol))) {
      signals.push({
        strategy: 'kill_zone_ny', label: 'Kill Zone Apertura NY (9:30 AM)',
        direction: kz.bullish ? 'long' : 'short', entry: kz.entry, sl: kz.sl, tp1: kz.tp1, tp2: kz.tp2,
        details: kz.details, independent: true
      });
    }
  }

  // Pivots Breakout & Reversal eliminada del código (16/9, plan de rentabilidad) —
  // ver nota junto a findStrictPivotHighs/Lows en la sección de indicadores.

  const pa = PRICE_ACTION_RSI_EMA_ENABLED ? safeRun('price_action_rsi_ema', detectPriceActionRsiEma, candles) : { bullish: false, bearish: false };
  if (pa.bullish || pa.bearish) {
    signals.push({
      strategy: 'price_action_rsi_ema', label: 'Price Action + RSI + EMA',
      direction: pa.bullish ? 'long' : 'short', entry: pa.entry, sl: pa.sl, tp1: pa.tp1, tp2: pa.tp2,
      rsiExitLevel: pa.rsiExitLevel, details: pa.details, independent: true
    });
  }

  const sd = safeRun('supply_demand', detectSupplyDemand, candles, htfCandles);
  if (sd.bullish || sd.bearish) {
    signals.push({
      strategy: 'supply_demand', label: 'Supply and Demand',
      direction: sd.bullish ? 'long' : 'short', entry: sd.entry, sl: sd.sl, tp1: sd.tp1,
      details: sd.details, independent: true
    });
  }

  // EMA Cross Scalping y Bollinger Squeeze Breakout eliminadas del código (16/9,
  // plan de rentabilidad) — ver notas junto a getHtfTrendDirection() y
  // calculateBollingerSeries() más arriba.

  const rsiDiv = RSI_DIVERGENCE_ENABLED ? safeRun('rsi_divergence', detectRsiDivergence, candles) : { bullish: false, bearish: false };
  if (rsiDiv.bullish || rsiDiv.bearish) {
    signals.push({
      strategy: 'rsi_divergence', label: 'Divergencia RSI',
      direction: rsiDiv.bullish ? 'long' : 'short', entry: rsiDiv.entry, sl: rsiDiv.sl, tp1: rsiDiv.tp1, tp2: rsiDiv.tp2,
      details: rsiDiv.details, independent: true
    });
  }

  // Las siguientes son específicas de ciertos símbolos (a diferencia de Kill Zone y
  // Supply and Demand, que corren en los 4 activos): quedan filtradas por `symbol` acá mismo.
  // v4.9 (27/8): eth_vwap_scalp NO está en engine.js CONFIG.ENABLED_STRATEGIES
  // (whitelist real de 5) — su resultado siempre se descartaba después, pero
  // calculateVWAPSeries() se seguía ejecutando en cada ciclo para ETHUSD,
  // gastando cómputo y generando el warning "VWAP sin volumen confiable" en
  // logs de forma constante, sin ningún efecto en señales reales. Se corta acá,
  // en origen. IMPORTANTE: este flag debe reflejar manualmente si 'eth_vwap_scalp'
  // está en CONFIG.ENABLED_STRATEGIES de engine.js — no se leen entre sí.
  // Si se reincorpora eth_vwap_scalp a la whitelist, cambiar esto a true.
if (ETH_VWAP_SCALP_ENABLED && symbol === 'ETHUSD') {
    const ethVwap = safeRun('eth_vwap_scalp', detectEthVwapScalp, candles, htfCandles);
    if (ethVwap.bullish || ethVwap.bearish) {
      signals.push({
        strategy: 'eth_vwap_scalp', label: 'ETH VWAP Trend Scalp',
        direction: ethVwap.bullish ? 'long' : 'short', entry: ethVwap.entry, sl: ethVwap.sl, tp1: ethVwap.tp1, tp2: ethVwap.tp2,
        details: ethVwap.details, mode: ethVwap.mode, independent: true
      });
    }
  }

  // v4.10 (29/8): ESTRATEGIA NUEVA — ver justificación completa junto a
  // detectEthMomentumBreakout() más arriba. Mismo patrón de filtro por
  // símbolo que eth_vwap_scalp.
  if (ETH_MOMENTUM_BREAKOUT_ENABLED && symbol === 'ETHUSD') {
    const ethMom = safeRun('eth_momentum_breakout', detectEthMomentumBreakout, candles, htfCandles);
    if (ethMom.bullish || ethMom.bearish) {
      signals.push({
        strategy: 'eth_momentum_breakout', label: 'ETH Momentum Breakout (ATR)',
        direction: ethMom.bullish ? 'long' : 'short', entry: ethMom.entry, sl: ethMom.sl, tp1: ethMom.tp1, tp2: ethMom.tp2,
        details: ethMom.details, independent: true
      });
    }
  }

  // Filtro por símbolo (mismo patrón que eth_vwap_scalp/eth_momentum_breakout arriba):
  // SESSION_BREAKOUT_VWAP_SYMBOLS (EURUSD, XAUUSD, GBPUSD).
  if (SESSION_BREAKOUT_VWAP_ENABLED && SESSION_BREAKOUT_VWAP_SYMBOLS.includes(symbol)) {
    const sbv = safeRun('session_breakout_vwap', detectSessionBreakoutVwap, candles, htfCandles);
    if (sbv.bullish || sbv.bearish) {
      signals.push({
        strategy: 'session_breakout_vwap', label: 'Session Breakout + VWAP Reversion',
        direction: sbv.bullish ? 'long' : 'short', entry: sbv.entry, sl: sbv.sl, tp1: sbv.tp1, tp2: sbv.tp2,
        details: sbv.details, mode: sbv.mode, independent: true
      });
    }
  }

  // Session False Breakout / Mean Reversion (10/9). NUEVO (16/9, plan de
  // rentabilidad): restringida a BTCUSD/ETHUSD. Antes corría en los 4 activos;
  // evidencia del período 27/8-14/9: -3.89R (1G/6P) en EURUSD y -0.3R (3G/7P) en
  // XAUUSD (ambos is24h:false), contra +3.85R (BTCUSD) y +7.97R (ETHUSD, ambos
  // is24h:true) — coincide con el propio filtro de horas flacas que ya tiene esta
  // función para activos is24h:false (ver más arriba): en FX/oro real, incluso
  // acotando la confirmación a la sesión de Londres/NY, la estrategia sigue sin
  // edge; se saca del todo en vez de seguir parcheando el filtro horario.
 if (SESSION_FALSE_BREAKOUT_ENABLED && SESSION_FALSE_BREAKOUT_SYMBOLS.includes(symbol)) {
  const sfb = safeRun('session_false_breakout', detectSessionFalseBreakout, candles, asset);
  if (sfb.bullish || sfb.bearish) {
    signals.push({
      strategy: 'session_false_breakout', label: 'Session False Breakout (Andrea Unger)',
      direction: sfb.bullish ? 'long' : 'short', entry: sfb.entry, sl: sfb.sl, tp1: sfb.tp1, tp2: sfb.tp2,
      details: sfb.details, mode: sfb.mode, independent: true
    });
  }
  }

  // Score contextual (sección 13, 27/8: pasó de informativo a filtro real — a pedido
  // explícito del usuario. Antes solo se mostraba, no descartaba nada). Se calcula acá,
  // en un solo lugar, para las señales que efectivamente dispararon este ciclo, en vez
  // de repetir la llamada dentro de cada detectX().
  signals.forEach(sig => {
    const { score, details: scoreDetails } = computeContextualScore({
      direction: sig.direction, entry: sig.entry, sl: sig.sl, tp1: sig.tp1,
      candles, htfCandles, strategyKey: sig.strategy, symbolStats, newsContext
    });
    sig.confidence = score;
    sig.details = (sig.details || []).concat(scoreDetails);
    // v4.21 (5/11): salida unica en +1R para session_breakout_vwap en modo breakout. Va DESPUES del
    // puntaje a proposito (ver el changelog: con tp1 en 1R el puntaje restaria 10 por RR ajustado).
    if (SBV_BREAKOUT_EXIT_R && sig.strategy === 'session_breakout_vwap' && sig.mode === 'breakout' &&
        sig.entry != null && sig.sl != null) {
      const riskDist = Math.abs(sig.entry - sig.sl);
      if (riskDist > 0) {
        sig.tp1 = sig.direction === 'long' ? sig.entry + riskDist * SBV_BREAKOUT_EXIT_R : sig.entry - riskDist * SBV_BREAKOUT_EXIT_R;
        sig.tp2 = null;
        sig.details = (sig.details || []).concat([`Salida: objetivo único en +${SBV_BREAKOUT_EXIT_R}R (cierra todo)`]);
      }
    }
  });

  // Sección 13 (27/8): piso mínimo de confianza — decidido por el usuario, no
  // propuesto por el motor. Señal descartada acá NUNCA llega a resolveCustomSignal()
  // en engine.js (que es quien guarda historial, dispara push y marca cooldown) —
  // filtrar antes del return es lo que garantiza que una señal por debajo del piso
  // no deje rastro y no bloquee el cooldown de una señal mejor en el próximo ciclo.
  const minConfidence = (typeof minConfidenceScore === 'number') ? minConfidenceScore : DEFAULT_MIN_CONFIDENCE_SCORE;
  const passed = [];
  signals.forEach(sig => {
    if (sig.confidence < minConfidence) {
      const factores = (sig.details || []).filter(d => typeof d === 'string' && d.startsWith('Score:')).join(' | ');
      console.log(`[CONFIANZA] ${sig.strategy} en ${symbol} descartada — confianza ${sig.confidence}% < piso ${minConfidence}%${factores ? ' — ' + factores : ' — sin factores de ajuste (base 50)'}`);
    } else {
      passed.push(sig);
    }
  });

  return passed;
}

// v4.24 (6/11): cambia kzRetest / sbvExitR SOLO mientras dura fn (sincronica) y los restaura siempre.
function withBacktestFlags(flags, fn) {
  const prev = { kz: KZ_RETEST_ENTRY_ENABLED, sbv: SBV_BREAKOUT_EXIT_R, sbvFirst: SBV_FIRST_BREAKOUT_ONLY };
  try {
    if (flags && flags.kzRetest !== undefined) KZ_RETEST_ENTRY_ENABLED = !!flags.kzRetest;
    if (flags && flags.sbvExitR !== undefined) SBV_BREAKOUT_EXIT_R = flags.sbvExitR;
    if (flags && flags.sbvFirstBreakout !== undefined) SBV_FIRST_BREAKOUT_ONLY = !!flags.sbvFirstBreakout; // v4.25
    return fn();
  } finally {
    KZ_RETEST_ENTRY_ENABLED = prev.kz;
    SBV_BREAKOUT_EXIT_R = prev.sbv;
    SBV_FIRST_BREAKOUT_ONLY = prev.sbvFirst;
  }
}

module.exports = {
  evaluateAll,
  computeContextualScore,
  detectKillZoneNY,
  detectPriceActionRsiEma,
  detectSupplyDemand,
  detectRsiDivergence,
  detectEthVwapScalp,
  detectEthMomentumBreakout,
  detectSessionBreakoutVwap,
  detectSessionFalseBreakout,
  calculateRSISeries,
  calculateMACDSeries,
  calculateSMASeries,
  calculateEMASeries,
  calculateBollingerSeries,
  calculateVWAPSeries,
  getH1Bias,
  // FIX (auditoría 18/9): se exportan para que engine.js pueda validarlos contra
  // CONFIG.ENABLED_STRATEGIES al arrancar (ver assertStrategyFlagsSync() en engine.js).
  // Antes la sincronización era manual sin lectura cruzada entre archivos — la misma
  // clase de error que ya causó el bug de STRATEGY_RISK_WEIGHT con la key vieja.
  ETH_VWAP_SCALP_ENABLED,
  ETH_MOMENTUM_BREAKOUT_ENABLED,
  SESSION_FALSE_BREAKOUT_ENABLED,
  PRICE_ACTION_RSI_EMA_ENABLED,
  RSI_DIVERGENCE_ENABLED,
  // NUEVO (26/9): faltaba exportar este flag — SESSION_BREAKOUT_VWAP_SYMBOLS ya se
  // exportaba, pero no ENABLED. Sin esto, el nuevo check de assertStrategyFlagsSync()
  // en engine.js (26/9) hubiera comparado contra undefined y tirado el servidor abajo
  // al arrancar.
  SESSION_BREAKOUT_VWAP_ENABLED,
  SESSION_BREAKOUT_VWAP_SYMBOLS,
  // NUEVO v4.23 (5/11): london_open_retest — el flag se exporta para assertStrategyFlagsSync() de engine.js.
  detectLondonOpenRetest,
  LONDON_OPEN_RETEST_ENABLED,
  LONDON_OPEN_RETEST_SYMBOLS,
  // NUEVO v4.24 (6/11): lo usa backtest-report.js para correr el codigo actual y el anterior sobre los mismos datos.
  withBacktestFlags
};


// ============================================================
// CHANGELOG DE ESTA REVISIÓN
// ============================================================
// 1. [Price Action + RSI + EMA] Se corrigió el filtro de zona invertido:
//    ahora COMPRA busca soporte y VENTA busca resistencia (antes era al revés).
// 2. [Price Action + RSI + EMA] Se eliminó la variable muerta `confirmBull`
//    que se calculaba pero nunca se usaba.
// 3. [Kill Zone NY — OBSOLETO, ver ítem 7] Este ítem describía la ventana
//    "10:30-11:00" de la versión anterior en hora Argentina. Quedó huérfano:
//    el ítem 7 de este mismo changelog reemplazó esa estrategia por
//    completo, y la ventana real ahora es 9:30-9:45 hora de Nueva York.
//    Se deja el texto original solo como referencia histórica de qué se
//    corrigió en su momento, no describe el código actual.
// 4. [Kill Zone NY — OBSOLETO, ver ítem 7] Mismo caso: mencionaba la vela
//    de apertura "(10:30)", también de la versión anterior. La vela de
//    apertura real ahora es 9:30 NY (ver detectNYOpenKillZone).
// 5. [Integración] El ejemplo de llamada a evaluateAll() ahora incluye el
//    parámetro htfCandles, necesario para que Supply and Demand aplique
//    el filtro de tendencia mayor.
// 6. [Indicadores] Se eliminó la función duplicada calculateEMASeriesFromIndex0,
//    unificada con calculateEMASeries (calculateMACDSeries ahora la reutiliza).
// 7. [Kill Zone] REEMPLAZADA por completo. La versión anterior ("Zona de
//    Caza") mezclaba esta idea con Silver Bullet de ICT, filtro MACD
//    obligatorio y una modalidad de continuación con Order Block/FVG que
//    no forman parte del método real de la infografía, además de usar un
//    offset fijo de Argentina que fallaba en horario de invierno de EE.UU.
//    Ahora detectNYOpenKillZone() implementa exactamente lo que muestra
//    la infografía: vela única 9:30-9:45 hora real de Nueva York, entrada
//    en la confirmación de ruptura (sin retest obligatorio), SL del otro
//    lado del rango, TP 1.5R-2R. Nada más.
// 8. [NUEVO] Se agregaron 3 estrategias específicas por símbolo, cada una
//    limitada a un solo activo dentro de evaluateAll() vía el parámetro
//    `symbol` (a diferencia de las demás, que corren en los 4 activos):
//    - eth_vwap_scalp (ETHUSD): reclaim de VWAP o breakout de rango, con
//      sesgo H1 (EMA20/EMA50) obligatorio. Usa htfCandles, ya disponible.
//    - eur_london_pullback_vwap (EURUSD): pullback a VWAP durante sesión
//      de Londres, con sesgo H1 y estructura de mercado (pivots).
//    - xau_vwap_reversion (XAUUSD): reversión tras extensión extrema desde
//      VWAP (barrida de banda + RSI(2) + confirmación EMA9/EMA21), con
//      filtro explícito de RR mínimo 1:1.5 (a diferencia de la mayoría de
//      las otras estrategias, acá si no se cumple se descarta la señal).
//    NOTA: esta entrega parte de la versión real subida a GitHub el 19/8
//    (que ya incluía los fixes de confluencia HTF en EMA Cross Scalping y
//    de banda de Bollinger en Divergencia RSI aplicados en otra sesión) —
//    esos dos fixes NO se tocaron, solo se agregaron las 3 estrategias
//    nuevas encima.
//    NOTA DE INTEGRACIÓN — decisiones tomadas explícitamente con el usuario:
//    (a) Las tres corren sobre el mismo timeframe base que ya se pasa a
//        evaluateAll() (M15 en producción), no se agregó un fetch nuevo de
//        M5 para no consumir cuota extra de Twelve Data.
//    (b) calculateVWAPSeries() usa volumen real cuando está disponible
//        (ETHUSD vía Binance/CoinGecko) y cae automáticamente a un promedio
//        de precio típico si el volumen acumulado del día da 0 (caso
//        esperable en EURUSD/XAUUSD, instrumentos OTC sin volumen de
//        mercado centralizado) — con console.warn para verificar en
//        producción cuál de los dos modos está usando cada símbolo.
//    PENDIENTE (no implementado en este archivo, requiere cambios en
//    engine.js): las reglas de gestión de riesgo por sesión/día que pedía
//    el usuario para estas 3 estrategias (máx. 3 señales por sesión, pausa
//    tras 2 stops seguidos, corte tras 3 stops o -2% acumulado en el día)
//    no se pueden calcular acá adentro — estas funciones son puras
//    (dependen solo de las velas recibidas) y no tienen acceso al
//    historial de señales cerradas del día. Esa info ya existe en Supabase
//    (`closed_signals:YYYY-MM-DD`, ver server.js), así que la forma de
//    implementarlo sería que engine.js calcule las estadísticas del día
//    para cada una de estas 3 estrategias antes de llamar a evaluateAll()
//    y se las pase como parámetro nuevo — no incluido en esta entrega.
// 9. [ELIMINADAS] (sesión 19/8) Se sacaron eur_london_pullback_vwap y
//    xau_vwap_reversion. Motivo: en EURUSD/XAUUSD (OTC, sin volumen real
//    centralizado) calculateVWAPSeries() caía al fallback de promedio de
//    precio típico — dato estimado, no volumen real de mercado. El usuario
//    decidió que la app solo opere con datos reales. Se mantiene
//    eth_vwap_scalp (ETHUSD sí tiene volumen real vía Binance/CoinGecko).
// 10. [NUEVO] (Etapa 3, sesión 25/8) Scoring contextual: cada señal que
//     dispara ahora trae confidence (0-100) calculado por
//     computeContextualScore(), en base a RR, alineación H1, régimen de
//     volatilidad (ATR actual vs reciente) e historial reciente
//     símbolo+estrategia. Decisión explícita del usuario: arranca
//     INFORMATIVO, no filtra ni bloquea ninguna señal — evaluar más
//     adelante, con datos reales, si conviene usarlo como filtro.
//     evaluateAll() ahora recibe symbolStats como 5º parámetro nuevo
//     (state.strategyStatsBySymbol[symbol], pasado desde engine.js) — cierra
//     el pendiente que ya estaba anotado en el punto 8 de este changelog.
// 11. [NAMING] (sesión 30/8) detectNYOpenKillZone -> detectKillZoneNY,
//     key 'ny_open_kill_zone' -> 'kill_zone_ny' (coincide con
//     ENABLED_STRATEGIES). El comportamiento no cambió: siempre ejecutó
//     únicamente los parámetros de Kill Zone (vela 9:30-9:45 NY), el
//     nombre viejo solo sugería que mezclaba Open Market NY.
// 12. [LIMPIEZA] (sesión 30/8) Se eliminó código muerto: isLondonSession,
//     isLondonNYOverlap, isNYOpenWindow y getLondonTimeParts. Definían la
//     ventana de Open Market NY (8:30-11:00 NY aprox.) pero ninguna
//     estrategia activa las llamaba desde que se sacaron
//     eur_london_pullback_vwap y xau_vwap_reversion (punto 9). Si se
//     implementa Open Market NY como estrategia real, se hace de cero con
//     su propio nombre — no reflotando funciones huérfanas.
// ============================================================
