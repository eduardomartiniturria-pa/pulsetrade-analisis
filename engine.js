// ============================================================
// PULSE TRADE v4.8.44 - MOTOR DE SEÑALES PROFESIONAL
// ============================================================
// Cambios v4.8.44d (5/12 noche): SOLO cupo de Twelve Data y diagnostico. NO toca estrategias, SL/TP, umbrales, activos ni custom-strategies.js. ENGINE_VERSION no cambia (4.8.44) para no recalcular backtests.
//  1) RequestTracker.recordDetail(): cuenta cada pedido a Twelve Data por simbolo, intervalo y tamano (ej. 'BTC/USD 1h x500'). Se ve en /api/state -> diagnostics.twelveDataDetalle y como linea '[twelvedata] ...' en los logs de Render cada 30 min. Motivo: el 5/12 (sabado, todo cerrado salvo cripto) el contador llego a 583 y el codigo solo explica ~200-250.
//  2) Backtests y tablero de tendencia: con TWELVEDATA_DAILY_LIMIT=none el cupo restante daba 'infinito' y nada frenaba a los trabajos de fondo. Ahora usan 800 (TD_REFERENCE_DAILY_CREDITS) como referencia cuando no hay tope interno: no arrancan si quedan menos de 150 (backtest en R), 50 (backtest de tendencia) o 20 (tablero). No cambia el ciclo en vivo.
//  3) Corregido el renglon del changelog 4.8.44b sobre los tramos 60/40.
//  Revertir 2): en runBacktestReport, runTrendBacktest y runTrendBoard, calcular remaining con 'u.limit ? (u.limit - u.used) : Infinity'.
// Cambios v4.8.44c (5/12): DECISION DE TRADING (la intradia queda SOLO en XAUUSD; US500 y ETHUSD salen de lo intradia). NO toca estrategias, SL/TP, umbrales ni custom-strategies.js.
//  1) DISABLED_STRATEGIES_BY_SYMBOL.XAUUSD = ['smc', 'session_breakout_vwap', 'london_open_retest', 'supply_demand']: kill_zone_ny sale de la lista y vuelve a operar en oro (ventana NY 9:30-12:30). Motivo: es la unica combinacion intradia positiva del backtest de la app (+0,29R en 12 operaciones, ultimo 40% +6,70R) y la regla B5 (28/11) pide 60 operaciones de backtest antes de apagar una combinacion; el apagado del 4/12 se hizo con 12. En vivo va 4G/10P -3,08R (muestra chica y en contra): opera en PROBATION con riesgo x0,5 (ya implementado) y se revisa a las 30 operaciones reales; si el promedio es < 0R se diagnostica y corrige la logica con datos. Revertir: volver a agregar 'kill_zone_ny' a la lista.
//  2) CONFIG.PAUSED_SYMBOLS = ['EURUSD', 'GBPUSD', 'US500']: US500 deja de gastar cupo de Twelve Data en el ciclo de 15 min (quote + velas 15m + velas H1 por ciclo) porque no tiene ninguna estrategia intradia encendida. Sigue consultandose solo si tiene una operacion abierta. NO afecta el tablero de tendencia ni el pullback diario (piden sus propias velas diarias). Revertir: sacar 'US500' de PAUSED_SYMBOLS.
//  3) CRYPTO_CHANNEL_SYMBOLS = ['BTCUSD']: ETHUSD sale de los canales (1 operacion real, -1,02R; el backtest externo de la misma configuracion 4h 20/10 da negativo; se mueve con BTC y compartia el cupo de 0,5% sin diversificar). La tendencia diaria sigue avisando en BTC y ETH, y cryptoOpenCount() sigue contando las posiciones de tendencia de los dos para repartir el cupo. El historial de ETH queda guardado en pt_crypto_channels_v1. Revertir: volver a ['BTCUSD', 'ETHUSD'].
//  4) Cupo de Twelve Data: con una posicion de canal abierta el control de stop pasa de cada 4 min a cada 10 min (de 360 a 144 pedidos por dia por posicion; segun el codigo, unos 300 de los 662 pedidos del 4/12 salieron de ahi con el BTC short abierto). El stop real esta en MT5: solo cambia la demora maxima del aviso (10 min).
//  5) Backtest de la app: el oro baja ~20 meses de velas de 15m y 1h (antes ~5-7). Motivo: con 5 meses el oro daba 12 operaciones de kill_zone_ny y 11 de london_open_retest, y la regla de 40+ operaciones tardaba mas de un año en cumplirse; con 20 meses se alcanzan en la proxima corrida del backtest (<24 h tras el deploy). london_open_retest sigue apagada en vivo y medida en el backtest: se activa si pasa el criterio (40+ operaciones, ambos tramos 60/40 positivos, PF > 1,2); si no, se corrige con la distribucion de resultados de esa muestra mas grande. Verificar en /api/state -> diagnostics.backtestReport la fecha de la primera vela del oro.
//  ENGINE_VERSION no cambia (4.8.44). Confirmar en /api/diag -> disabledBySymbol: XAUUSD sin 'kill_zone_ny'; US500 con las cinco apagadas.
// Cambios v4.8.44b (4/12): SE APAGA TODA LA INTRADIA (kill_zone_ny, london_open_retest, supply_demand y session_breakout_vwap en XAUUSD y US500). Quedan operando solo los sistemas con evidencia: tendencia diaria 55/20 solo compras (XAUUSD, US500, BTCUSD, ETHUSD), pullback diario (US500, XAUUSD) y canales cripto (BTCUSD, ETHUSD).
//  Motivo (datos reales de /api/state y /api/diag del 4/12): backtest de la app 261 operaciones, -0,07R por operacion en conjunto y tramos 60/40 mixtos (kill_zone_ny ultimo 40% +6,70R; london_open_retest primer 60% +3,95R); real en vivo 87G/174P, -16,9R en 68 dias; oro kill_zone_ny 4G/10P -3,08R con 6 perdidas seguidas. Ninguna combinacion intradia muestra ventaja despues de costos. El backtest de la app SIGUE midiendo lo apagado (BACKTEST_MEASURE_DISABLED).
//  Tambien: la salud del pullback diario tolera 72 h sin revision (antes 8 h marcaba 'no sano' casi todo el dia aunque solo hay una vela diaria por dia, y en fin de semana ninguna). ENGINE_VERSION no cambia (4.8.44) para no recalcular backtests y no gastar cupo de Twelve Data. NO toca crypto-channels.js ni el tablero de tendencia.
// Cambios v4.8.44 (2/12): REEMPLAZO DE LAS INTRADIA APAGADAS: PULLBACK DIARIO COMPRANDO EN US500 Y XAUUSD, CON AVISO AL CELULAR (modulo nuevo pullback-daily.js). NO toca estrategias intradia, SL/TP, umbrales, historial ni los canales cripto.
//  Motivo: kill_zone_ny salio de US500 (-0,32R en 19 operaciones) y session_breakout_vwap de XAUUSD (-0,10R en 66), y quedaban sin reemplazo. Se probaron candidatos con datos propios y publicos antes de escribir codigo (velas diarias, costo 0,03% por operacion, stop 2 ATR, sin mirar el futuro): S&P 500 1999-2018: comprar tras un cierre debil (IBS < 0,2 o RSI(2) < 10) sobre la media de 200 dias dio +0,07R, +0,07R y +0,10R por operacion en los tres tramos (416 operaciones, ~21 por año, PF 1,38/1,38/1,51). Oro 2004-2025: RSI(2) < 10 sobre la media de 200 dias dio +0,18R, -0,03R y +0,06R (142 operaciones, ~6,5 por año): mas debil y dependiente del regimen. En oro el IBS no funciona y las ventas pierden: no se usan. Se descartaron IBS en oro, ventas en tendencia bajista y los patrones por hora del dia (inestables entre tramos).
//  1) pullback-daily.js: señal al cierre de la vela diaria, entrada a la apertura siguiente, stop 2 ATR(14), salida US500 con IBS > 0,8 y oro sobre la media de 5 dias, maximo 10 velas, compuerta de costo (spread <= 25% del stop). Mismo codigo que el backtest: reproducido barra por barra da 410 operaciones y +0,078R en US500 y 142 y +0,094R en oro.
//  2) runPullbackDaily(): cada 10 min revisa si cerro una vela diaria nueva (1 pedido de 450 velas diarias por activo, como maximo cada 3 h; normalmente 1 por dia a las ~00:20 UTC). Avisa por push ENTRADA, SALIDA y STOP (una sola vez por evento, con memoria entre reinicios). Estado propio: pt_pullback_daily_v1.
//  3) Riesgo: 0,5% de la cuenta por operacion, recortado para no pasar el tope de riesgo abierto total (TREND_RISK_CAP_PCT = 2%: tendencia + canales cripto + pullback); si no cabe al menos 0,1% la entrada se descarta y se anota.
//  4) /api/state -> pullbackDaily y /api/diag -> pullbackDiario; tarjeta en el panel solo cuando hay una señal lista para operar o una posicion abierta. Interruptor de emergencia: variable de Render PULLBACK_DAILY_DISABLED=1.
//  5) Revision a las 60 operaciones reales por activo: promedio <= 0R se apaga; > +0,1R se queda (misma regla que el resto de la app). Ningun dato garantiza rentabilidad futura: el edge es chico y son compras en activos que subieron mucho.
// Cambios v4.8.43 (1/12): BTCUSD Y ETHUSD VUELVEN A DAR SEÑALES EN VIVO CON AVISO AL CELULAR (modulo nuevo crypto-channels.js). NO toca estrategias, SL/TP, umbrales, historial ni el ciclo de oro/US500.
//  Motivo: el backtest externo (velas Binance ene-2025 a nov-2026, spread descontado) mostro que las 4 estrategias de la app pierden en cripto (BTC: Kill Zone +0,09R, London -0,11R, Session Breakout -0,07R, Supply&Demand -0,58R; ETH todas negativas). Lo que si funciono, en las dos mitades del periodo y con el doble de spread, son canales de ruptura comprando y vendiendo.
//  1) BTCUSD: canal de 1 hora 55/20 (compra si una vela de 1h cierra sobre el maximo de 55 velas, vende si cierra bajo el minimo; sale si cierra al otro lado del canal de 20; stop 2 ATR). Backtest: 269 operaciones, +0,12R por operacion, peor racha 15 perdidas.
//  2) ETHUSD: canal de 4 horas 20/10, mismo stop. Backtest: 118 operaciones, +0,24R por operacion, peor racha 10 perdidas.
//  3) runCryptoChannels(): revisa cada minuto si cerro una vela nueva (o, con posicion abierta, cada 4 min para detectar el stop). 1 pedido de velas de 1h por activo a Twelve Data. Avisa por push ENTRADA, SALIDA y STOP.
//  4) Riesgo: cripto x0,5 con cupo unico BTC+ETH+tendencia diaria (0,5% de la cuenta repartido entre las posiciones cripto abiertas). Una VENTA se descarta si la tendencia diaria tiene ese activo comprado (misma proteccion de v4.8.41).
//  5) Estado propio (pt_crypto_channels_v1): posicion abierta, operaciones cerradas con su R neto y avisos ya enviados. Se expone en /api/state -> cryptoChannels (y resumen en /api/diag -> canalesCripto). Primera vez: arranca desde la ultima vela cerrada, no avisa entradas viejas.
//  6) Revision: a las 60 operaciones reales por activo, promedio <= 0R => se apaga; > +0,1R => se queda (misma regla que el oro). Apagar sin tocar codigo: variable de entorno CRYPTO_CHANNELS_DISABLED=1 en Render.
//  7) ENGINE_VERSION 4.8.43: el tablero y los backtests se recalculan una vez tras el deploy (4 pedidos a Twelve Data + backtests).
// Cambios v4.8.42 (29/11): trend-backtest.js v3.4 descarta las velas diarias de sabado y domingo en oro y US500 (y EUR/GBP, pausados): el 29/11 el tablero del oro mostro una vela del sabado con el mercado cerrado. NO cambia estrategias ni señales. Solo sube la version para que el tablero y los backtests de tendencia se recalculen una vez tras el deploy.
// Cambios v4.8.41 (29/11): PROTECCION CONTRA OPERACIONES CRUZADAS CON LA TENDENCIA. NO toca estrategias, filtros, umbrales, SL/TP ni el sistema de tendencia.
//  1) checkUsdExposureCap(): si el tablero de tendencia (solo compras) tiene una posicion abierta, o una ENTRADA pendiente de la ultima vela diaria, en un activo, una señal de corto plazo en VENTA de ese mismo activo se bloquea (kind 'trend_opposite'). Las de compra pasan. Queda en /api/state -> diagnostics.usdCap. Apagar: CONFIG.USD_EXPOSURE_CAP.trendGuard = false.
//  2) checkUsdExposureCap(): tope de riesgo abierto total (TREND_RISK_CAP_PCT = 2%). Suma el riesgo de las posiciones de tendencia abiertas (BTC y ETH comparten un cupo de 0,5) + el tamaño sugerido de las señales de corto plazo reales abiertas + una señal nueva (supuesto 0,5). Si pasa del tope, la señal nueva se bloquea (kind 'risk_cap'). Ajustar: CONFIG.USD_EXPOSURE_CAP.trendGuardNewRiskWeight.
//  3) ENGINE_VERSION 4.8.41: el tablero y los backtests se recalculan una vez tras el deploy (4 pedidos a Twelve Data + backtests).
//  server.js: nueva ruta liviana GET /api/diag (menos de ~6 KB) con version, apagadas, tablero de tendencia, resumen de backtests, resultados reales cerrados por activo y estrategia, cupo de proveedores y escala de US500.
// Cambios v4.8.40 (28/11): DECISIONES DE MEDICION (backtest de la app 28/11, datos 25/6-28/11). NO toca estrategias, filtros, umbrales ni el sistema de tendencia.
//  1) kill_zone_ny sale de US500 (DISABLED_STRATEGIES_BY_SYMBOL.US500 = ['smc','kill_zone_ny']): 19 operaciones, -0,32R por operacion, -6,08R, PF 0,57. Revertir: volver a ['smc'].
//  2) session_breakout_vwap sale de XAUUSD (DISABLED_STRATEGIES_BY_SYMBOL.XAUUSD = ['smc','session_breakout_vwap']): 66 operaciones, -0,10R por operacion, -6,43R, PF 0,82, ambos tramos 60/40 negativos; cumple la regla fijada el 28/11 (0R o menos sale de vivo). La v4.25 (solo primera ruptura) no mejoro nada: 91 operaciones a -0,06R el 26/11 contra 66 a -0,10R hoy. Revertir: volver a ['smc'].
//  3) El backtest de la app SIGUE midiendo esas dos combinaciones apagadas (CONFIG.BACKTEST_MEASURE_DISABLED + backtestDisabledBySymbol()): sin esto, apagarlas las sacaba del reporte y no se podia ver si mejoran. Solo afecta al backtest, no a lo vivo.
//  4) ENGINE_VERSION: una sola constante para la version. Antes el reporte de backtest quedaba etiquetado '4.8.37' fijo en el codigo aunque lo generara otra version. Los tres modulos (backtest de la app, backtest de tendencia y tablero) se recalculan una vez tras cada cambio de version.
//  5) /api/state -> diagnostics.disabledBySymbol: ahora expone la lista de combinaciones apagadas para poder verificar 1) y 2) sin abrir el codigo.
//  Tendencia: US500 pasa a riesgo relativo x0,5 en trend-backtest.js v3.3 (el aviso lo toma del tablero; no hay cambio de codigo en el motor para esto).
// Cambios v4.8.39 (28/11): CORRECCION DE ESCALA DE US500. priceMultiplier 9.76 -> 10.0. Solo cambia la escala con que el precio de SPY se convierte a nivel de indice (entradas, SL y TP absolutos de US500, tablero de tendencia y backtests). NO toca estrategias, filtros, umbrales ni logica de ninguna otra clase.
//   Causa: el 21/9 se calibro x9.76 asumiendo que SPY 761.69 equivalia a ~7434 puntos. Datos publicos de noviembre de 2026 muestran SPX record 7818.93 (6/10) con SPY maximo anual ~779-782: la razon real SPX/SPY es ~10.0 (SPY es 1/10 del indice por diseno; los dividendos la mueven menos de 0.3% por trimestre, nunca 2.4%). Con 9.76 los niveles absolutos de US500 salian ~2.4% (~170-180 puntos) por debajo de los del CFD en MT5. El historial y las estadisticas de R no cambian de sentido (la distancia al stop escala igual), pero los precios a cargar a mano si.
//   Se recalculan una vez tras el deploy el backtest de la app y el tablero de tendencia (cambia engineVersion).
// Cambios v4.8.38 (27/11): AVISO PUSH DE TENDENCIA CON 20/10, FILTRO DE SWAP Y RIESGO RELATIVO (trend-backtest.js v3). NO genera señales de la app ni toca estrategias, entradas, SL/TP, umbrales ni nada que opere en vivo:
//  1) notifyTrendEvents() avisa tambien los eventos del canal rapido 20/10 de XAUUSD y US500 (campo rapido20_10 del tablero), con memoria propia por sistema. Las claves de aviso del 55/20 no cambian: no se repite ningun aviso ya enviado.
//  2) Si el swap de 50 dias de una ENTRADA supera 0,15 R (filtroSwap = bloquea), el aviso lo dice y recomienda no entrar. SALIDA y STOP se avisan siempre. Con swap sin dato, el aviso sale como antes.
//  3) El aviso indica el riesgo a usar: base 1% de la cuenta x riesgoRelativo del activo (cripto 0,5; BTC y ETH comparten un solo cupo) y el tope de riesgo abierto total del 2%.
//  4) Si el tablero guardado es de una version anterior se recalcula una vez al arrancar (4 pedidos de Twelve Data) para que aparezcan el 20/10, el swap y el riesgo; el backtest de tendencia tambien se recalcula con el corte 60/40 corregido por activo.
// Cambios v4.8.37 (7/11): TABLERO DIARIO DE TENDENCIA + AVISO AL CELULAR (trend-backtest.js v2). NO genera señales de la app ni toca estrategias, entradas, SL/TP, umbrales ni nada que opere en vivo: es un aviso aparte para operar a mano en MT5 el sistema de tendencia (canal 55/20, solo compras, stop 2.5 ATR sobre velas diarias) en XAUUSD, US500, BTCUSD y ETHUSD.
//  1) Todos los dias a las 00:35 UTC (21:35 Cordoba, vela diaria cerrada) baja 500 velas diarias de cada uno (4 pedidos de Twelve Data) y publica en /api/state -> diagnostics.trendBoard: cierre, ATR, nivel de ruptura, nivel de salida, stop sugerido y estado del sistema por activo.
//  2) Manda push (una sola vez por evento, con memoria entre reinicios) cuando el sistema pide ENTRAR (ruptura de 55 dias: comprar mañana a la apertura), SALIR (cierre bajo el minimo de 20 dias) o cuando se toco el STOP del sistema.
//  3) BTCUSD y ETHUSD NO vuelven al ciclo en vivo: solo se bajan las velas diarias para este tablero y para el backtest de tendencia (TREND_EXTRA_ASSETS). El desfase de precio contra Exness no importa a escala diaria. El spread de ambos es una estimacion (ajustar con el real de tu cuenta).
//  4) El backtest de tendencia (v4.8.36) ahora tambien mide BTCUSD y ETHUSD (grupoCripto en el reporte).
//  5) Guardas: una vez por dia, no corre con menos de 20 pedidos libres de Twelve Data, ni en las ventanas de apertura, ni mientras corren los backtests. Si falla, el motor sigue igual. Para apagarlo: variable TREND_BOARD_DISABLED en Render.
// Cambios v4.8.36 (7/11): BACKTEST DE TENDENCIA EN VELAS DIARIAS (modulo nuevo trend-backtest.js). SOLO MEDICION: no genera señales ni toca estrategias, entradas, SL/TP, umbrales ni nada que opere en vivo.
//  Motivo: la evidencia externa (seguimiento de tendencia en horizontes largos, donde el spread pesa ~1-2% del stop en vez de ~16%) es lo unico con respaldo de decadas; antes de escribir una estrategia en vivo se prueba con ~20 años de velas diarias.
//  1) A los 9 min del arranque (despues del backtest en R) y luego cada 6 h solo si el reporte tiene mas de 24 h o es de otra version, baja 5000 velas diarias por activo (XAUUSD, US500, EURUSD, GBPUSD = 4 pedidos de Twelve Data, 12 s entre pedidos) y simula canal de Donchian 55/20 y 20/10, solo compras y compras+ventas, stop 2.5 ATR.
//  2) El resultado se publica en /api/state -> diagnostics.trendBacktest (y diagnostics.trendBacktestStatus mientras corre): R neto por variante, por activo, con corte 60/40, por año, contra comprar-y-mantener y tiempo en mercado.
//  3) Guardas: no corre con menos de 40 pedidos libres de Twelve Data, ni en las ventanas de apertura (Londres/NY), ni mientras corre el backtest en R. Si trend-backtest.js falta o falla, el motor sigue igual (require protegido). Para apagarlo: variable TREND_BACKTEST_DISABLED en Render.
//  4) fetchCandlesPaged() acepta el marco diario ('1d' -> '1day') y fechas sin hora (las velas diarias de Twelve Data vienen como AAAA-MM-DD). Los marcos '15m' y '1h' no cambian.
// Cambios v4.8.35 (7/11): EURUSD y GBPUSD se PAUSAN del ciclo en vivo (CONFIG.PAUSED_SYMBOLS). NO toca estrategias, entradas, SL/TP, umbrales, compuerta de costo ni el backtest.
//  Motivo (backtest en R de 356 operaciones y 67 en vivo): session_breakout_vwap en EURUSD rinde -0.20R por operacion (96 operaciones) y tambien pierde en vivo; kill_zone_ny en GBPUSD pierde en vivo y no tiene respaldo en el backtest. Ademas el spread (1.5-2 pips) pesa ~16% de stops de 8-13 pips, y cada activo en vivo gasta ~3 pedidos de Twelve Data por ciclo (cupo gratuito de 800/dia).
//  1) refreshAllData(): un activo pausado ya no se consulta, SALVO que tenga una operacion abierta (pending en el historial o señal activa): en ese caso se sigue pidiendo quote y velas del TF base solo para que SL/TP/vencimiento la cierren bien. Cuando se cierra la ultima, el activo deja de consumir cupo.
//  2) refreshAsset(): un activo pausado no pide velas H1, no evalua estrategias y no genera señales nuevas; solo trackea lo abierto.
//  3) El backtest en R sigue midiendo EURUSD y GBPUSD (CONFIG.BACKTEST.SYMBOLS intacto). ASSETS intacto: el historial y las estadisticas se conservan.
//  Para reactivarlos: vaciar CONFIG.PAUSED_SYMBOLS (PAUSED_SYMBOLS: []).
// Cambios v4.8.34 (6/11): solo protege el cupo y los horarios del backtest en R (v4.8.33). NO toca estrategias ni nada que opere en vivo.
//  1) El backtest NO arranca si a Twelve Data le quedan menos de BACKTEST_MIN_FREE_CREDITS (150) pedidos del dia: en dias de uso alto (el motor llego a 801/800 el 5/10) no debe empujar al motor en vivo contra el tope. Reintenta cada 30 min.
//  2) El backtest NO arranca durante las ventanas de apertura donde se generan las señales (Londres 8:00-10:30 y Nueva York 9:30-12:30, hora de Nueva York, lunes a viernes): comparte el limite de 8 pedidos por minuto con el motor y podria demorar una señal. Reintenta cada 30 min.
//  3) Ritmo de descarga 9 s -> 12 s entre pedidos (5 por minuto, deja 3 por minuto al motor en vivo). Una corrida tarda ~3 min y gasta ~14-16 pedidos; como el reporte solo se rehace si tiene mas de 24 h o es de otra version, son ~16 pedidos por dia como maximo (2% del cupo).
// Cambios v4.8.33 (6/11): BACKTEST EN R DENTRO DE LA APP (modulo nuevo backtest-report.js). NO toca estrategias, entradas, SL/TP, umbrales ni lo que opera en vivo.
//  1) Al arrancar (a los 4 min, y luego cada 6 h solo si el reporte tiene mas de 24 h o es de otra version) baja de Twelve Data ~7 meses de velas M15 y H1 (EURUSD, GBPUSD, XAUUSD: 3 paginas de 5000 M15; US500: 1 pagina) y corre las estrategias vela por vela con el mismo contexto H1, spread, ensanche del oro, buffer de TP y compuerta de costo que el motor en vivo. Unos 16 pedidos a Twelve Data por corrida, con 9 s entre pedidos.
//  2) El resultado se publica en /api/state -> diagnostics.backtestReport (y diagnostics.backtestReportStatus mientras corre): R neto por estrategia, por simbolo, con 3 salidas (como paga la app / todo en +1R / todo en TP1), variante "actual" contra "previo" sobre los MISMOS datos, y corte 60/40 para ver si lo que anda en la primera parte se sostiene en la segunda.
//  3) Seguridad: si backtest-report.js falta o falla, el motor sigue igual (el require esta protegido). El calculo cede el control cada ~200 ventanas y se frena si Twelve Data entra en cooldown. Para no correrlo: variable de entorno BACKTEST_REPORT_DISABLED=1. Para forzarlo en el arranque: BACKTEST_REPORT_FORCE=1.
// Cambios v4.8.32 (5/11): se registra la estrategia nueva 'london_open_retest' (Apertura de Londres, EURUSD/GBPUSD/XAUUSD; ver custom-strategies.js v4.23): ENABLED_STRATEGIES, vencimiento de 4 h (como kill_zone_ny), tamano sugerido 1 y chequeo de sincronia del flag en assertStrategyFlagsSync(). Arranca sin muestra LIVE, asi que el Motor de Rentabilidad la opera en PROBATION (riesgo x0.5, confianza minima 65). NO toca nada mas.
// Cambios v4.8.31 (5/11): kill_zone_ny SALE de la sombra (SHADOW_MODE.strategies = []) y vuelve a operar en los 4 activos, ahora con la entrada en el retesteo del nivel roto (custom-strategies.js v4.22). Sombra no arreglaba nada: solo evitaba medir con plata. El mecanismo de sombra por estrategia queda disponible. NO toca nada mas.
// Cambios v4.8.30 (5/11): dos cambios, ambos a partir de los datos del /api/state del 4/11. NO toca entradas, SL, umbrales, compuerta de costo ni exit-assist.
//  1) kill_zone_ny pasa a MODO SOMBRA por estrategia (CONFIG.SHADOW_MODE.strategies = ['kill_zone_ny'], en los 4 activos). Se sigue detectando y trackeando hasta SL/TP igual que antes, pero SIN push y con tamano sugerido 0: no cuenta para el tope diario de perdida, ni para el tope de exposicion, ni ocupa el lugar de una señal real de otra estrategia. Motivo: 12G/25P, -5.24R en vivo; solo 3 de 10 operaciones medidas llegaron a +1R, asi que ni mover la salida la rescata. Sigue sumando muestra y su resultado queda en diagnostics.tpComparison.shadow. Para volver a operarla con dinero real: SHADOW_MODE.strategies = [].
//  2) notifyNewSignal(): el texto de gestion del push ya no dice siempre "1/2 en TP1 + SL a entrada". Las señales con objetivo unico (sin TP2: session_breakout_vwap desde custom-strategies.js v4.21, y su modo vwap_reversion) dicen "cerrar todo en TP1".
// Cambios v4.8.29 (30/10): kill_zone_ny vuelve a operar en EURUSD y GBPUSD (se saca de DISABLED_STRATEGIES_BY_SYMBOL; deja sin efecto el punto 4 de v4.8.28). Ahora opera en los 4 activos con tamano reducido (probation x0.5) y los topes de perdida diaria. NO toca nada mas.
// Cambios v4.8.28 (29/10): se sacan las reglas que APAGABAN estrategias por rachas o por estadistica de muestra chica, sin ninguna logica de mercado detras. Se mantienen las reglas con logica real: compuerta de costo, tope de exposicion, topes de perdida diaria en R, horarios de mercado y tamano reducido (probation x0.5). NO toca estrategias, entradas, SL/TP ni exit-assist.
//  1) CONFIG.AUTO_TUNE.maxThreshold 90 -> 65 y el umbral adaptativo se lee con tope (resolveCustomSignal). El auto-tune subia +2 el umbral de confianza cada vez que la expectancy de la combinacion era < 0.35R (siempre, con ~38% de aciertos) y solo bajaba con > 0.95R. Como TODAS las senales salen con 65% de confianza, cualquier umbral > 65 las descartaba sin registrarlas: GBPUSD session_breakout_vwap ya estaba en 67 (29/10) y el resto iba a quedar igual al llegar a 10 operaciones cerradas. Misma trampa sin salida que la regla D (v4.8.27).
//  2) Circuit breaker (individual 5 / agregado 8 perdidas seguidas) y su reactivacion: CIRCUIT_BREAKER.enabled = false y CIRCUIT_BREAKER_REACTIVATION.enabled = false. Al arrancar se limpian autoDisabledStrategies, autoDisabledStrategiesAggregate y reactivationTesting (persistidos), asi que vuelven a operar las combinaciones que el breaker habia apagado (hoy: kill_zone_ny en los 4 activos desde el 27/10, por 8 perdidas seguidas). Para volver al comportamiento anterior: enabled = true.
//  3) DAILY_RISK_GUARD.pauseAfterConsecutiveStopsPerSymbol 2 -> 0 (0 = sin pausa por stops seguidos). Se conservan el maximo de senales por sesion y los topes de perdida diaria (-2R por simbolo, -3R global), que limitan riesgo real.
//  4) DISABLED_STRATEGIES_BY_SYMBOL: kill_zone_ny fuera de EURUSD y GBPUSD. NO es una regla automatica: es la decision de trading del 5/10 (en forex el edge del ORB esta en la apertura de Londres, no en NY; GBPUSD kill_zone_ny 1G/5P -4.0R, sin ventaja ni antes de costos). Para revertirla: borrar 'kill_zone_ny' de esas dos listas.
// Cambios v4.8.27 (28/10): el Motor de Rentabilidad deja de APAGAR combinaciones por rachas y se corrige el tope de exposicion. NO toca estrategias, entradas, SL/TP, umbrales de confianza, circuit breaker (umbral 5 + reactivacion a los 7 dias), compuerta de costo ni exit-assist.
//  1) Regla D ("5 de las ultimas 8 fueron perdidas") desactivada: CONFIG.PROFITABILITY_ENGINE_V1.recentDeteriorationEnabled = false. Motivo: con ~38% de aciertos, 5+ perdidas en 8 ocurre en el 60-65% de las ventanas aunque la estrategia no haya cambiado, y como una combinacion bloqueada no cierra operaciones la ventana (recentResults) nunca se movia: el bloqueo era PERMANENTE (hoy afectaba a EURUSD kill_zone_ny, EURUSD session_breakout_vwap y GBPUSD session_breakout_vwap). Para volver a activarla: recentDeteriorationEnabled = true.
//  2) Reglas B y C (expectancy <= 0 / < 0.10R) solo se evaluan con CONFIG.PROFITABILITY_ENGINE_V1.expectancyGateMinSample = 100 operaciones LIVE (antes 12). Entre 12 y 99 la combinacion opera en PROBATION (riesgo x0.5, mismo piso de confianza 65%). Es la regla "no juzgar parametros con menos de 100 operaciones por combinacion". Con 12 operaciones el margen de error de la expectancy es de +-0.4R por operacion: no distingue ventaja de azar, y el bloqueo era permanente por la misma razon que la regla D.
//  3) checkUsdExposureCap(): una senal abierta cuenta para el tope mientras siga viva segun su propia expiracion (kill_zone_ny 4 h, el resto 72 h), no solo 12 h. Antes una session_breakout_vwap de mas de 12 h dejaba de contar y se abria una segunda venta de XAUUSD (22-23/10: dos shorts de oro a la vez contra el maximo de 1 por simbolo y direccion). maxAgeMs queda como piso.
// Cambios v4.8.26 (27/10): quinta cuenta y aviso de agotamiento (modulo nuevo exit-assist.js). Solo medicion/aviso en kill_zone_ny. NO toca estrategias, entradas, SL/TP, umbrales, stats, circuit breaker ni el R que registra la app (sigue pagando TP2).
//  Motivo: operacion manual XAUUSD del 27/10 cortada por lectura de velas en el agotamiento (maximo ~+0.98R; el break-even a +1R nunca se habria armado).
//  1) checkHistoryOutcomes(): cada cierre de kill_zone_ny guarda rTrail (R neto de spread con break-even a +1R y trailing bajo el minimo de cada vela cerrada, colchon 0.1R) y trailExit. Resumen en /api/state -> diagnostics.exitAssist (comparado contra el R registrado sobre el mismo subconjunto).
//  2) Operaciones abiertas en ganancia (>= 0.5R): si la ultima vela cerrada muestra mecha en contra >= 50% del rango o reversion bajo la mitad del cuerpo previo, se marca exitHint (en el historial y en la señal activa). No cierra nada ni manda push.
// Cambios v4.8.25 (24/10): cuarta cuenta en tpComparison: "todo en +1R" (cerrar la operacion entera apenas el precio va +1R a favor). Solo medicion. NO toca estrategias, entradas, SL/TP, umbrales, stats, circuit breaker ni el R que registra la app (sigue pagando TP2).
//  Motivo (datos reales del /api/state del 24/10, 16 operaciones reales): 11/16 llegaron a +1R a favor pero solo 6/16 llegaron a TP2; 5 de las 10 perdedoras habian ido entre +1.13R y +1.68R a favor antes del SL. Cerrando todo en +1R el calculo da +4.1R contra +0.1R registrado. Con n=16 no alcanza para decidir: esta version lo mide solo, por estrategia, hasta juntar muestra.
//  1) checkHistoryOutcomes(): cada cierre nuevo guarda rIf1R (R neto de spread si mfeR >= 1: vale +1R; si no, vale lo registrado). Usa mfeR, que ya excluye la vela del SL (criterio conservador).
//  2) getTPComparison(): suma if1R y reached1R (cuantas llegaron a +1R) en live/shadow, y byStrategy (solo reales, por estrategia: n, recordedR, ifTP1R, if1R, reached1R). Las cerradas desde 4.8.17 ya tienen mfeR guardado: se calculan EXACTAS (no estimadas) con getIf1R().
// Cambios v4.8.24 (23/10): tercera cuenta en tpComparison: "mitad en TP1 + SL a entrada para el resto". Solo medicion e indicacion en el push. NO toca estrategias, entradas, SL/TP, umbrales, stats, circuit breaker ni el R que registra la app (sigue pagando TP2).
//  1) checkHistoryOutcomes(): ahora detecta si, despues de tocar TP1, el precio volvio a la entrada (breakeven) antes de TP2. Cada cierre guarda rHalfTP1 (R neto de spread: 50% cierra en TP1; el otro 50% sale en TP2, en la entrada si el precio volvio, o en TP1 si vencio con TP1 tocado) y beStopped. Criterio conservador: si en una misma vela se toca TP1 y la entrada, se asume que la entrada vino despues. Estrategias sin TP2: el resto tambien cierra en TP1 (no hay segundo objetivo).
//  2) getTPComparison(): suma halfTP1R en live/shadow y halfExact/halfEstimated (cuantas operaciones tienen el dato exacto y cuantas son estimadas). Las cerradas en 4.8.20-4.8.23 no guardaron rHalfTP1: se estiman con lo que ya tienen (tp1Touched, rTP1, rTP2, grossRMultiple). Las perdidas con TP1 tocado valen 0.5*rTP1 (para perder tuvo que volver por la entrada); las ganadas en TP2 se estiman como 0.5*rTP1+0.5*rTP2, lo cual puede ser optimista si el precio piso la entrada entre TP1 y TP2 (sin velas guardadas no se puede saber).
//  3) notifyNewSignal(): el push agrega la indicacion de gestion "1/2 en TP1 + SL a entrada". Solo texto informativo.
// Cambios v4.8.23 (21/10): CONFIG.STRATEGY_RISK_WEIGHT igualado (kill_zone_ny 1.5 -> 1, session_breakout_vwap 0.5 -> 1). Solo cambia el tamano sugerido; NO toca estrategias, entradas, SL/TP, stats ni circuit breaker.
// Cambios v4.8.22 (19/10): prioridad por rentabilidad entre señales del mismo ciclo y bloqueo de señales opuestas. NO toca estrategias, entradas, SL/TP, umbrales ni pisos de confianza.
//  1) CONFIG.SIGNAL_PRIORITY + rankSignalsByEdge(): cuando en un mismo ciclo de un símbolo salen varias señales, se procesan de la de mayor rentabilidad real a la de menor (antes: orden de llegada). Puntaje = totalR / (n + shrinkK) sobre operaciones reales cerradas de esa combinación símbolo+estrategia (el shrinkK evita que 2-3 operaciones afortunadas pasen por delante de una muestra grande); desempate por win rate y luego por muestra. Sin historial = 0. Se apaga con SIGNAL_PRIORITY.enabled: false.
//  2) CONFIG.USD_EXPOSURE_CAP.blockOpposite + checkUsdExposureCap(): una señal nueva se bloquea si ya hay una real abierta en el mismo símbolo en dirección contraria (antes pasaba y dejaba compra y venta abiertas a la vez). Queda en diagnostics.usdCap con kind 'opposite_side'.
//  Límite conocido: la prioridad solo compara señales del MISMO ciclo y símbolo. Una señal que llega después no reemplaza a una operación ya abierta, y los símbolos se evalúan de a uno.
// Cambios v4.8.21 (13/10): tope de exposición por lado del dólar y arreglo de la prueba de reactivación trabada. NO toca estrategias, entradas, SL/TP, umbrales ni pisos de confianza.
//  1) CONFIG.USD_EXPOSURE_CAP + checkUsdExposureCap() en resolveCustomSignal: una señal NUEVA se bloquea si ya hay una abierta en el mismo símbolo y dirección (máx. 1) o si ya hay 2 abiertas del mismo lado del dólar (EURUSD, GBPUSD, XAUUSD; US500 afuera). Solo cuentan señales reales con menos de 12 h. Las bloqueadas quedan en /api/state -> diagnostics.usdCap. Evidencia: 12/10, 4 shorts contra el dólar = 2 apuestas; GBPUSD salió 2 veces en la misma vela y a la misma entrada por 2 estrategias.
//  2) getStatsForConfidenceScore(): una combinación en prueba de reactivación ya no recibe en su puntaje de confianza el castigo de su propio historial viejo (evaluateProfitability ya lo ignoraba para ella). Caso real: XAUUSD kill_zone_ny salía con 58 contra 65 (-7 por el 4G/9P) y la prueba seguía en 0/5.
//  3) Solo medición: cada señal guarda scoreFactors (los factores que armaron el puntaje) en el historial y en closed_signals, para revisar con 50+ reales qué factor se relaciona con ganar.
// Cambios v4.8.20 (11/10): solo medición y cierre de plazos, en checkHistoryOutcomes. No toca estrategias, entradas, SL/TP ni parámetros.
//  1) Doble cuenta TP1/TP2: cada cierre guarda tp1Touched, rTP1, rTP2 y rIfTP1 (lo que habría dado cerrando todo en TP1). Resumen en /api/state -> diagnostics.tpComparison. La app sigue registrando el resultado como antes (paga TP2).
//  2) Vencidas a mercado: una señal vencida se valúa con el cierre de la última vela dentro de su plazo (antes 0R fijo). Sigue siendo 'expired': no entra en winrate/expectancy/circuit breaker.
//  3) Tope de vencimiento: ya no se cuentan SL/TP tocados DESPUÉS del plazo de la señal (ni el precio actual si ya venció).
// Cambios v4.8.19 (11/10): circuit breaker, umbral por defecto de 2 a 5 pérdidas seguidas (con ~40% de aciertos, 2 seguidas es normal y apagaba estrategias sanas). Una sola vez rehabilita las combinaciones apagadas con el umbral viejo cuya racha real es menor a 5. No toca estrategias ni parámetros de entrada.
// Cambios v4.8.18 (11/10): calendario de noticias PROPIO (STATIC_NEWS_EVENTS: Fed, NFP, CPI, BCE, Banco de Inglaterra, hasta fin de 2027) porque el feed externo está bloqueado. EURUSD suma EUR. Mismo efecto de siempre: resta puntos al puntaje, no bloquea ni toca estrategias.
// Cambios v4.8.17 (10/10): solo medición. Cada operación cerrada guarda closedAt, closeCandleTime, mfeR (cuánto fue a favor, en R) y maeR (en contra). No cambia resultados ni señales.
// Cambios v4.8.16 (10/10): solo visual, en markMarketClosedDisplays. Una señal ya vencida por tiempo
// seguía mostrándose como abierta mientras el mercado estaba cerrado o fuera de sesión (no hay ciclos
// con datos que la den de baja). Ahora la tarjeta muestra el cierre de mercado; el resultado real lo
// sigue fijando checkHistoryOutcomes con las velas al reanudarse los datos. No toca estrategias.
// Cambios v4.8.15 (10/10, auditoría de mejoras): único cambio, en el calendario de horarios.
// US500 figuraba abierto desde el domingo 13:30 UTC (el cash NYSE reabre el lunes), lo que gastaba
// cupo de Twelve Data durante ~24h por semana y mostraba una reapertura incorrecta. Ver
// weekOpenDaysAfterFriday en SCHEDULE_PROFILES.us500_cash. No toca estrategias ni parámetros.
// Cambios v4.8.14 (7/10, gasto de llamadas Twelve Data — sesión 7/10, hallazgo del
// respaldo PulseTrade_Respaldo_Sesion_07-10-2026_v3.md, sección 5):
// - CAUSA RAÍZ: el caché de velas HTF (1h) en getOHLCV usaba CONFIG.HTF_CACHE_TTL_MS
//   (timer fijo de 15min) en vez de mirar si la vela de 1h realmente cambió. Con el
//   intervalo normal de refresco en 15min y el de Kill Zone en 4min, eso repetía el
//   mismo pedido de H1 hasta 4 veces por hora cuando solo cambia una vez — cálculo con
//   la config real de la app (isLondonNYSession 14h forex/oro + horario NYSE 6.5h de
//   US500 + Kill Zone a 4min) da ~846 créditos/día contra el tope de 800 del plan
//   gratis, explica el "[rate-limit] 8/8 creditos... esperando" recurrente en los logs
//   y el "[supply_demand] sin htfCandles" (htfOhlcv falla y cae a null cuando el cupo
//   se agota) — no es un bug de supply_demand, es síntoma del mismo gasto evitable.
// - FIX: el caché HTF ahora es válido mientras Date.now() y la hora del último pedido
//   caigan en el mismo bucket de 1h (ver el cambio junto a `isHtfRequest` en getOHLCV),
//   no un timer ciego. 1 pedido de H1 por hora en vez de hasta 4. No toca
//   CONFIG.DYNAMIC_REFRESH ni el intervalo de precio/señal — el usuario pidió
//   explícitamente no espaciar esas llamadas.
// - CONFIG.HTF_CACHE_TTL_MS queda sin uso (no se borra la config por si se necesita
//   revertir; nada la lee más).
// - CONFIRMADO (sin cambio de código, aclaración para la sesión): kill_zone_ny NO usa
//   htfCandles (evaluateAll en custom-strategies.js llama a detectKillZoneNY solo con
//   `candles`) — este fix no lo afecta, solo a supply_demand y session_breakout_vwap.
// - CONFIRMADO (sin cambio de código): el contador `cycles` de diagnostics.candleAge
//   (recordCandleAgeDiagnostic) nunca se resetea, acumula desde que arrancó el proceso
//   — la diferencia "US500 141 ciclos vs forex 74" de la auditoría del 26/9 era un
//   artefacto de reinicios de Render en momentos distintos, no sobre-consulta real de
//   US500. No requiere fix.
// ============================================================
// Cambios v4.8.13 (2/10, a partir de los gráficos del 2/10 + código — confirmado, ver abajo):
// - FIX (la prueba de reactivación no podía operar): una combinación en state.reactivationTesting
//   se vuelve a habilitar (v4.8.11), pero la señal igual pasa por evaluateProfitability(), que
//   NO tenía ninguna excepción para ellas. XAUUSD kill_zone_ny tiene muestra LIVE 13 (4G/9P,
//   expectancy -0.16R, 5 pérdidas en las últimas 8): la regla D (deterioro reciente) y la B
//   (expectancy no positiva) la bloquean SIEMPRE, así que su prueba de reactivación quedaba en
//   0/0 para siempre y nunca podía graduarse ni fallar. Evidencia: prueba en 0/0 desde el 27/9 y
//   el 2/10 el oro cerró bajo el rango 9:30-9:45 NY (ruptura bajista, a favor de la tendencia)
//   sin señal. Ahora, si la combinación está en prueba de reactivación, el motor de rentabilidad
//   la deja operar (decisión TRADE, modo REACTIVATION_TEST) siempre que su confianza técnica
//   alcance probationMinConfidence (65%); el riesgo ya se reduce por separado con
//   testRiskMultiplier (0.5x) en resolveCustomSignal, y la graduación/corte lo decide
//   checkReactivationOutcome() (5 operaciones, totalR > 0). No cambia nada para combinaciones
//   que NO están en prueba (siguen bloqueadas por las reglas D, A, B y C como antes).
// ============================================================
// Cambios v4.8.12 (2/10, a partir del /api/state del 2/10 — confirmado contra el código):
// - FIX (rachas de pérdidas que "resucitan" tras un reinicio): checkCircuitBreaker() y
//   checkCircuitBreakerAggregate() reseteaban el contador a 0 cuando entraba una ganada, pero
//   SOLO en memoria: nunca lo guardaban en disco (localStorage.setItem). Cualquier reinicio del
//   servidor (un deploy, o Render free que duerme y reinicia) volvía a leer la racha vieja, de
//   antes de la ganada, y la siguiente pérdida la sumaba encima. Prueba real: session_breakout_vwap
//   mostraba consecutiveLossesAggregate = 5 con una ganada en el medio (máximo posible = 2), y el
//   umbral del breaker agregado es 8: ese contador inflado podía apagar la estrategia en los 4
//   activos por pérdidas que ya habían sido "perdonadas" por una ganada. Es también la causa
//   probable del apagado indebido de EURUSD session_breakout_vwap (29/9) que se corrigió el 30/9.
//   Ahora ambas funciones guardan el reseteo en disco.
// - NUEVO: reconcileAggregateLossStreaks() al arrancar. Recalcula el contador agregado de cada
//   estrategia habilitada a partir de signalHistory (solo operaciones reales, sin sombra, de la
//   más nueva a la más vieja) cuando el historial contiene al menos una ganada que acota la
//   racha. Corrige de una vez el 5 actual de session_breakout_vwap. Si todo el historial
//   guardado son pérdidas no se toca (no se puede acotar). No toca estrategias eliminadas.
// - Sin cambios de parámetros de estrategia, SL/TP ni umbrales. Solo engine.js
//   (custom-strategies.js sin cambios, la v4.17 del 1/10 sigue vigente).
// ============================================================
// Cambios v4.8.11 (30/9, revisión completa de engine.js a partir del /api/state real del
// 30/9 — todos los puntos confirmados contra el código, ninguno por suposición):
// - FIX 1 (reactivación se deshacía sola): el bloque de arranque que re-aplica
//   state.autoDisabledStrategies sobre CONFIG.DISABLED_STRATEGIES_BY_SYMBOL (necesario para
//   que un redeploy no "olvide" un apagado) también re-apagaba las combinaciones que ya
//   estaban en state.reactivationTesting, y checkReactivationEligibility() las salteaba por
//   "ya en prueba": tras el primer redeploy quedaban apagadas Y marcadas "en prueba" para
//   siempre, con 0 operaciones (caso real: 13 combinaciones en 0/0 desde el 27/9, incluidas
//   XAUUSD kill_zone_ny y XAUUSD session_breakout_vwap). Ahora el arranque las saltea y
//   checkReactivationEligibility() es idempotente: cada ciclo vuelve a dejar habilitada
//   toda combinación que sigue en prueba.
// - FIX 2 (reactivación sin freno): disableCombinationByCircuitBreaker() salía temprano si la
//   combinación ya figuraba en autoDisabledStrategies — durante la prueba SIEMPRE figura, así
//   que el circuit breaker nunca la volvía a apagar y la rama "el breaker la volvió a apagar"
//   de checkReactivationOutcome() era inalcanzable. Además la racha vieja no se reseteaba al
//   entrar en prueba (el header v4.8.9 decía lo contrario): la primera pérdida de la prueba
//   ya cruzaba el umbral. Ahora se resetea la racha al entrar y el breaker puede re-apagar
//   durante la prueba.
// - FIX 3 (reactivación de combinaciones muertas): checkReactivationEligibility() ahora ignora
//   símbolos retirados (BTCUSD/ETHUSD), estrategias fuera de ENABLED_STRATEGIES (las 3
//   eliminadas el 16/9 y las apagadas por flag) y estrategias apagadas por el breaker AGREGADO.
//   Al arrancar se limpian de state.reactivationTesting las entradas muertas ya cargadas.
// - FIX 4 (racha de pérdidas desfasada): checkHistoryOutcomes() procesaba las señales resueltas
//   en el orden de state.signalHistory (la más nueva primero), así que con 2+ cierres en el
//   mismo ciclo la racha se contaba al revés. Ahora se procesan de la más vieja a la más
//   nueva. Además checkCircuitBreaker() contrasta el contador con
//   liveStrategyStatsBySymbol[..].recentResults (orden cronológico) y lo corrige si se
//   desfasó (caso real: EURUSD_session_breakout_vwap quedó con racha 2 teniendo una ganada
//   en el medio). updateLiveProfitabilityStats() ahora corre ANTES que
//   updateStrategyStatsBySymbol() para que el breaker ya vea el resultado nuevo.
// - FIX 5 (apagado indebido por racha desfasada): una sola vez al arrancar
//   ('pt_false_disable_fix_v1'), se vuelve a habilitar toda combinación que el breaker apagó
//   por una racha EN VIVO que el historial real no respalda (EURUSD session_breakout_vwap).
//   No toca las apagadas por seed/retroactivo/reactivación fallida ni las que sí se
//   sostienen con recentResults.
// - FIX 6 (documentación): los comentarios decían que liveStrategyStatsBySymbol "excluye
//   shadow". Es al revés y es a propósito (ver SHADOW_MODE): las operaciones en modo sombra
//   cuentan como muestra LIVE y para el breaker de la combinación. Hoy SHADOW_MODE.symbols
//   está vacío, así que solo afecta al historial del 20-25/9. Comentarios corregidos, sin
//   cambio de comportamiento.
// - NO cambia ningún parámetro de estrategia, SL/TP ni umbral de confianza. Requiere subir
//   solo engine.js (custom-strategies.js sin cambios).
// ============================================================
// Cambios v4.8.10 (28/9, plan de rentabilidad — decisiones de Soy tras auditar
// PROFITABILITY_ENGINE_V1, que existía desde el 18/9 y no había sido documentado
// en las auditorías previas):
// - FIX 1: PROFITABILITY_ENGINE_V1.probationMinConfidence bajó de 80% a 65%. Con
//   80%, una combinación sin muestra LIVE (GBPUSD, EURUSD_session_breakout_vwap)
//   quedaba bloqueada para siempre — sin señales no junta muestra, sin muestra
//   sigue exigiendo 80%, círculo cerrado. 65% sigue por encima del piso base de
//   confianza (55%) pero es alcanzable por estas estrategias en operación normal.
//   Sigue operando con la mitad del riesgo (probationRiskMultiplier) y la regla D
//   (deterioro reciente) corta igual si el resultado real viene mal.
// - FIX 2: seedLiveStatsFromClosedHistory() no excluía entradas shadow (riesgo 0,
//   simuladas). No cambia el seed ya consumido (solo XAUUSD/EURUSD, que nunca
//   estuvieron en shadow), pero corrige la función para cualquier reseed futuro.
// - NUEVO (custom-strategies.js): filtro de VWAP en kill_zone_ny — ver changelog
//   de ese archivo.
// ============================================================
// Cambios v4.8.9 (27/9, plan de rentabilidad punto 8 — reactivación inteligente):
// - Hasta esta versión, disableCombinationByCircuitBreaker() apagaba una combinación
//   símbolo+estrategia para siempre: nada la volvía a prender (confirmado revisando
//   todo el archivo, el único `delete state.autoDisabledStrategies[...]` que existía
//   era el de la migración de nombres de estrategia, no una reactivación real).
// - NUEVO: CONFIG.CIRCUIT_BREAKER_REACTIVATION, 3 capas, mismo patrón que
//   PROFITABILITY_ENGINE_V1.PROBATION (riesgo reducido + sin push mientras junta
//   muestra nueva, sin mezclarla con la racha que la apagó):
//   1) cooldown (7 días por defecto) desde que se auto-desactivó.
//   2) al cumplirse, checkReactivationEligibility() (corre 1 vez por ciclo completo,
//      ver refreshAllData) la saca de DISABLED_STRATEGIES_BY_SYMBOL y la mete en
//      state.reactivationTesting — vuelve a operar con testRiskMultiplier (0.5x) y
//      sin push.
//   3) checkReactivationOutcome() (mismo punto que actualiza stats en
//      checkHistoryOutcomes) decide al llegar a testSampleSize (5) operaciones:
//      totalR > 0 => reactivación completa (push avisando); si no, o si el circuit
//      breaker normal ya la volvió a apagar durante la prueba, vuelve a apagarse y
//      el cooldown arranca de nuevo.
// - NO cambia ningún parámetro de estrategia, SL/TP, umbral de confianza ni ninguna
//   de las reglas existentes del circuit breaker o del Motor de Rentabilidad V1.
// ============================================================
// Cambios v4.8.8-S2 (25-26/9, auditoría de rentabilidad — S2 porque engineVersion ya
// traía el string 4.8.8-S2 sin el bloque de changelog correspondiente; se documenta acá
// para que el header quede coherente con lo que corre):
// - FIX 1 (25/9): getCircuitBreakerThreshold() leía state.strategyStatsBySymbol (mezcla
//   seed histórico + real en vivo) para decidir si una combinación calificaba para el
//   umbral tolerante (qualifiedThreshold). Ahora lee state.liveStrategyStatsBySymbol
//   (solo real, excluye shadow), para no calificar con expectancy vieja que ya no
//   representa el desempeño real reciente.
// - FIX 2 (26/9): mismo problema en computeContextualScore() — el factor de historial
//   (+10/-15 de confianza) recibía state.strategyStatsBySymbol como symbolStats desde
//   el llamado a CustomStrategies.evaluateAll(). Ahora recibe
//   state.liveStrategyStatsBySymbol[symbol].
// - FIX 3 (25/9): SHADOW_MODE.symbols pasó de ['US500','GBPUSD'] a [] — los 4 símbolos
//   operan en vivo con push y riesgo real, sin la espera de 12 operaciones sombra.
// - FIX 4 (26/9): assertStrategyFlagsSync() no cubría SESSION_BREAKOUT_VWAP_ENABLED, la
//   única estrategia ACTIVA con flag propio en custom-strategies.js. Se agregó el check
//   y se exportó el flag (faltaba, hubiera tirado el servidor abajo al arrancar).
// - NO cambia ningún parámetro de estrategia, SL/TP ni umbral de confianza en sí —
//   solo la FUENTE de datos que alimenta el circuit breaker y el score.
// ============================================================
// Cambios v4.8.7 (23/9, hallazgo T1 de la auditoría del punto E: velas en formación):
// - CAUSA RAÍZ (confirmada con /api/state: candleAge.inProgressPct=100 en todos los activos):
//   evaluateAll() recibía ohlcv.candles con la última vela de 15m todavía abierta, así que
//   kill_zone_ny, supply_demand y session_breakout_vwap tomaban como "cierre" el precio del
//   momento del sondeo (falsos positivos por mechas, y rupturas confirmadas perdidas si el
//   sondeo llegaba con la vela siguiente ya abierta).
// - FIX 1: getClosedCandles() descarta la última vela si (apertura + timeframe) > ahora. Se aplica
//   SOLO a lo que se le pasa a evaluateAll() (velas del TF base y velas H1). checkHistoryOutcomes,
//   quote, feed stale y diagnósticos siguen usando las velas completas: el SL/TP se sigue
//   vigilando con el precio en vivo, como antes.
// - FIX 2: el refresco se alinea al cierre de cada vela (getAlignedRefreshDelayMs): el próximo
//   ciclo cae a CANDLE_ALIGN_OFFSET_MS (12 s) después de cada :00/:15/:30/:45 en vez de a
//   ciegas N minutos después del ciclo anterior. En Kill Zone se mantiene el sondeo de 4 min
//   para SL/TP y se agrega el ciclo alineado al cierre.
//   Si un ciclo empezó antes del cierre y lo cruzó (4 activos ~45 s), se repite a los 5 s.
// - FIX 3: las velas H1 se cachean 15 min (CONFIG.HTF_CACHE_TTL_MS) en getOHLCV; antes se
//   pedían en cada ciclo (el TTL global de ResponseCache es 30 s). forceRefresh lo saltea.
// - NO cambia ningún parámetro de estrategia, SL/TP, umbrales ni custom-strategies.js: las
//   estrategias ya identifican la vela de confirmación por su hora, no por "ahora".
// - Nuevo diagnóstico en /api/state: diagnostics.closedCandle[symbol] (última vela cerrada
//   evaluada y si se descartó una vela abierta). engineVersion ahora refleja la versión real.
// ============================================================
// Cambios v4.8.6 (23/9, punto B de la auditoría: keys legacy de auto-tune de símbolos retirados):
// - CAUSA RAÍZ (confirmada en /api/state del 23/9: autoTune.threshold mostraba BTCUSD=74 y
//   ETHUSD=70, y autoTune.stats las keys 'BTCUSD'/'ETHUSD' con datos congelados desde el
//   11/9): cleanupLegacyAutoTuneKeys() (v4.8.3) solo borra una key legacy si ASSETS[key]
//   existe, y BTCUSD/ETHUSD ya no están en ASSETS desde el 20/9, así que nunca las detectó.
// - FIX: nueva cleanupRetiredSymbolAutoTuneKeys(), una sola vez al arrancar (marca propia
//   'pt_autotune_retired_cleanup_v1', independiente de la v1 ya consumida), que borra SOLO las
//   keys de símbolo puro (sin '_estrategia') de los símbolos en RETIRED_SYMBOLS, en
//   autoTuneStats y autoConfidenceThreshold. runAutoTune() nunca las recrea (arma siempre
//   'SIMBOLO_estrategia'). NO toca el historial de operaciones ni las keys con estrategia
//   (el historial por período de BTC/ETH se conserva, decisión del 20/9).
// - Al retirar otro activo en el futuro, agregarlo a RETIRED_SYMBOLS y cambiar el número de
//   la marca (v2, v3...) para que la limpieza corra de nuevo.
// ============================================================
// Cambios v4.8.5 (23/9, punto H de la auditoría: backoff de NewsCalendar):
// - CAUSA RAÍZ (confirmada en el log de Render del 23/9): NewsCalendar.getEvents() solo
//   respetaba el backoff si ya existía this._cache de un fetch exitoso previo. Si el proceso
//   nunca logró traer el calendario (caso actual: proxy allorigins sin respuesta + feed directo
//   con HTTP 429 desde la IP de Render), _cache queda null y CADA símbolo reintentaba el fetch
//   completo en cada ciclo (4 intentos por ciclo, ~8s de timeout del proxy cada uno, demorando
//   el ciclo de precios y perpetuando el 429).
// - FIX: el backoff ahora se guarda aparte (_lastFailAt) y se respeta AUNQUE no haya cache;
//   además los pedidos simultáneos comparten un único fetch en curso (_inflight). Resultado:
//   como máximo 1 intento (proxy+directo) cada BACKOFF_MS (30min), no 4 por ciclo.
// - NO cambia el feed, el proxy, CACHE_MS/BACKOFF_MS ni cómo se usa el calendario en el score.
//   Nota: mientras el feed siga bloqueado, el ajuste por noticias sigue sin datos (array vacío),
//   igual que hoy; este fix solo elimina el desperdicio y las demoras.
// ============================================================
// Cambios v4.8.4 (23/9, punto I de la auditoría: velas sin proveedor en GBPUSD/US500):
// - CAUSA RAÍZ (confirmada con /api/state y log de Render del 23/9): (a) Twelve Data llegó a
//   786/800 pedidos porque TWELVEDATA_DAILY_LIMIT no está definida en Render (el motor se
//   autolimita a 800 pese al plan Grow); al agotar el cupo interno queda afuera de getOHLCV y
//   no queda ningún proveedor de velas real. (b) FMP (402) y Finnhub (403) NO incluyen velas
//   OHLCV en su plan gratis: el error no es de cupo, es de plan. Como el cooldown es por
//   PROVEEDOR ENTERO, ese 402/403 de velas también sacaba de circulación sus cotizaciones
//   (que sí funcionan) durante 60/15 min. (c) Tras un 429 de Twelve Data (cooldown 10 min), si
//   otro proveedor estaba "listo" getOHLCV probaba solo a ese y salteaba a Twelve Data.
// - FIX 1: nuevo flag ohlcvSupported en los adaptadores. fmp y finnhub quedan SOLO para
//   cotizaciones (ohlcvSupported=false); se rehabilitan sin tocar código con las variables de
//   entorno FMP_OHLCV_ENABLED=true / FINNHUB_OHLCV_ENABLED=true si algún día cambian de plan.
//   getOHLCV filtra por ese flag antes de armar la lista de elegibles.
// - FIX 2: un 429 "pelado" de Twelve Data (sin texto de cupo diario) ahora enfría 90s en vez
//   de 10min (típico por-minuto tras redeploy). Errores de cupo diario, 401, 402, 403, etc.
//   y el resto de los proveedores: sin cambios.
// - NO cambia ninguna estrategia, umbral, SL/TP ni compuerta. Acción de configuración pendiente
//   del usuario (no es código): definir TWELVEDATA_DAILY_LIMIT=none en Render.
// ============================================================
// Cambios v4.8.3 (22/9):
// - FIX: motor de aprendizaje mostraba datos muertos de hace 11 días (ver
//   cleanupLegacyAutoTuneKeys() al final del archivo).
// - AHORRO DE CUPO (decisión del usuario): forex/oro dejan de pedir datos fuera de la
//   sesión Londres+NY (3:00-17:00 NY, lun-vie). Ver isLondonNYSession(). No cambia
//   ninguna estrategia ni parámetro de entrada/SL/TP, solo cuándo se consulta precio.
// - runAutoTuneForKey ya aprendía correctamente por symbol+estrategia desde el 11/9,
//   pero las keys viejas por-símbolo-solo nunca se borraron de autoTuneStats/
//   autoConfidenceThreshold. /api/state las seguía mostrando como si fueran el
//   aprendizaje vigente. Limpieza única al arrancar.
// ============================================================
// PULSE TRADE v4.8.2 - MOTOR DE SEÑALES PROFESIONAL
// ============================================================
// Cambios v4.8.2 (21/9, FIX: la app no mandaba push a la pantalla bloqueada):
// - CAUSA RAÍZ: CONFIG.SHADOW_MODE.symbols tenía los 4 activos. Como las stats LIVE arrancan
//   en 0, toda señal de XAUUSD/EURUSD caía en modo sombra (sin push, riskWeight 0). La señal
//   se veía dentro de la app (cartel 👻 SOMBRA) pero nunca se disparaba notifyNewSignal().
// - SHADOW_MODE.symbols vuelve a ['US500','GBPUSD'] (la decisión del 20/9).
// - seedLiveStatsFromClosedHistory(): siembra única de las stats LIVE de XAUUSD/EURUSD desde
//   sus operaciones reales cerradas (closed_signals), para que salgan del "círculo cerrado"
//   sin depender de confianza >=80%. Se apaga con seedFromClosedHistory.enabled=false.
// - notifyNewSignal(): log '[push] enviando ...' en Render en cada push real intentado.
// ============================================================
// PULSE TRADE v4.8.1 - MOTOR DE SEÑALES PROFESIONAL
// ============================================================
// Cambios v4.8.1 (20/9, ETAPA 0 de la auditoría — SOLO instrumentación, SIN cambios de lógica):
// Ninguna señal, compuerta, umbral ni cálculo cambia. Se agrega state.diagnostics (expuesto en
// /api/state -> diagnostics) para confirmar con datos reales, sin depender de logs de Render:
//  (a) candleAge[symbol]: antigüedad de la última vela del TF base en cada ciclo y si está
//      "en formación" (edad < timeframe). Confirma o descarta la hipótesis C2 (la última vela
//      llega abierta y se evalúa como cerrada). Incluye contadores acumulados desde el arranque.
//  (b) quote[symbol]: proveedor, bid, ask, spread y si es estimado. costGate[symbol]: última
//      evaluación real de la compuerta de costo (spread usado, stop, % del stop). Confirma C4.
//  (c) providerUsage: cupo diario efectivo y uso del día por proveedor (TWELVEDATA_DAILY_LIMIT
//      leído del entorno). Confirma A8.
// ============================================================
// ============================================================
// PULSE TRADE v4.8.0 - MOTOR DE SEÑALES PROFESIONAL
// ============================================================
// Cambios v4.8.0 (20/9, "ordenar": activos XAUUSD/EURUSD/US500/GBPUSD, sin crypto):
// - ASSETS: se sacan BTCUSD/ETHUSD; se agregan US500 (Twelve Data 'SPX', requiere plan
//   Grow) y GBPUSD. Se retiran del código los adapters okx/binance/coingecko y el chequeo
//   rápido de precio crypto. BACKTEST.SYMBOLS, spreads estimados, buffers de TP y
//   DISABLED_STRATEGIES_BY_SYMBOL alineados a los 4 activos.
// - HORARIOS POR INSTRUMENTO (getMarketStatus): cierre semanal, pausa diaria, feriados y
//   DST de Exness por perfil (forex/oro/índice). Cerrado => sin pedidos de datos. Tramos de
//   bloqueo (15 min antes de una pausa, 30 después de reabrir, rollover forex) y feed sin
//   velas nuevas => se sigue trackeando SL/TP pero NO se emiten señales nuevas. Estado
//   por activo expuesto en /api/state (marketStatus). US500: horario ESTIMADO, verificar.
// - MODO SOMBRA (CONFIG.SHADOW_MODE) para US500 y GBPUSD: sin muestra LIVE suficiente se
//   registran sin push, con riskWeight 0 y fuera del Daily Risk Guard. Rompe el círculo
//   "sin muestra no opera / sin operar no hay muestra" del Motor de Rentabilidad V1.
// - Estrategias: whitelist = kill_zone_ny, supply_demand, session_breakout_vwap. Las dos
//   de crypto quedan apagadas (flags sincronizados, ver assertStrategyFlagsSync).
// - FIX AlphaVantage: todo símbolo que no fuera EURUSD se mapeaba a 'XAU' (GBPUSD habría
//   traído el precio del oro). Ahora la divisa sale del símbolo.
// - Un error de "símbolo no incluido en tu plan" bloquea solo proveedor+símbolo (6h), no
//   el proveedor entero (ver markProviderCooldown).
// - Twelve Data: límite diario configurable (TWELVEDATA_DAILY_LIMIT=none tras plan Grow).
// - News: GBPUSD suma noticias de GBP al score contextual (NEWS_CURRENCIES_BY_SYMBOL).
// - retireRemovedSymbols(): operaciones 'pending' de BTC/ETH pasan a 'expired' (0R, sin
//   impacto en estadísticas) para no quedar "en curso" para siempre.
// ============================================================
// ============================================================
// PULSE TRADE v4.7.9 - MOTOR DE SEÑALES PROFESIONAL
// ============================================================
// Cambios v4.7.9 (18/9, auditoría completa a pedido de Soy — "revisa todo completo"):
// - Circuit breaker AGREGADO (state.autoDisabledStrategiesAggregate): bug confirmado
//   y ya anotado el 28/8, seguía sin corregir. Al arrancar el proceso solo se
//   reaplicaban las desactivaciones automáticas INDIVIDUALES sobre
//   CONFIG.DISABLED_STRATEGIES_BY_SYMBOL, nunca las agregadas — así que tras
//   cualquier redeploy de Render (CONFIG vuelve a sus valores fijos), una estrategia
//   apagada por el breaker agregado volvía a operar en los 4 símbolos sin aviso,
//   mientras /api/state seguía mostrando la desactivación como vigente. Corregido en
//   dos puntos: el bloque de reaplicación al arrancar (ahora también recorre
//   autoDisabledStrategiesAggregate) y applyRetroactiveCircuitBreaker() (ahora también
//   evalúa consecutiveLossesAggregate contra el umbral vigente). Se extrajo
//   disableAggregateByCircuitBreaker() para que la lógica de apagado no esté
//   duplicada entre el disparo en vivo (checkCircuitBreakerAggregate) y el
//   retroactivo — mismo patrón que ya existía para el breaker individual.
// - Ver también custom-strategies.js v4.13 (mismo día): fix de SL sin colchón y sin
//   piso de RR en el Modo B de session_breakout_vwap.
// ============================================================
// PULSE TRADE v4.7.8 - MOTOR DE SEÑALES PROFESIONAL
// ============================================================
// Cambios v4.7.8 (16/9, hallazgo real: "app sin emitir señales desde el 14/9"):
// - CONFIG.CONFIDENCE_THRESHOLD bajado de 70 a 65. Causa raíz confirmada con datos
//   reales de /api/state: el umbral por symbol+estrategia (vigente desde el 11/9)
//   cae a este fallback fijo hasta juntar 10 operaciones reales cerradas bajo su
//   key actual — y ninguna combinación de kill_zone_ny (renombrada el 30/8) llegó
//   nunca a esas 10, porque casi todas sus señales rondan 55-65% de confianza,
//   por debajo del fallback viejo de 70. Sin operaciones reales, nunca se junta
//   la muestra que permitiría a auto-tune bajar el umbral — círculo cerrado. El
//   fallback (70) además era más estricto que AUTO_TUNE.minThreshold (65, el piso
//   más bajo que el propio sistema se permite), una inconsistencia en sí misma.
// ============================================================
// PULSE TRADE v4.7.7 - MOTOR DE SEÑALES PROFESIONAL
// ============================================================
// Cambios v4.7.7 (16/9, plan de rentabilidad — ver respaldo consolidado del mismo día):
// - ENABLED_STRATEGIES: sacadas pivots_breakout_reversal, bollinger_squeeze,
//   ema_cross_scalping — eliminadas del código en custom-strategies.js (no solo
//   desactivadas). Evidencia: -9.75R, -1.85R y -3.27R respectivamente en el período
//   27/8-14/9, sin tesis de mercado real. DISABLED_STRATEGIES_BY_SYMBOL y
//   SIGNAL_EXPIRATION_MS_BY_STRATEGY limpiados de referencias a las 3.
// - CIRCUIT_BREAKER: umbral fijo (3, 14/9) reemplazado por dos niveles según calidad
//   histórica real de cada combinación (getCircuitBreakerThreshold): >=15 operaciones
//   + expectancy positiva -> tolera 5 pérdidas seguidas; cualquier otra combinación
//   -> se apaga a la 2ª. Corrige el efecto colateral confirmado del 14/9 (apagó
//   kill_zone_ny en XAUUSD, la mejor estrategia del sistema, con solo 3 pérdidas).
//   applyRetroactiveCircuitBreaker() y seedStrategyStatsFromBacktest() ahora
//   comparten la lógica de apagado vía disableCombinationByCircuitBreaker().
// - seedStrategyStatsFromBacktest(): fix del bug real encontrado en la auditoría —
//   una combinación seeded con 0 ganadas nunca tocaba consecutiveLosses (caso real:
//   session_false_breakout en EURUSD, 0G/6P, nunca vista por el Circuit Breaker).
//   Ahora, cuando wins===0 y losses>0, la racha es exactamente losses (no hay
//   ganada que la corte) y se evalúa contra el circuit breaker al momento del seed.
// - STRATEGY_RISK_WEIGHT: fix de bug real — tenía la key vieja 'ny_open_kill_zone'
//   en vez de 'kill_zone_ny' (renombrada 30/8), así que el multiplicador 1.5x de la
//   mejor estrategia del sistema nunca se aplicaba desde que se implementó (15/9).
// - NUEVO: modo probation/sombra (CONFIG.PROBATION, CONFIG.PROBATION_STRATEGIES,
//   checkProbationGraduation()) — cualquier estrategia que se agregue de ahora en
//   más y se ponga en PROBATION_STRATEGIES corre sin notificar por push hasta
//   juntar 20 señales resueltas (entre los 4 símbolos) con R neto positivo.
// - session_false_breakout restringida a BTCUSD/ETHUSD en custom-strategies.js (sin
//   cambios acá, ya viene filtrada por symbol desde evaluateAll()).
// Cambios v4.7.6 (11/9, auto-tune por symbol+estrategia):
// - Causa raíz confirmada leyendo el código real: runAutoTune(symbol) calculaba
//   un único umbral de confianza por símbolo, mezclando en una sola expectancy
//   el historial cerrado de TODAS las estrategias de ese símbolo. Caso real
//   detectado con /api/state en producción: ny_open_kill_zone en BTCUSD
//   (+11.17R, la mejor combinación de toda la app) compartía el mismo umbral
//   adaptativo que pivots_breakout_reversal en BTCUSD (-4.29R, ya desactivada
//   por Circuit Breaker) — una estrategia mala podía frenar arriba el umbral y
//   bloquear señales válidas de la buena, o viceversa.
// - runAutoTune() ahora agrupa por symbol+estrategia (misma key que ya usan
//   activeCustomSignals/lastCustomSignalAt) antes de llamar a
//   runAutoTuneForKey(); resolveCustomSignal() lee el umbral con esa misma key
//   nueva en vez de state.autoConfidenceThreshold[symbol]. resetAutoTune()
//   ajustado para vaciar el objeto completo (antes solo repoblaba por symbol,
//   dejando huérfanas las keys nuevas symbol_estrategia).
// - Efecto colateral esperado, no es un bug: cada key nueva junta su propia
//   muestra más despacio que antes (ya no comparte volumen con otras
//   estrategias del mismo símbolo), así que puede tardar más en alcanzar
//   AUTO_TUNE.minSampleSize (10) la primera vez que corre para una combinación.
// - Pendiente fuera de este archivo: si server.js expone autoTune.threshold en
//   /api/state asumiendo claves por symbol (como en el respaldo del 11/9 antes
//   de este fix), va a mostrar ahora claves symbol_estrategia — revisar ese
//   archivo si el front/estado público rompe algo con el formato nuevo.
// Cambios v4.7.5 (27/8, Etapa 3 — cierre del hallazgo HTF "insuficiente 60/90"):
// - Causa raíz confirmada leyendo el código (no solo el log): getOHLCV() cacheaba
//   en state.klineHistory[symbol], una sola clave por símbolo sin distinguir
//   timeframe. El pedido HTF (1h, 60 velas) pisaba la caché que acababa de dejar
//   el pedido de TF base (15m, ~90-100 velas) en el mismo ciclo. Riesgo real (no
//   solo ruido de log): si los proveedores fallaban al pedir TF, el fallback podía
//   devolver velas de 1h creyendo que eran de 15m (contaminaba evaluateAll()); y
//   quickPriceCheck() (BTC/ETH) podía escanear SL/TP intrabar contra velas de 1h
//   en vez de 15m, con rango de precio por vela ~4x más ancho. Caché separada
//   ahora por symbol+tf (state.klineHistory[symbol][tf]) en los 4 puntos que la
//   leían/escribían (getOHLCV x3, refreshAsset fallback, quickPriceCheck).
// - Efecto colateral del warning en sí (log "OHLCV insuficiente...60, mínimo 90"):
//   confirmado que era además comparación equivocada — OHLCV_STRATEGY_MIN_CANDLES=90
//   es el piso de bollinger_squeeze en TF base, se aplicaba también al pedido HTF
//   (limit=60) sin distinguir. Ahora el piso de 90 solo aplica cuando el pedido es
//   de TF base (limit >= 90); para HTF se compara contra lo efectivamente pedido.
// Cambios v4.7.4 (25/8, Etapa 3 — cierre del hallazgo 5/7.3):
// - Causa raíz confirmada con los datos reales de CONFIG (no con más logs): a 1min
//   de intervalo, Kill Zone NY (180min) por sí sola necesitaba hasta 1080 llamadas
//   de twelveData solo entre EURUSD y XAUUSD (3 llamadas/ciclo -quote+OHLCV TF+OHLCV
//   HTF- x 2 símbolos x 180 ciclos), sumado a ~504/día del resto de la jornada a
//   15min — superaba el cupo de 800/día dentro de la propia ventana de Kill Zone,
//   sin llegar a la tarde. killZoneIntervalMs pasó de 60s a 4min (45 ciclos en la
//   ventana, ~774 llamadas/día totales, con margen). alphaVantage (25/día) sigue
//   siendo un punto débil aparte: cualquier fallo puntual de twelveData lo agota
//   casi de inmediato como fallback — no resuelto por este cambio, queda para otra
//   etapa si se repite.
// Cambios v4.7.3 (25/8, Etapa 3 — scoring contextual):
// - refreshAsset() ahora pasa state.strategyStatsBySymbol[symbol] como symbolStats
//   (5º parámetro nuevo) a CustomStrategies.evaluateAll(), para que el score
//   contextual de cada señal pueda considerar el historial reciente real.
// - resolveCustomSignal(): confidence ya no se hardcodea en null — usa el score
//   que ahora calcula computeContextualScore() en custom-strategies.js.
//   Informativo por decisión explícita del usuario, no filtra ninguna señal.
// Cambios v4.7.2 (25/8, Etapa 3 — hallazgo de logs de producción):
// - Visibilidad de exclusión por cupo diario (7.3): cuando un proveedor queda
//   afuera de eligible en getQuote/getOHLCV por agotar su cupo (PROVIDER_DAILY_LIMITS),
//   ahora se loguea explícitamente (logQuotaExcluded) y queda en
//   state.providerQuotaExclusions, expuesto por /api/state. Antes desaparecía en
//   silencio de la lista — se detectó así el caso de EURUSD atrapado 2+ horas con
//   solo exchangerate (congelado) disponible, sin poder confirmar si twelveData
//   y/o alphaVantage estaban excluidos por cupo o por otra causa.
// Cambios v4.7.1 (25/8, auditoría Etapa 3):
// - CONFIG.PROVIDER_PRIORITY (fallback global): orden corregido, exchangerate al
//   final. Código muerto en la práctica (los 4 activos actuales definen su propio
//   providerPriority), corregido para no heredar un orden malo si se agrega un
//   5º activo sin especificarlo.
// - Cabecera de versión actualizada: no reflejaba el fix ATR v4.7 ni los fixes del
//   25/8 (quickPriceCheck, visibilidad H1) que ya estaban en el código.
// Cambios v4.7 (Etapa 3, auditoría de cierre de operaciones):
// - checkHistoryOutcomes y evaluateCustomSignalOutcome: para estrategias con TP2 real
//   (ny_open_kill_zone, bollinger_squeeze), ya no cierran la señal en 'win' apenas toca
//   TP1 — siguen hasta TP2 o SL. TP1 queda solo como marca informativa (tp1HitAt).
// - SL adaptado a volatilidad con ATR14 en pivots_breakout_reversal y ema_cross_scalping
//   (antes % fijo del precio), con fallback automático al % fijo si faltan velas.
// - Circuit Breaker: auto-desactiva una estrategia en un activo tras 5 pérdidas
//   consecutivas (CONFIG.CIRCUIT_BREAKER), complementa a DISABLED_STRATEGIES_BY_SYMBOL.
// Cambios v4.6.4:
// - fmp: detección de congelamiento (mismo patrón que exchangerate v4.6.3), por
//   símbolo, ante el freeze de ~30min visto en XAUUSD cuando fmp era el proveedor activo.
// - CoinGecko OHLCV: reemplazado /coins/{id}/ohlc (granularidad fija de CoinGecko,
//   topeaba en 48 velas/día sin importar qué se pidiera) por /market_chart, agregado
//   en velas de 15m/1h genuinas por bucket de tiempo — mismo timeframe que ya
//   esperaban las estrategias, sin alterar sus condiciones de entrada.
// Cambios v4.6.3:
// - EURUSD: exchangerate (open.er-api.com) pasado de proveedor primario a último
//   recurso — su tasa se actualiza 1x/día y quedaba "congelada" horas seguidas,
//   bloqueando el cierre por SL/TP de señales activas en EURUSD.
// - Adapter exchangerate: detección de congelamiento (mismo valor >15min) que
//   rechaza la data en vez de darla por buena, incluso como último recurso.
// Cambios v4.6.2:
// - Ajuste de holgura dinámica para XAUUSD: amplía el SL un 50% y recalcula 
//   los TPs para mantener el mismo ratio Riesgo:Beneficio (RR), evitando 
//   que las mechas del oro barren stops fijos.
// - Filtro de estrategias por rendimiento real (ENABLED_STRATEGIES / DISABLED_STRATEGIES_BY_SYMBOL).
// - Desactivadas: rsi_divergence, price_action_rsi_ema, ema_cross_scalping (solo en ETHUSD), smc.
// - Agregada métrica avgR (R-multiple promedio) a estadísticas en vivo y backtest.
// - Limpieza total y definitiva de errores de sintaxis/espacios rotos.
// ============================================================
const { sendPushToAll } = require('./subscriptions');
const CustomStrategies = require('./custom-strategies');
const ExitAssist = require('./exit-assist'); // v4.8.26: solo medicion y aviso de agotamiento
const ENGINE_VERSION = '4.8.44'; // v4.8.40: unica fuente de la version (diagnostics, backtest de la app, backtest de tendencia y tablero)
// v4.8.33 (6/11): backtest en R. Si el archivo falta o no carga, el motor sigue sin backtest (no se cae).
let BacktestReport = null;
try { BacktestReport = require('./backtest-report'); } catch (e) { console.warn('[backtest-report] no se pudo cargar:', e.message); }
// v4.8.43: canales de ruptura en BTCUSD/ETHUSD (compra y venta). Si el archivo falta o no carga, el motor sigue sin ellos (no se cae).
let CryptoChannels = null;
try { CryptoChannels = require('./crypto-channels'); } catch (e) { console.warn('[crypto-channels] no se pudo cargar:', e.message); }
let PullbackDaily = null; // v4.8.44
try { PullbackDaily = require('./pullback-daily'); } catch (e) { console.warn('[pullback-daily] no se pudo cargar:', e.message); }
// v4.8.36: backtest de tendencia en velas diarias (solo medicion).
let TrendBacktest = null;
try { TrendBacktest = require('./trend-backtest'); } catch (e) { console.warn('[trend-backtest] no se pudo cargar:', e.message); }
// v4.8.37: activos que NO estan en el ciclo en vivo y solo se usan para el tablero y el backtest de tendencia en velas diarias.
const TREND_EXTRA_ASSETS = {
  BTCUSD: { name: 'BTC/USD', symbols: { twelveData: 'BTC/USD' }, decimals: 2, pipSize: 1 },
  ETHUSD: { name: 'ETH/USD', symbols: { twelveData: 'ETH/USD' }, decimals: 2, pipSize: 0.1 }
};
const TREND_EXTRA_SPREAD_PIPS = { BTCUSD: 30, ETHUSD: 15 }; // ESTIMADO (~US$30 en BTC, ~US$1.5 en ETH): ajustar con el spread real de la cuenta
const TREND_BOARD_SYMBOLS = ['XAUUSD', 'US500', 'BTCUSD', 'ETHUSD'];
const CONFIG = {
  REFRESH_INTERVAL: 30000,
  HISTORY_LIMIT: 50,
  REQUEST_TIMEOUT: 8000,
  MAX_RETRIES: 2,
  RETRY_DELAY: 1000,
  CACHE_TTL: 30000,
  // Mínimo real de velas 15m que exige la estrategia activa más demandante
  // (bollinger_squeeze, candles.length >= 90 — confirmado en auditoría de
  // custom-strategies.js del 25/8, Etapa 1). No confundir con el `limit=100`
  // que se pide a los proveedores: 100 es un techo de pedido, no un piso
  // funcional. Re-verificar si custom-strategies.js cambió desde esa fecha.
  OHLCV_STRATEGY_MIN_CANDLES: 90,
  // FIX (16/9, hallazgo real: "no emite señales desde el 14/9"): este fallback se
  // usa cuando una combinación symbol+estrategia todavía no junta las
  // AUTO_TUNE.minSampleSize (10) operaciones reales cerradas bajo su key actual —
  // pasa con cualquier estrategia recién renombrada (kill_zone_ny desde el 30/8) o
  // recién reactivada. Antes era 70, MÁS ESTRICTO que AUTO_TUNE.minThreshold (65,
  // el piso más bajo al que el propio sistema se autoriza a bajar el umbral).
  // Efecto confirmado con datos reales de /api/state del 16/9: señales de
  // kill_zone_ny detectadas con 55-65% de confianza quedaban SIEMPRE por debajo
  // de 70 → nunca se tomaba una operación real bajo la key nueva → nunca se
  // juntaban las 10 muestras necesarias para que autoTune pudiera bajar el
  // umbral → círculo cerrado, silencio total (coincide con el corte real de
  // señales calculado desde los timestamps del historial, ~14/9). Bajado a 65
  // para que el fallback nunca sea más estricto que el propio mínimo del sistema.
  CONFIDENCE_THRESHOLD: 65,
  SIGNAL_COOLDOWN_MS: 15 * 60 * 1000,
  SIGNAL_EXPIRATION_MS: 72 * 60 * 60 * 1000,
  SIGNAL_EXPIRATION_MS_BY_STRATEGY: {
    kill_zone_ny: 4 * 60 * 60 * 1000,
    london_open_retest: 4 * 60 * 60 * 1000 // v4.8.32: estrategia intradia de la apertura de Londres
  },
  // FIX (7.3, sesión 25/8, cierre): killZoneIntervalMs pasó de 60s a 4min. Con datos
  // reales de CONFIG (cupo twelveData 800/día, 3 llamadas por ciclo por símbolo
  // -quote+OHLCV TF+OHLCV HTF-, EURUSD y XAUUSD con twelveData como proveedor #1):
  // fuera de Kill Zone ya se gastan ~504 llamadas/día (84 ciclos x 3 x 2 símbolos).
  // A 1min, Kill Zone (180min) sumaba 1080 llamadas más -> agotaba el cupo dentro
  // de la propia ventana, sin llegar a la tarde (caso real EURUSD 25/8). A 4min,
  // Kill Zone suma 270 llamadas (45 ciclos x 6) -> total ~774/día, con margen.
  DYNAMIC_REFRESH: {
    normalIntervalMs: 15 * 60 * 1000,
    killZoneIntervalMs: 4 * 60 * 1000
  },
  // v4.8.7 (T1): el ciclo alineado cae este tiempo después del cierre de cada vela, para dar
  // margen a que el proveedor publique la vela recién cerrada.
  CANDLE_ALIGN_OFFSET_MS: 12000,
  // v4.8.7: las velas H1 solo cambian una vez por hora; se reusan este tiempo entre ciclos.
  HTF_CACHE_TTL_MS: 15 * 60 * 1000,
  // (20/9) Retirado CRYPTO_QUICK_CHECK_INTERVAL_MS: el chequeo rápido de precio era solo
  // para BTC/ETH, que salieron de la app.
  // NUEVO (Etapa 3 real — auditoría de filtros de señal, Punto 6): antes ningún costo
  // de spread se restaba de los resultados. checkHistoryOutcomes calculaba rMultiple
  // "en limpio" (solo distancia de precio a SL/TP1/TP2), así que los winrates y R
  // acumulados en las stats (patternStats, strategyStatsBySymbol, autoTune) venían
  // mejor de lo que serían operando de verdad, sin descontar lo que cobra el bróker
  // en cada entrada/salida. Estos valores son ESTIMADOS (spread típico retail por
  // activo, en las mismas unidades "pips" que ya usa toPips()/h.slPips) — ajustalos
  // con el spread real que veas en tu cuenta de Exness si difiere. El costo se
  // descuenta UNA vez por operación cerrada (se asume que se paga en la entrada,
  // no se duplica en la salida).
  ESTIMATED_SPREAD_PIPS_BY_SYMBOL: {
    EURUSD: 1.5,  // pipSize 0.0001 -> ~1.5 pips
    GBPUSD: 2.0,  // pipSize 0.0001 -> ~2 pips (ESTIMADO 20/9 — ajustalo con el spread real de tu cuenta)
    XAUUSD: 3.5,  // pipSize 0.1 -> ~0.35 en precio
    US500: 6      // pipSize 0.1 -> ~0.6 puntos de índice (ESTIMADO 20/9 — ajustalo con el spread real)
  },
  // NUEVO (30/8): checkHistoryOutcomes marca "win" apenas la mecha (high/low) de
  // una vela del proveedor de datos (Twelve Data/FMP/AlphaVantage) toca TP1/TP2.
  // Caso real detectado: XAUUSD marcó "win" en la app sin que el broker del
  // usuario (Exness) mostrara ese mismo mínimo — cada feed tiene su propia mecha,
  // sobre todo en Oro. Este buffer exige que el precio vaya ESE TANTO MÁS ALLÁ del
  // TP (en pips, mismas unidades que ESTIMATED_SPREAD_PIPS_BY_SYMBOL) antes de
  // confirmar el toque — un margen de tolerancia a la diferencia entre feeds, no
  // una garantía de que va a coincidir siempre con Exness. Por ahora solo XAUUSD
  // (activo donde se reportó el caso); los demás símbolos quedan en 0 (sin
  // cambio de comportamiento) hasta que haya evidencia de que lo necesitan.
  TP_CONFIRMATION_BUFFER_PIPS_BY_SYMBOL: {
    EURUSD: 0,
    GBPUSD: 0,
    XAUUSD: 15, // pipSize 0.1 -> 1.5 en precio
    US500: 0
  },
  HTF_MAP: { '5m': '1h', '15m': '1h' },
  // FIX (09/9): edad máxima para usar el fallback de state.lastQuote en refreshAsset.
  // Pasado este límite, un quote cacheado se considera demasiado viejo para operar
  // sobre él y el ciclo cae a 'no-data' en vez de mostrar un precio "vivo" desactualizado.
  QUOTE_CACHE_MAX_AGE_MS: 20 * 60 * 1000, // 20 min
  AUTO_TUNE: {
    minSampleSize: 10,
    windowSize: 20,
    targetExpectancyLow: 0.35,
    targetExpectancyHigh: 0.95,
    step: 2,
    minThreshold: 65,
    maxThreshold: 65, // v4.8.28: era 90. Con 65 el umbral adaptativo nunca supera al base (CONFIDENCE_THRESHOLD)
    PATTERN_MIN_SAMPLE: 8,
    PATTERN_MAX_BONUS: 8
  },
  // v4.8.35: activos pausados del ciclo en vivo (ver changelog). Siguen en ASSETS y en el backtest.
  // v4.8.44c (5/12): US500 tambien se pausa del ciclo de 15 min (sin estrategias intradia encendidas; sigue con tendencia diaria y pullback diario, que piden sus propias velas).
  PAUSED_SYMBOLS: ['EURUSD', 'GBPUSD', 'US500'],
  BACKTEST: {
    SYMBOLS: ['XAUUSD', 'EURUSD', 'US500', 'GBPUSD'],
    CANDLE_LIMIT: 1000,
    TWELVEDATA_CANDLE_LIMIT: 800,
    TIMEFRAMES: ['15m', '1h'],
    MIN_LOOKBACK: 60,
    WINDOW_SIZE: 150,
    MAX_HOLD_CANDLES: 200,
    COOLDOWN_CANDLES: 6,
    RERUN_INTERVAL_MS: 24 * 60 * 60 * 1000,
    RETRY_INTERVAL_MS: 60 * 60 * 1000,
    SEED_CAP: 40,
    YIELD_EVERY: 40
  },
  // Fallback usado solo si un activo no define su propio providerPriority (hoy los
  // 4 activos actuales sí lo definen, así que este array no se usa en la práctica).
  // Orden corregido el 25/8 (mismo criterio que EURUSD desde v4.6.3): exchangerate
  // (open.er-api.com) al final por actualizar su tasa 1x/día, no como primario.
  PROVIDER_PRIORITY: ['twelveData', 'alphaVantage', 'exchangerate'],
  ENDPOINTS: {
    EXCHANGERATE: 'https://open.er-api.com/v6/latest',
    TWELVEDATA: 'https://api.twelvedata.com',
    FINNHUB: 'https://finnhub.io/api/v1',
    ALPHAVANTAGE: 'https://www.alphavantage.co/query',
    FMP: 'https://financialmodelingprep.com/stable'
  },
  // v4.6: LISTA BLANCA - Solo estas estrategias están permitidas para operar
  // FIX (16/9, plan de rentabilidad): sacadas pivots_breakout_reversal,
  // bollinger_squeeze, ema_cross_scalping — eliminadas del código en
  // custom-strategies.js (no solo desactivadas), ver respaldo del 16/9.
  // (20/9) Con crypto fuera de la app quedan 3 activas. eth_momentum_breakout (solo ETHUSD) y
  // session_false_breakout (solo BTC/ETH) siguen en custom-strategies.js pero APAGADAS: sus
  // flags en ese archivo pasaron a false, y assertStrategyFlagsSync() exige que coincidan
  // con esta lista. Para reactivar una, cambiar los DOS lados.
  ENABLED_STRATEGIES: [
    'kill_zone_ny',          // los 4 activos
    'supply_demand',         // los 4 activos
    'session_breakout_vwap', // EURUSD/XAUUSD/GBPUSD — ver SESSION_BREAKOUT_VWAP_SYMBOLS en custom-strategies.js
    'london_open_retest'     // v4.8.32: EURUSD/GBPUSD/XAUUSD — ver LONDON_OPEN_RETEST_SYMBOLS en custom-strategies.js
  ],
  // v4.6: LISTA NEGRA POR ACTIVO - Desactiva estrategias específicas que fallan en un activo
  // v4.7: CIRCUIT BREAKER - auto-desactiva una estrategia en un activo tras N pérdidas
  // consecutivas, sin esperar a que Soy sume tablas de WhatsApp a mano. Se guarda en
  // Supabase (state.consecutiveLosses) para sobrevivir reinicios, igual que
  // activeCustomSignals. No reemplaza DISABLED_STRATEGIES_BY_SYMBOL (que sigue siendo
  // la lista manual "para siempre"), la complementa con desactivaciones automáticas
  // temporales que Soy revisa y decide si mantener.
  CIRCUIT_BREAKER: {
    enabled: false, // v4.8.28: apagado (ver changelog). true = vuelve el comportamiento anterior.
    // FIX (16/9, plan de rentabilidad): el umbral fijo de 3 (14/9) se reemplaza por dos
    // niveles según la calidad histórica real de cada combinación symbol+estrategia
    // (ver getCircuitBreakerThreshold()). Motivo confirmado con datos reales de
    // /api_state del 16/9: ese umbral fijo apagó a kill_zone_ny en XAUUSD (la mejor
    // estrategia del sistema, +4.47R históricos) con solo 3 pérdidas seguidas — el
    // mismo trato que a una estrategia sin ningún historial. Ahora una combinación con
    // historial real (>=qualifiedMinSample operaciones cerradas) y expectancy positiva
    // (avgR > 0) tolera qualifiedThreshold pérdidas seguidas antes de apagarse;
    // cualquier otra (nueva, sin validar, o con expectancy negativa) se apaga con
    // defaultThreshold. El breaker agregado (across símbolos) se deja con umbral fijo:
    // ya es una segunda capa de seguridad más amplia, pensada para rachas repartidas
    // entre los 4 activos, no para una sola combinación con historial propio.
    qualifiedMinSample: 15,
    qualifiedThreshold: 5,
    // v4.8.19 (11/10): defaultThreshold 2 -> 5. Con ~40% de aciertos y TP de 1.5R, 2 pérdidas seguidas
    // es lo NORMAL (probabilidad ~100% de que ocurra al menos una vez en 20 operaciones; 5 seguidas
    // solo ~48%). Con 2 el breaker apagaba estrategias sanas por varianza y, apagadas, no podían
    // juntar muestra para demostrar nada: el 11/10 había 3 combinaciones apagadas con racha 2.
    defaultThreshold: 5,
    consecutiveLossThresholdAggregate: 8
  },
  // NUEVO (27/9, plan de rentabilidad, punto 8 — reactivación inteligente): ver
  // changelog v4.8.9 en el header. Solo aplica a combinaciones que autoDisabledStrategies
  // registró (apagado AUTOMÁTICO del circuit breaker); una entrada puesta a mano por
  // Soy en DISABLED_STRATEGIES_BY_SYMBOL nunca pasa por acá.
  CIRCUIT_BREAKER_REACTIVATION: {
    enabled: false, // v4.8.28: sin breaker no hay nada que reactivar.
    cooldownMs: 7 * 24 * 60 * 60 * 1000, // 7 días
    testSampleSize: 5,
    testRiskMultiplier: 0.5
  },
  // FIX (auditoría 18/9 v2, bug confirmado con /api/state real): 'kill_zone_ny' es un
  // rename de 'ny_open_kill_zone' (30/8), pero el rename nunca migró
  // state.strategyStatsBySymbol/consecutiveLosses/autoDisabledStrategies de la key
  // vieja a la nueva. Resultado verificado en producción: el historial que justifica
  // qualifiedMinSample/STRATEGY_RISK_WEIGHT arriba ("+4.47R en XAUUSD", "+11.17R en
  // BTCUSD") vive TODO bajo 'ny_open_kill_zone' — la key nueva que realmente recibe
  // señales hoy tiene 0-3 operaciones por símbolo. getCircuitBreakerThreshold() nunca
  // puede calificar para qualifiedThreshold (necesita total>=15 bajo la key nueva), así
  // que la estrategia insignia del sistema opera hoy con el umbral más estricto
  // (defaultThreshold=2) pese a tener semanas de historial real bajo el nombre viejo.
  // migrateRenamedStrategyKeys() (ver más abajo) fusiona ambas keys al arrancar.
  // Formato: { keyNueva: keyVieja }. Agregar acá cualquier rename futuro de estrategia.
  RENAMED_STRATEGY_KEYS: {
    kill_zone_ny: 'ny_open_kill_zone'
  },
  // NUEVO (auditoría 18/9 v2, plan de rentabilidad — gestión de riesgo, nunca
  // implementada pese a estar especificada desde antes: "máx. 3 señales/sesión, pausa
  // tras 2 stops seguidos, corte tras 3 stops o -2%/día"). Se apoya en
  // closed_signals:YYYY-MM-DD (ya lo escribe appendClosedSignal en cada cierre real,
  // no hacía falta ningún storage nuevo). Dos capas:
  // - perSymbol: protege contra un solo activo/feed roto (ej. velas sintéticas de un
  //   proveedor de respaldo) sin frenar los otros 3 que van bien.
  // - global: protege contra una racha correlacionada entre los 4 activos a la vez
  //   (evento macro), que es exactamente el hueco que señalaba el circuit breaker
  //   agregado (ese mira rachas por ESTRATEGIA cruzando símbolos, no pérdida total del
  //   día cruzando TODO). Unidad: R (no equity), coherente con el resto del sistema.
  DAILY_RISK_GUARD: {
    enabled: true,
    maxSignalsPerSessionPerSymbol: 3,
    pauseAfterConsecutiveStopsPerSymbol: 0, // v4.8.28: 0 = sin pausa por stops seguidos (era 2)
    dailyLossCapRPerSymbol: -2,
    dailyLossCapRGlobal: -3
  },
  // NUEVO (auditoría 20/9 v2): compuerta de costo. Estaba documentada en
  // PulseTrade_PRO_Estrategias_y_Parametros.md como implementada desde el 20/9
  // ("se descarta la señal si el spread estimado supera el 25% del stop"), pero
  // nunca se escribió en el código — ni acá ni en custom-strategies.js (evaluateAll
  // no recibe spread como parámetro, así que tampoco pudo haberse hecho del lado de
  // las estrategias). Motivo real, documentado en el .md con datos de producción:
  // EURUSD con stops de 2-4 pips perdía -1.33R a -1.75R en vez de -1R por el costo
  // del spread relativo al stop. Un gate dinámico (spread/stop) en vez de un piso
  // fijo de pips por símbolo: con ESTIMATED_SPREAD_PIPS_BY_SYMBOL.EURUSD=1.5 y este
  // umbral de 0.25, ya exige de facto un stop >=6 pips en EURUSD — sin mantener un
  // segundo número (piso fijo) que pueda desincronizarse del real, y reacciona solo
  // si el spread se ensancha puntualmente (rollover, noticia, feed débil), que es
  // justo cuando más protege. Se evalúa en resolveCustomSignal() con quote.spread
  // (ya viene en pips, real o estimado según el proveedor) y slPips.
  QUALITY_GATES: {
    enabled: true,
    maxSpreadPctOfStop: 0.25
  },
  // NUEVO v4.8.21 (13/10): TOPE DE EXPOSICIÓN POR LADO DEL DÓLAR. Evidencia (12/10): 4 shorts
  // contra el dólar (kill_zone_ny y session_breakout_vwap en GBPUSD y EURUSD) abiertos casi a la
  // vez; los dos de kill_zone cerraron ganadores en la misma vela y los dos de breakout perdieron
  // con menos de una hora de diferencia = 4 señales que se comportaron como 2 apuestas. Además
  // GBPUSD salió dos veces en la misma vela y a la misma entrada (1,32243) por dos estrategias
  // distintas, porque el cooldown y activeCustomSignals se arman por símbolo+estrategia y nada
  // comparaba señales entre sí.
  //   maxPerSymbolSide: máx. señales abiertas en el mismo símbolo y la misma dirección (1 = una
  //     estrategia no puede duplicar la posición que ya abrió otra).
  //   maxPerUsdSide: máx. señales abiertas que apuestan al mismo lado del dólar entre TODOS los
  //     símbolos de usdLongWhenLong/usdShortWhenLong.
  //   maxAgeMs: una señal solo cuenta como exposición abierta mientras tenga menos de esta edad.
  //     Las estrategias son intradía (kill_zone vence a las 4 h); el vencimiento de 72 h del resto
  //     es una cola de medición, no una posición que se siga sosteniendo.
  // Lado del dólar: EURUSD y GBPUSD (long = corto en dólar), XAUUSD (el oro se mueve inverso al
  // dólar, mismo criterio). US500 queda afuera: no es una apuesta direccional sobre el dólar.
  // Las señales en modo sombra (tamaño 0) no cuentan ni se bloquean. Solo bloquea señales
  // NUEVAS: no cierra ni toca ninguna ya abierta, ni cambia SL/TP/parámetros de las estrategias.
  // NUEVO v4.8.22 (19/10): PRIORIDAD ENTRE SEÑALES DEL MISMO CICLO. Ver rankSignalsByEdge().
  SIGNAL_PRIORITY: { enabled: true, shrinkK: 10 },
  USD_EXPOSURE_CAP: {
    enabled: true,
    maxPerSymbolSide: 1,
    blockOpposite: true,   // v4.8.22: no abrir una señal contraria a una real ya abierta en el mismo símbolo
    trendGuard: true,      // v4.8.41: no vender (corto plazo) un activo donde el tablero de tendencia (solo compras) tiene posicion; y tope de riesgo abierto total
    trendGuardNewRiskWeight: 0.5, // v4.8.41: tamaño supuesto de la señal nueva para el tope de riesgo (las reales salen x0.25-x0.75)
    maxPerUsdSide: 2,
    maxAgeMs: 12 * 60 * 60 * 1000,
    usdShortWhenLong: ['EURUSD', 'GBPUSD', 'XAUUSD'],
    usdLongWhenLong: []
  },
  // NUEVO (15/9, auditoría — "diworsification"): con 7-10 estrategias corriendo con
  // peso parejo, la ganancia real de las 2-3 que sí tienen edge (sobre todo
  // ny_open_kill_zone) se diluye con el resto, que empata o resta. Esto NO cambia el
  // tamaño de posición solo — no hay money management automático en este motor, es
  // un multiplicador SUGERIDO que viaja con cada señal (frozen.riskWeight en
  // resolveCustomSignal) para que Soy decida el tamaño real al operar. 1 = tamaño
  // normal. Valores según edge observado en strategyStatsBySymbol al 15/9: subido en
  // lo que más aporta, bajado en lo que empata o resta. Estrategia sin entrada acá =
  // 1 por default.
  // FIX (16/9, hallazgo de auditoría): esta tabla tenía la key vieja 'ny_open_kill_zone'
  // (renombrada a 'kill_zone_ny' el 30/8, ver custom-strategies.js). Como
  // resolveCustomSignal() busca CONFIG.STRATEGY_RISK_WEIGHT[customSig.strategy] y
  // customSig.strategy siempre llega como 'kill_zone_ny', la key vieja nunca hizo
  // match — el multiplicador 1.5x para la mejor estrategia del sistema nunca se
  // aplicó en ningún push ni en frozen.riskWeight desde que se implementó (15/9).
  // Corregido acá. Se sacan además las entradas de las 3 estrategias eliminadas del
  // código el 16/9 (bollinger_squeeze, ema_cross_scalping, pivots_breakout_reversal).
  // v4.8.23 (21/10): kill_zone_ny pasa de 1.5 a 1 y session_breakout_vwap de 0.5 a 1. El 1.5x de
  // kill_zone_ny salía del +11.17R en BTCUSD (cripto, ya retirada el 19/9); con los 4 activos de hoy
  // (oro, euro, libra, S&P) kill_zone_ny está en ~0R (+1.2R en 46 ops) y session_breakout_vwap no es peor
  // (+3.4R en 23 ops del historial). Igualar evita cargar más riesgo en la estrategia que hoy no
  // muestra ventaja. Es solo el 'tamaño sugerido' (riskWeight): no cambia ninguna señal, SL/TP ni stat.
  STRATEGY_RISK_WEIGHT: {
    kill_zone_ny: 1,
    session_false_breakout: 1.3,
    session_breakout_vwap: 1,
    london_open_retest: 1
  },
  // v4.9 (sección 13, 27/8): piso mínimo de computeContextualScore() para que una señal
  // se muestre — decidido por el usuario en 55%, no propuesto por el motor. Antes el
  // score era puramente informativo (se mostraba pero no filtraba nada). Se pasa como
  // 7º parámetro a CustomStrategies.evaluateAll(); ese mismo valor se usa como default
  // interno si algún día se llama sin pasarlo.
  MIN_CONFIDENCE_SCORE: 55,
  // FIX (16/9, plan de rentabilidad): sacadas las entradas de ema_cross_scalping,
  // bollinger_squeeze y pivots_breakout_reversal — quedaron redundantes porque esas 3
  // ya no están en ENABLED_STRATEGIES ni existen como funciones en
  // custom-strategies.js (eliminadas del código, no solo desactivadas). 'smc' se deja
  // como estaba: ya era redundante desde que el motor SMC se sacó de engine.js en
  // agosto, no se tocó por no ser parte de esta sesión.
  DISABLED_STRATEGIES_BY_SYMBOL: {
    // v4.8.44b (4/12): TODA la intradia apagada en oro y US500. Evidencia: backtest de la app 261 operaciones, -0,07R por operacion (session_breakout_vwap -0,09R PF 0,83; kill_zone_ny -0,04R PF 0,94; london_open_retest -0,05R PF 0,91); real en vivo 87G/174P, -16,9R en 68 dias; kill_zone_ny de oro 4G/10P, -3,08R y 6 perdidas seguidas. Revertir: volver a ['smc', 'session_breakout_vwap'] (oro) y ['smc', 'kill_zone_ny'] (US500).
    // v4.8.44c (5/12): kill_zone_ny VUELVE en XAUUSD (unica intradia positiva del backtest, +0,29R en 12 operaciones; ver changelog 4.8.44c).
    XAUUSD: ['smc', 'session_breakout_vwap', 'london_open_retest', 'supply_demand'],
    EURUSD: ['smc'],
    US500: ['smc', 'kill_zone_ny', 'session_breakout_vwap', 'london_open_retest', 'supply_demand'],
    GBPUSD: ['smc']
  },
  // v4.8.40: combinaciones apagadas por DECISION que el backtest de la app sigue midiendo (no afecta a lo vivo).
  BACKTEST_MEASURE_DISABLED: {
    XAUUSD: ['session_breakout_vwap', 'london_open_retest', 'supply_demand'], // v4.8.44c: kill_zone_ny ya no esta apagada, se mide como cualquier estrategia viva
    US500: ['kill_zone_ny', 'session_breakout_vwap', 'london_open_retest', 'supply_demand']
  },
  // NUEVO (20/9): MODO SOMBRA para activos nuevos. Con el Motor de Rentabilidad V1, una
  // combinación símbolo+estrategia sin operaciones LIVE solo puede operar si su confianza
  // técnica es >=80% (probation) — casi nunca ocurre, y sin operaciones nunca junta la
  // muestra que la habilitaría (círculo cerrado). En modo sombra, mientras la combinación
  // tenga menos de PROFITABILITY_ENGINE_V1.minLiveSample operaciones LIVE, la señal se
  // registra y se trackea hasta SL/TP igual que una real (cuenta para stats LIVE, circuit
  // breaker de la combinación y auto-tune) pero SIN notificación push y con riskWeight 0 (= no operar con
  // dinero). No cuenta para el Daily Risk Guard ni para el circuit breaker AGREGADO (sí para el
  // de la propia combinación). Al llegar a minLiveSample, el Motor de
  // Rentabilidad decide con las reglas de siempre (expectancy > 0 => opera normal).
  // FIX (auditoría vía /api/state real, post-deploy 20/9): XAUUSD/EURUSD habían quedado
  // AFUERA de esta lista bajo la premisa de que ya tenían muestra LIVE "sembrada" desde
  // el historial real (XAUUSD kill_zone_ny 9G/11P +3.45R, ver .md). Esa siembra NUNCA se
  // implementó — state.liveStrategyStatsBySymbol arranca vacío por diseño (ver el
  // comentario en su inicialización más abajo: "no hay forma de reconstruir el historial
  // LIVE puro hacia atrás sin volver a mezclar seed y live") y /api/state en producción
  // lo confirma: {} para los 4 símbolos. Resultado real verificado: XAUUSD_kill_zone_ny
  // —la única estrategia con edge comprobado del sistema— estaba en el mismo círculo
  // cerrado que este modo sombra existe para romper, pero sin la válvula de escape que sí
  // tenían US500/GBPUSD. Se corrige agregando los 4 símbolos: sin esto no hay forma de que
  // ninguna combinación vuelva a operar con dinero real sin que una señal puntual toque
  // >=80% de confianza (kill_zone_ny ronda 55-70%, ver CONFIDENCE_THRESHOLD arriba).
  //
  // FIX v4.8.2 (21/9): la lista había quedado con los 4 activos. Efecto real: TODA señal de
  // XAUUSD/EURUSD (sin 12 operaciones LIVE por combinación) entraba en sombra => cero push a la
  // pantalla bloqueada, aunque la señal sí se veía dentro de la app (con el cartel 👻 SOMBRA).
  // La decisión del usuario (20/9) fue sombra SOLO para los activos nuevos: US500 y GBPUSD.
  // XAUUSD/EURUSD salen de sombra y el "círculo cerrado" se rompe de otra forma: siembra de su
  // historial real cerrado (ver PROFITABILITY_ENGINE_V1.seedFromClosedHistory y
  // seedLiveStatsFromClosedHistory()).
  // DECISIÓN (25/9): se saca a US500/GBPUSD del modo sombra. Motivo: con la app
  // hecha para mandar señales, tener 2 de 4 activos sin push ni riesgo real durante
  // semanas (mientras juntan las 12 operaciones de PROFITABILITY_ENGINE_V1.minLiveSample)
  // contradice el propósito de la app — no genera ganancia, solo evita una pérdida
  // hipotética, y ese costo de oportunidad ya no se justifica. Pasan a operar igual
  // que XAUUSD/EURUSD: señal real, push, riskWeight normal, desde ya.
  SHADOW_MODE: {
    enabled: true,
    symbols: [],
    // NUEVO v4.8.30 (5/11): estrategias que corren SIEMPRE en sombra (sin push, tamano 0, fuera de
    // los topes de riesgo diario y de exposicion), en los 4 activos y sin importar la muestra LIVE.
    // Se registran y trackean hasta SL/TP igual que una real. [] = ninguna.
    strategies: []   // v4.8.31: vacia (kill_zone_ny vuelve a operar). Ej.: ['kill_zone_ny'] = sombra
  },
  // NUEVO (16/9, plan de rentabilidad, punto 5): modo probation/sombra para
  // estrategias nuevas — corren y guardan historial normalmente, pero sin
  // notificación push (ver resolveCustomSignal) hasta acumular minSampleToGraduate
  // señales resueltas (sumadas entre los 4 símbolos) con expectancy neta positiva
  // (ver checkProbationGraduation). Al graduarse, se avisa por push una sola vez y
  // de ahí en más notifica como cualquier otra estrategia. Para poner una estrategia
  // nueva en probation, agregar su key acá — no hay nada en probation hoy porque las
  // 5 activas ya tienen historial validado.
  PROBATION: {
    minSampleToGraduate: 20
  },
  PROBATION_STRATEGIES: [],
  // NUEVO (18/9, Motor de Rentabilidad V1 — pedido explícito de Soy): capa de decisión
  // adicional delante de la creación de señales, distinta de CIRCUIT_BREAKER (que corta
  // por RACHA de pérdidas consecutivas, sin mirar expectancy) y de DAILY_RISK_GUARD (que
  // corta por tope de R DIARIO, no por historial de la combinación). Esta capa exige
  // evidencia estadística LIVE (nunca datos importados del backtest, ver
  // updateLiveProfitabilityStats/state.liveStrategyStatsBySymbol) antes de dejar operar
  // una combinación símbolo+estrategia. useSeededForBlock y excludeExpired del prompt
  // original NO se copiaron como config: la fuente de datos (liveStrategyStatsBySymbol)
  // ya excluye seeded por construcción (nunca lo alimenta el backtest, solo
  // checkHistoryOutcomes) y ya excluye expired por construcción (solo cuenta
  // result 'win'/'loss', igual que updateStrategyStatsBySymbol) — dejar esos dos
  // parámetros hubiera sido configuración decorativa que nunca se lee.
  PROFITABILITY_ENGINE_V1: {
    enabled: true,
    minLiveSample: 12,
    robustLiveSample: 20,
    minExpectancyR: 0.00,
    robustMinExpectancyR: 0.10,
    recentWindow: 8,
    maxRecentLosses: 5,
    // v4.8.27 (28/10): regla D apagada (ver changelog). true = vuelve el comportamiento anterior.
    recentDeteriorationEnabled: false,
    // v4.8.27 (28/10): muestra LIVE minima para que las reglas B y C (expectancy) puedan bloquear. Entre
    // minLiveSample y este valor la combinacion opera en PROBATION (riesgo reducido).
    expectancyGateMinSample: 100,
    // FIX (28/9, decisión de Soy): 80% de confianza técnica era casi inalcanzable —
    // kill_zone_ny/session_breakout_vwap operan típicamente en el rango 55-75%. Con
    // ese piso, una combinación sin muestra LIVE (GBPUSD, EURUSD_session_breakout_vwap)
    // quedaba bloqueada para siempre: sin señales no junta muestra, sin muestra sigue
    // exigiendo 80%. Bajado a 65% (por encima del piso base de 55% pero alcanzable) —
    // sigue operando con la mitad del riesgo (probationRiskMultiplier) y la regla D
    // (deterioro reciente) sigue cortando igual si viene mal.
    probationMinConfidence: 65,
    probationRiskMultiplier: 0.50,
    // NUEVO v4.8.2 (21/9): una sola vez, reconstruye las stats LIVE de estos símbolos a partir de
    // sus operaciones REALES ya cerradas (closed_signals:YYYY-MM-DD en Supabase — nunca del
    // backtest). Sin esto XAUUSD/EURUSD arrancan con 0 operaciones LIVE y el Motor de
    // Rentabilidad les exige >=80% de confianza (casi nunca) => quedan mudos. Para apagarlo:
    // enabled:false (y borrar la key 'pt_live_stats_seed_v1' si se quiere volver a sembrar).
    seedFromClosedHistory: {
      enabled: true,
      symbols: ['XAUUSD', 'EURUSD']
    }
  }
};
class MarketData {
  constructor({ bid, ask, last, open, high, low, close, volume, timestamp, timeframe, marketStatus, spread, source, symbol, estimatedSpread = false }) {
    this.bid = bid; this.ask = ask; this.last = last; this.open = open; this.high = high;
    this.low = low; this.close = close; this.volume = volume; this.timestamp = timestamp;
    this.timeframe = timeframe || '1d'; this.marketStatus = marketStatus || 'unknown';
    this.spread = spread; this.source = source; this.symbol = symbol;
    this.estimatedSpread = estimatedSpread; this.isValid = this.validate();
  }
  validate() {
    if (this.last === null || this.last === undefined || isNaN(this.last)) return false;
    if (this.timestamp === null || Date.now() - this.timestamp > 300000) return false;
    if (this.spread !== null && this.spread > 500) return false;
    return true;
  }
}
class OHLCVData {
  constructor(candles) { this.candles = candles || []; this.isValid = candles && candles.length >= 30; }
}
const ASSETS = {
  // (20/9) Activos de la app: XAUUSD, EURUSD, US500, GBPUSD. BTCUSD/ETHUSD salieron.
  // scheduleProfile enlaza con SCHEDULE_PROFILES (horarios Exness por instrumento, más abajo).
  XAUUSD: {
    name: 'XAU/USD (Oro)', market: 'forex', type: 'commodity',
    symbols: { twelveData: 'XAU/USD', finnhub: 'OANDA:XAU_USD', alphaVantage: 'XAU', fmp: 'GCUSD' },
    decimals: 2, pipSize: 0.1, is24h: false, timezone: 'UTC', scheduleProfile: 'gold',
    providerPriority: ['twelveData', 'fmp', 'alphaVantage']
  },
  EURUSD: {
    name: 'EUR/USD', market: 'forex', type: 'forex',
    symbols: { twelveData: 'EUR/USD', finnhub: 'OANDA:EUR_USD', alphaVantage: 'EURUSD', fmp: 'EURUSD', exchangerate: 'EUR' },
    decimals: 5, pipSize: 0.0001, is24h: false, timezone: 'UTC', scheduleProfile: 'forex',
    // v4.6.3: exchangerate (open.er-api.com) pasado a último recurso — su tasa se
    // actualiza 1x/día, no sirve como fuente primaria para seguimiento de SL/TP en vivo.
    // Ver detección de congelamiento en ProviderAdapters.exchangerate.fetchQuote.
    // FIX (23/9): agregado fmp antes de alphaVantage. Causa raíz confirmada en logs de
    // Render (23/9): alphaVantage tiene solo 25 pedidos/día compartidos entre XAUUSD,
    // EURUSD y GBPUSD — se agota temprano y queda excluido casi todo el día, dejando a
    // EURUSD solo con twelveData (también con cupo limitado) y exchangerate (se congela
    // tras 15min por ser una tasa que open.er-api actualiza 1x/día). fmp tiene 250
    // pedidos/día (ya usado por XAUUSD) y da un respaldo real de precio en vivo antes de
    // caer a la tasa congelada.
    providerPriority: ['twelveData', 'fmp', 'alphaVantage', 'exchangerate']
  },
  US500: {
    // (20/9) Índice S&P 500. Twelve Data lo publica como 'SPX' y en el plan gratis NO está
    // incluido (los índices arrancan en el plan Grow, $29/mo) — confirmado en la propia tabla
    // de precios de Twelve Data. Se investigaron alternativas gratis reales para el índice o
    // el futuro ES (E-mini): no existe ninguna con datos en vivo sin pago (Databento, Massive,
    // iTick, Portara son todas de pago desde el primer request).
    //
    // FIX (20/9): se probó primero Finnhub como proxy vía SPY. Funciona para /quote (gratis),
    // pero /stock/candle (velas) quedó premium-only en el plan free de Finnhub (confirmado con
    // key real: quote da precio correcto, candle devuelve "You don't have access to this
    // resource." — por eso htfDiagnostics.US500 quedaba en count:0 y el feed se marcaba stale).
    //
    // FIX (21/9): se corrigió pasando SPY a Twelve Data en vez de Finnhub — Twelve Data SÍ
    // incluye "real-time US equities" completo (quote + time_series) en su plan Basic/free,
    // a diferencia de los índices. Mismo mecanismo de esta app, misma key que ya tenías
    // configurada, sin necesidad de Finnhub para esto. `priceMultiplier` convierte el precio
    // de SPY a nivel de índice (SPY ≈ 1/10 del S&P 500 por diseño del fondo desde 1993).
    // CORREGIDO 28/11: x10.0 (SPX record 7818.93 el 6/10/2026 vs SPY máximo anual ~779-782 => razón ~10.0). El x9.76 del 21/9 subestimaba el índice ~2.4%.
    // No es exacto ni fijo: se corre con el tiempo por el expense ratio del fondo (0.09%/año)
    // y tracking error — recalibrar periódicamente contra el valor real del índice. Finnhub
    // queda de respaldo secundario SOLO para quote (su /stock/candle sigue premium-only, así
    // que si Twelve Data cae, el precio en vivo sigue pero las velas para las estrategias no).
    name: 'US500 (S&P 500)', market: 'index', type: 'index',
    symbols: { twelveData: 'SPY', finnhub: 'SPY' },
    decimals: 2, pipSize: 0.1, is24h: false, timezone: 'UTC',
    priceMultiplier: 10.0,
    providerPriority: ['twelveData', 'finnhub'],
    scheduleProfile: 'us500_cash'
  },
  GBPUSD: {
    // NUEVO (20/9).
    name: 'GBP/USD', market: 'forex', type: 'forex',
    symbols: { twelveData: 'GBP/USD', finnhub: 'OANDA:GBP_USD', alphaVantage: 'GBPUSD', fmp: 'GBPUSD', exchangerate: 'GBP' },
    decimals: 5, pipSize: 0.0001, is24h: false, timezone: 'UTC', scheduleProfile: 'forex',
    // FIX (23/9): mismo problema y mismo arreglo que EURUSD (ver nota completa ahí) —
    // alphaVantage se agota temprano por el cupo de 25/día compartido entre 3 símbolos;
    // fmp (250/día) agregado como respaldo real antes de caer a exchangerate congelada.
    // Root cause confirmado en logs de Render del 23/9: GBPUSD llegó a quedar 125min
    // seguidos con "todos los proveedores fallaron".
    providerPriority: ['twelveData', 'fmp', 'alphaVantage', 'exchangerate']
  }
};
let state = {
  currentTF: '15m',
  lastPrice: null, prevPrice: null, klineHistory: {},
  signalHistory: (() => { try { return JSON.parse(localStorage.getItem('pt_v4_signals') || '[]'); } catch (e) { return []; } })(),
  providers: {}, providerStats: {}, currentProvider: null, autoRefresh: null,
  lastFetchTime: null, currentData: null, logs: [],
  activeCustomSignals: (() => { try { return JSON.parse(localStorage.getItem('pt_active_custom_signals') || '{}'); } catch (e) { return {}; } })(),
  lastCustomSignalAt: (() => { try { return JSON.parse(localStorage.getItem('pt_last_custom_signal_at') || '{}'); } catch (e) { return {}; } })(),
  autoConfidenceThreshold: (() => {
    try { const v2 = JSON.parse(localStorage.getItem('pt_auto_threshold_v2') || 'null'); if (v2 && typeof v2 === 'object') return v2; } catch (e) {}
    const legacy = parseFloat(localStorage.getItem('pt_auto_threshold'));
    const seed = !isNaN(legacy) ? legacy : CONFIG.CONFIDENCE_THRESHOLD;
    const obj = {}; Object.keys(ASSETS).forEach(sym => { obj[sym] = seed; }); return obj;
  })(),
  autoTuneStats: (() => { try { return JSON.parse(localStorage.getItem('pt_auto_stats_v2') || '{}'); } catch (e) { return {}; } })(),
  patternStats: (() => { try { return JSON.parse(localStorage.getItem('pt_pattern_stats') || '{}'); } catch (e) { return {}; } })(),
  strategyStatsBySymbol: (() => { try { return JSON.parse(localStorage.getItem('pt_strategy_stats_by_symbol') || '{}'); } catch (e) { return {}; } })(),
  // NUEVO (18/9, Motor de Rentabilidad V1): a propósito SEPARADO de strategyStatsBySymbol.
  // strategyStatsBySymbol mezcla para siempre datos seed (backtest) con datos live en el
  // mismo wins/losses/totalR — una vez mezclados no se pueden separar (ver
  // seedStrategyStatsFromBacktest). Este objeto nuevo solo lo alimenta
  // updateLiveProfitabilityStats(), llamada únicamente desde checkHistoryOutcomes sobre
  // cierres reales — nunca desde el backtest — así que es 100% LIVE por construcción,
  // sin necesitar ningún flag "seeded" para filtrar. También guarda recentResults (últimas
  // operaciones, ver PROFITABILITY_ENGINE_V1.recentWindow) porque signalHistory está
  // limitado a HISTORY_LIMIT=50 GLOBAL (compartido entre 4 símbolos x ~5-8 estrategias) y
  // no alcanza para sostener una ventana propia por combinación. Arranca vacío en este
  // deploy — no hay forma de reconstruir el historial LIVE puro hacia atrás sin volver a
  // mezclar seed y live.
  liveStrategyStatsBySymbol: (() => { try { return JSON.parse(localStorage.getItem('pt_live_strategy_stats_by_symbol') || '{}'); } catch (e) { return {}; } })(),
  // v4.7: contador de pérdidas consecutivas por "SYMBOL_strategyKey" (se resetea a 0 en cada
  // ganada) y lista de combinaciones que el circuit breaker apagó solo. Separado a propósito
  // de DISABLED_STRATEGIES_BY_SYMBOL (que es la lista manual fija en CONFIG) para no pisar
  // decisiones tomadas a mano por Soy ni perder el motivo de cada apagado automático.
  consecutiveLosses: (() => { try { return JSON.parse(localStorage.getItem('pt_consecutive_losses') || '{}'); } catch (e) { return {}; } })(),
  autoDisabledStrategies: (() => { try { return JSON.parse(localStorage.getItem('pt_auto_disabled_strategies') || '{}'); } catch (e) { return {}; } })(),
  // NUEVO (27/9, reactivación inteligente): combinaciones actualmente en fase de
  // prueba tras cumplir el cooldown — ver CONFIG.CIRCUIT_BREAKER_REACTIVATION,
  // checkReactivationEligibility() y checkReactivationOutcome(). Su propio contador
  // (wins/losses/totalR), separado del historial que las apagó.
  reactivationTesting: (() => { try { return JSON.parse(localStorage.getItem('pt_reactivation_testing') || '{}'); } catch (e) { return {}; } })(),
  // v4.9 (sección 14, 27/8): circuit breaker agregado por estrategia sola (suma los 4
  // símbolos). El breaker original (arriba) es por combinación símbolo+estrategia — una
  // racha mala repartida entre BTC/ETH/EUR/XAU nunca concentra 5 seguidas en ninguna
  // combinación individual y por eso nunca se disparó en la racha del 24-26/8 (confirmado
  // con datos reales de /api/state: máximo visto fue 4, ninguna combinación llegó a 5,
  // pese a que ny_open_kill_zone sumaba 7 pérdidas repartidas entre los 4 activos). Esta
  // capa cubre ese caso: cuenta pérdidas seguidas de una estrategia sin importar el
  // símbolo, resetea con cualquier ganada de esa estrategia en cualquier símbolo.
  consecutiveLossesAggregate: (() => { try { return JSON.parse(localStorage.getItem('pt_consecutive_losses_aggregate') || '{}'); } catch (e) { return {}; } })(),
  autoDisabledStrategiesAggregate: (() => { try { return JSON.parse(localStorage.getItem('pt_auto_disabled_strategies_aggregate') || '{}'); } catch (e) { return {}; } })(),
  // NUEVO (16/9): estrategias que ya salieron de modo probation (ver
  // CONFIG.PROBATION_STRATEGIES) y volvieron a notificar por push normalmente.
  probationGraduated: (() => { try { return JSON.parse(localStorage.getItem('pt_probation_graduated') || '{}'); } catch (e) { return {}; } })(),
  backtestCustomStats: (() => { try { return JSON.parse(localStorage.getItem('pt_backtest_custom_stats') || '{}'); } catch (e) { return {}; } })(),
  backtestRunning: false,
  // v4.8.33: reporte de backtest en R (ver runBacktestReport). Se conserva entre reinicios si hay localStorage persistente.
  backtestReport: (() => { try { return JSON.parse(localStorage.getItem('pt_backtest_report_v1') || 'null'); } catch (e) { return null; } })(),
  backtestReportStatus: 'pendiente',
  backtestReportRunning: false,
  // v4.8.36: backtest de tendencia en velas diarias (ver runTrendBacktest). Se conserva entre reinicios.
  trendBacktest: (() => { try { return JSON.parse(localStorage.getItem('pt_trend_backtest_v1') || 'null'); } catch (e) { return null; } })(),
  trendBacktestStatus: 'pendiente',
  trendBacktestRunning: false,
  // v4.8.37: tablero diario de tendencia y memoria de avisos ya enviados.
  trendBoard: (() => { try { return JSON.parse(localStorage.getItem('pt_trend_board_v1') || 'null'); } catch (e) { return null; } })(),
  trendBoardStatus: 'pendiente',
  trendBoardRunning: false,
  trendAlertsSent: (() => { try { return JSON.parse(localStorage.getItem('pt_trend_alerts_v1') || '{}') || {}; } catch (e) { return {}; } })(),
  // v4.8.43: canales de ruptura BTCUSD/ETHUSD. symbols[sym] = estado del sistema (posicion abierta, niveles, ultima vela procesada); closed = operaciones cerradas; alertsSent = avisos ya enviados.
  cryptoChannels: (() => { try { const v = JSON.parse(localStorage.getItem('pt_crypto_channels_v1') || 'null'); if (v && typeof v === 'object') return { version: 1, symbols: v.symbols || {}, closed: v.closed || [], alertsSent: v.alertsSent || {} }; } catch (e) {} return { version: 1, symbols: {}, closed: [], alertsSent: {} }; })(),
  pullbackDaily: (() => { try { const v = JSON.parse(localStorage.getItem('pt_pullback_daily_v1') || 'null'); if (v && typeof v === 'object') return { version: 1, symbols: v.symbols || {}, closed: v.closed || [], alertsSent: v.alertsSent || {} }; } catch (e) {} return { version: 1, symbols: {}, closed: [], alertsSent: {} }; })(), // v4.8.44
  soundEnabled: localStorage.getItem('pt_sound_enabled') !== 'false',
  persistKeys: localStorage.getItem('pt_persist_keys') === 'true',
  strictMode: localStorage.getItem('pt_strict_mode') === 'true',
  apiKeys: {
    twelveData: localStorage.getItem('pt_api_twelve') || null,
    finnhub: localStorage.getItem('pt_api_finnhub') || null,
    alphaVantage: localStorage.getItem('pt_api_alpha') || null,
    fmp: localStorage.getItem('pt_api_fmp') || null
  },
  refreshPaused: false, wakeLock: null
};

// FIX (Etapa 3, sesión 25/8): antes, cuando el Circuit Breaker apagaba una combinación
// symbol+strategy por pérdidas consecutivas, la agregaba solo en memoria a
// CONFIG.DISABLED_STRATEGIES_BY_SYMBOL (que es lo que realmente filtra qué señales se
// generan en refreshAsset) y guardaba el registro en state.autoDisabledStrategies (esto
// sí persistido en Supabase, a propósito, para no mezclarlo con las desactivaciones
// manuales). El problema: CONFIG es un objeto en memoria que se resetea a sus valores
// fijos en cada arranque del proceso, así que en cada redeploy (Render manda SIGTERM y
// levanta un proceso nuevo) la desactivación automática se "olvidaba" y la estrategia
// volvía a generar señales en ese activo, aunque state.autoDisabledStrategies siguiera
// recordando (y el panel siguiera mostrando) que había sido auto-apagada. Ahora, apenas
// arranca el proceso, se vuelve a aplicar sobre CONFIG.DISABLED_STRATEGIES_BY_SYMBOL
// cada combinación que sigue registrada en autoDisabledStrategies, sin tocar ni duplicar
// las entradas manuales que ya estuvieran ahí.
(() => {
  // v4.8.28: con el circuit breaker apagado se levantan las desactivaciones automaticas que ya estaban
  // guardadas (individuales, agregada y fases de prueba) para que esas combinaciones vuelvan a operar.
  // No toca CONFIG.DISABLED_STRATEGIES_BY_SYMBOL (lista manual fija).
  if (CONFIG.CIRCUIT_BREAKER && CONFIG.CIRCUIT_BREAKER.enabled === false) {
    state.autoDisabledStrategies = {};
    state.autoDisabledStrategiesAggregate = {};
    state.reactivationTesting = {};
    try {
      localStorage.setItem('pt_auto_disabled_strategies', '{}');
      localStorage.setItem('pt_auto_disabled_strategies_aggregate', '{}');
      localStorage.setItem('pt_reactivation_testing', '{}');
    } catch (e) {}
    return;
  }
  // FIX (30/9): las combinaciones en fase de prueba de reactivación NO se re-apagan acá
  // (antes sí, y la prueba quedaba trabada en 0 operaciones tras cada redeploy). Las
  // entradas de prueba muertas (símbolo retirado / estrategia fuera de ENABLED) se limpian.
  const _testing = state.reactivationTesting || {};
  Object.keys(_testing).forEach(ck => {
    const t = _testing[ck];
    if (!t || !ASSETS[t.symbol] || !CONFIG.ENABLED_STRATEGIES.includes(t.key)) delete _testing[ck];
  });
  try { localStorage.setItem('pt_reactivation_testing', JSON.stringify(_testing)); } catch (e) {}
  Object.values(state.autoDisabledStrategies || {}).forEach(({ symbol, key }) => {
    if (!symbol || !key) return;
    if (_testing[`${symbol}_${key}`]) return;
    if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol]) CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol] = [];
    if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].includes(key)) {
      CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].push(key);
    }
  });
  // FIX (18/9, auditoría completa — bug confirmado, el mismo anotado el 28/8 y todavía
  // sin corregir): este bloque reaplicaba las desactivaciones automáticas INDIVIDUALES
  // (state.autoDisabledStrategies) sobre CONFIG.DISABLED_STRATEGIES_BY_SYMBOL al
  // arrancar, pero no existía el equivalente para las AGREGADAS
  // (state.autoDisabledStrategiesAggregate) — la misma razón de ser (CONFIG vive en
  // memoria y se resetea en cada redeploy de Render). Si el circuit breaker agregado
  // se disparaba y después había un redeploy, la estrategia volvía a operar en los 4
  // símbolos sin aviso, mientras /api/state seguía mostrando la desactivación agregada
  // como vigente — falsa sensación de seguridad. Corregido acá con el mismo patrón.
  Object.values(state.autoDisabledStrategiesAggregate || {}).forEach(({ key }) => {
    if (!key) return;
    Object.keys(ASSETS || {}).forEach(symbol => {
      if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol]) CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol] = [];
      if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].includes(key)) {
        CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].push(key);
      }
    });
  });
})();

// FIX (1/9): state.autoConfidenceThreshold se calculaba en runAutoTune() desde hace
// tiempo pero nunca se leía en ningún lado (ver FIX 31/8 en resolveCustomSignal, que
// recién lo conectó). Mientras estuvo desconectado, escaló sin ningún control hasta
// CONFIG.AUTO_TUNE.maxThreshold (90) en los 4 símbolos a la vez — un valor que nunca
// fue validado contra operaciones reales, se acumuló en el vacío. No representa una
// decisión informada del sistema operando: es ruido de un gate que corrió ciego.
// Reset único a CONFIG.CONFIDENCE_THRESHOLD (70) la primera vez que corre este código
// tras el deploy — no toca autoTuneStats (winRate/expectancy siguen siendo datos
// válidos, no se pierden), solo el umbral. Se marca con una key de una sola vez para
// no resetear en cada redeploy futuro y dejar que vuelva a evolucionar desde acá con
// el gate ya realmente conectado.
// FIX (09/9): segundo reset manual. Tras el fix de rawExpectancy en runAutoTuneForKey,
// los umbrales (76/70/74/76) quedaron sin cambios durante ~19h porque ninguna señal
// cruzaba el umbral para convertirse en trade real -> cero cierres nuevos -> el
// auto-tune no tenía datos frescos para bajarlos (loop cerrado: umbral alto bloquea
// las señales que generarían la evidencia para bajar el umbral). Se fuerza el reset
// a CONFIG.CONFIDENCE_THRESHOLD (70) una vez más para romper el estancamiento; no
// toca autoTuneStats (winRate/expectancy previos se conan), solo el umbral.
// Nueva key de guardia (v2) para que corra una sola vez más sin repetirse en
// redeploys futuros.
if (!localStorage.getItem('pt_threshold_reset_v2')) {
  const resetThreshold = {};
  Object.keys(ASSETS).forEach(sym => { resetThreshold[sym] = CONFIG.CONFIDENCE_THRESHOLD; });
  state.autoConfidenceThreshold = resetThreshold;
  localStorage.setItem('pt_auto_threshold_v2', JSON.stringify(resetThreshold));
  localStorage.setItem('pt_threshold_reset_v2', 'true');
} else if (!localStorage.getItem('pt_threshold_reset_v1')) {
  const resetThreshold = {};
  Object.keys(ASSETS).forEach(sym => { resetThreshold[sym] = CONFIG.CONFIDENCE_THRESHOLD; });
  state.autoConfidenceThreshold = resetThreshold;
  localStorage.setItem('pt_auto_threshold_v2', JSON.stringify(resetThreshold));
  localStorage.setItem('pt_threshold_reset_v1', 'true');
}
function getNow() { return new Date(); }
// FIX (30/8): antes esta función calculaba la ventana en hora Argentina fija
// (10:30-13:30 ARG), asumiendo un offset ARG=NY+1h que solo es correcto
// mientras rige EDT (horario de verano de EE.UU., marzo-noviembre). Argentina
// no tiene horario de verano, así que en temporada EST (noviembre-marzo) el
// offset real pasa a ser 2h y la ventana se corría una hora, dejando de cubrir
// bien 9:30-12:30 NY justo en esos meses. Mismo bug que ya se había corregido
// en custom-strategies.js (ver getNYTimeParts) — acá se aplica el mismo
// criterio: calcular directamente en America/New_York en vez de un offset fijo.
// Renombrada de isArgKillZoneWindow a isKillZoneWindow porque ya no depende
// de hora Argentina.
function isKillZoneWindow(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false
  }).formatToParts(new Date(nowMs));
  const weekday = parts.find(p => p.type === 'weekday').value;
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  const hour = parseInt(parts.find(p => p.type === 'hour').value, 10) % 24;
  const minute = parseInt(parts.find(p => p.type === 'minute').value, 10);
  const minutesNow = hour * 60 + minute;
  return minutesNow >= (9 * 60 + 30) && minutesNow < (12 * 60 + 30);
}
// NUEVO v4.8.3 (22/9, ahorro de cupo Twelve Data — decisión del usuario: operar solo
// Londres+NY en vez de casi 24hs). Mismo patrón que isKillZoneWindow: calculado en hora
// NY directamente, sin offsets fijos. Ventana 3:00-17:00 NY cubre Londres (abre ~3am NY)
// + Nueva York (cierra ~5pm NY) combinadas. Lunes a viernes. No toca ninguna estrategia
// ni parámetro de entrada/SL/TP — solo decide si vale la pena pedirle datos al proveedor.
// US500 no se restringe acá porque su propio horario NYSE (ver perfil us500_cash) ya es
// más angosto que esta ventana.
function isLondonNYSession(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false
  }).formatToParts(new Date(nowMs));
  const weekday = parts.find(p => p.type === 'weekday').value;
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  const hour = parseInt(parts.find(p => p.type === 'hour').value, 10) % 24;
  const minute = parseInt(parts.find(p => p.type === 'minute').value, 10);
  const minutesNow = hour * 60 + minute;
  return minutesNow >= (3 * 60) && minutesNow < (17 * 60);
}
const ACTIVE_SESSION_PROFILES = ['forex', 'gold']; // US500 ya restringido por su propio horario NYSE
function getDynamicRefreshIntervalMs() {
  return isKillZoneWindow() ? CONFIG.DYNAMIC_REFRESH.killZoneIntervalMs : CONFIG.DYNAMIC_REFRESH.normalIntervalMs;
}
// NUEVO v4.8.7 (T1): duración de cada timeframe y helpers para evaluar solo velas cerradas.
const TF_MS = { '5m': 5 * 60 * 1000, '15m': 15 * 60 * 1000, '1h': 60 * 60 * 1000 };
// Devuelve las velas sin la última si esa todavía está abierta (apertura + timeframe > ahora).
// Supone candle.time = hora de APERTURA en ms UTC (misma suposición que recordCandleAgeDiagnostic).
// Solo la última vela puede estar abierta. No muta el array original.
function getClosedCandles(candles, tf, nowMs = Date.now()) {
  if (!candles || candles.length === 0) return candles || [];
  const tfMs = TF_MS[tf] || TF_MS['15m'];
  const last = candles[candles.length - 1];
  return (last.time + tfMs > nowMs) ? candles.slice(0, -1) : candles;
}
// Próximo ciclo: el intervalo dinámico de siempre, pero nunca pasando del próximo cierre de
// vela + CANDLE_ALIGN_OFFSET_MS. Así siempre hay un ciclo justo después de cada cierre.
// Si el ciclo que acaba de terminar EMPEZÓ antes del punto alineado del último cierre (típico:
// arrancó unos segundos antes del cierre y el ciclo de 4 activos duró ~45 s), los primeros
// activos se evaluaron sobre la vela anterior: se repite enseguida en vez de esperar al próximo
// sondeo (que en Kill Zone son 4 min). El ciclo repetido ya arranca después del punto alineado,
// así que no se encadena.
function getAlignedRefreshDelayMs(nowMs = Date.now(), cycleStartMs = null) {
  const base = getDynamicRefreshIntervalMs();
  const tfMs = TF_MS[state.currentTF] || TF_MS['15m'];
  const lastClose = Math.floor(nowMs / tfMs) * tfMs;
  if (cycleStartMs != null && cycleStartMs < lastClose + CONFIG.CANDLE_ALIGN_OFFSET_MS - 1000) return 5000;
  const nextClose = (Math.floor(nowMs / tfMs) + 1) * tfMs;
  const untilAligned = nextClose + CONFIG.CANDLE_ALIGN_OFFSET_MS - nowMs;
  return Math.max(5000, Math.min(base, untilAligned));
}

function saveAutoTuneState() {
  localStorage.setItem('pt_auto_threshold_v2', JSON.stringify(state.autoConfidenceThreshold));
  localStorage.setItem('pt_auto_stats_v2', JSON.stringify(state.autoTuneStats));
}

function resetAutoTune() {
  // FIX (11/9): las keys de autoConfidenceThreshold pasaron de ser por symbol
  // a ser por symbol+estrategia (ver runAutoTune/resolveCustomSignal). Repoblar
  // solo por symbol acá dejaba huérfanas las keys symbol_estrategia viejas con
  // su valor anterior, sin resetear. Ahora se vacía todo el objeto: cualquier
  // lookup que no encuentre su key cae a CONFIG.CONFIDENCE_THRESHOLD por el
  // fallback ya existente en resolveCustomSignal/runAutoTuneForKey.
  const obj = {};
  state.autoConfidenceThreshold = obj; state.autoTuneStats = {}; state.patternStats = {};
  localStorage.setItem('pt_auto_threshold_v2', JSON.stringify(obj));
  localStorage.setItem('pt_auto_stats_v2', JSON.stringify({}));
  localStorage.setItem('pt_pattern_stats', JSON.stringify({}));
  renderAutoTuneStatus();
  Object.keys(ASSETS).forEach(sym => renderAutoTuneStatus(sym));
  refreshAllData(true);
  BacktestEngine.runAll(true);
}

// (20/9) Twelve Data: el plan gratis tiene 800 créditos/día; el plan Grow no tiene tope diario
// (sí 55 llamadas/min). Tras pasar a Grow, definir en Render la variable de entorno
// TWELVEDATA_DAILY_LIMIT=none para sacar el freno interno. Sin variable = 800 (como antes).
const TD_LIMIT_ENV = process.env.TWELVEDATA_DAILY_LIMIT;
const TWELVEDATA_DAILY_LIMIT = (TD_LIMIT_ENV === undefined || TD_LIMIT_ENV === '') ? 800
  : (String(TD_LIMIT_ENV).toLowerCase() === 'none' ? null : (parseInt(TD_LIMIT_ENV, 10) || 800));
const PROVIDER_DAILY_LIMITS = { twelveData: TWELVEDATA_DAILY_LIMIT, finnhub: null, alphaVantage: 25, fmp: 250 };
// v4.8.44d: referencia de cupo para los trabajos de fondo (backtests, tablero) cuando TWELVEDATA_DAILY_LIMIT=none: el plan gratis da 800 por dia.
const TD_REFERENCE_DAILY_CREDITS = 800;

const htfFetchedAt = {}; // v4.8.7: última vez que se pidió cada symbol_tf al proveedor (cache HTF)

const RequestTracker = {
  todayKey() { return 'pt_req_count_' + new Date().toISOString().slice(0, 10); },
  load() { try { return JSON.parse(localStorage.getItem(this.todayKey()) || '{}'); } catch (e) { return {}; } },
  record(providerName) {
    if (!providerName || !(providerName in PROVIDER_DAILY_LIMITS)) return;
    const counts = this.load(); counts[providerName] = (counts[providerName] || 0) + 1;
    try { localStorage.setItem(this.todayKey(), JSON.stringify(counts)); } catch (e) {}
  },
  getUsage(providerName) { const counts = this.load(); const used = counts[providerName] || 0; const limit = PROVIDER_DAILY_LIMITS[providerName]; return { used, limit, pct: limit ? used / limit : 0 }; },
  // v4.8.44d: desglose en memoria de los pedidos a Twelve Data del dia UTC (desde el ultimo arranque), por simbolo, intervalo y tamano.
  detail: { day: null, since: null, total: 0, counts: {} },
  recordDetail(url) {
    try {
      const m = /\/(quote|time_series)\?symbol=([^&]+)(?:&interval=([^&]+))?(?:&outputsize=(\d+))?/.exec(String(url));
      if (!m) return;
      const tag = m[1] === 'quote' ? 'quote ' + decodeURIComponent(m[2]) : decodeURIComponent(m[2]) + ' ' + (m[3] || '?') + ' x' + (m[4] || '?');
      const day = new Date().toISOString().slice(0, 10);
      if (this.detail.day !== day) this.detail = { day, since: new Date().toISOString(), total: 0, counts: {} };
      this.detail.counts[tag] = (this.detail.counts[tag] || 0) + 1;
      this.detail.total++;
    } catch (e) {}
  },
  getDetail() { return this.detail; }
};

// FIX (24/9): antes del 429 de GBPUSD confirmado en logs de Render, el único control de
// cupo por minuto era REACTIVO (cooldown de 90s recién después de recibir el 429). El plan
// Basic de Twelve Data permite 8 créditos/minuto (confirmado en su doc oficial) y el ciclo
// pide, por símbolo, 1 crédito de cotización + 1 de velas base (+1 de velas HTF cuando no
// está cacheada) — con 4 símbolos eso ya toca o supera 8 créditos en el mismo minuto. Como
// GBPUSD siempre se evalúa último en el loop, era sistemáticamente el que se quedaba sin
// cupo y caía a datos viejos (velas congeladas ~60min). Ahora se espacian los pedidos ANTES
// de dispararlos en vez de perderlos: si ya se usaron 8 créditos del proveedor en los
// últimos 60s, se espera lo que falta para que el más viejo salga de la ventana.
const RATE_LIMIT_PER_MINUTE = { twelveData: 8 };
const requestTimestamps = {};
async function waitForRateLimit(providerName) {
  const limit = RATE_LIMIT_PER_MINUTE[providerName];
  if (!limit) return;
  const windowMs = 60 * 1000;
  const now = Date.now();
  requestTimestamps[providerName] = (requestTimestamps[providerName] || []).filter(t => now - t < windowMs);
  const timestamps = requestTimestamps[providerName];
  if (timestamps.length >= limit) {
    const waitMs = windowMs - (now - timestamps[0]) + 250;
    if (waitMs > 0) {
      console.log(`[rate-limit] ${providerName}: ${timestamps.length}/${limit} creditos usados en el ultimo minuto, esperando ${Math.round(waitMs / 1000)}s antes del proximo pedido`);
      await sleep(waitMs);
    }
    const now2 = Date.now();
    requestTimestamps[providerName] = requestTimestamps[providerName].filter(t => now2 - t < windowMs);
  }
  requestTimestamps[providerName].push(Date.now());
}
async function fetchWithTimeout(url, timeout = CONFIG.REQUEST_TIMEOUT, options = {}, providerName = null) {
  if (providerName) await waitForRateLimit(providerName);
  RequestTracker.record(providerName);
  if (providerName === 'twelveData') RequestTracker.recordDetail(url); // v4.8.44d
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId); return response;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') throw new Error('Timeout: sin respuesta del proveedor');
    throw error;
  }
}

// ============================================================
// HORARIOS DE MERCADO POR INSTRUMENTO (NUEVO 20/9)
// ============================================================
// Exness publica horarios propios por instrumento (servidores en UTC+0) y con horario de
// verano de EE.UU.: "verano" = 2º domingo de marzo -> 1º domingo de noviembre. Este módulo
// deriva de esa regla los tramos en que cada activo NO cotiza (cierre semanal, pausa diaria,
// feriados) y los tramos en que cotiza pero conviene NO emitir señales nuevas (minutos
// previos a una pausa/cierre, reapertura reciente, rollover con spreads anchos).
//   - open=false            -> no se piden datos ni se evalúa nada (como antes con MERCADO_CERRADO)
//   - open=true, signalsAllowed=false -> se sigue trackeando SL/TP de señales en curso, pero
//                              NO se generan señales nuevas.
// FUENTES / CONFIANZA de cada perfil (tiempos de verano UTC; en invierno todo corre +1h):
//   forex (EURUSD, GBPUSD): OFICIAL Exness — Dom 21:05 a Vie 20:59. Rollover Lun-Jue 21:00
//        (1-2h de spreads anchos, ver Help Center "Instrument trading hours"): bloquea señales.
//   gold  (XAUUSD): Exness + fuentes terceras coincidentes — apertura Dom 22:05, cierre Vie
//        20:58, pausa diaria 20:58-22:01 (el oro cierra durante el rollover forex).
//   index (US500): ESTIMADO, CONSERVADO. No se pudo leer la tabla oficial por instrumento
//        (es un widget dinámico del Help Center). Se asume apertura Dom 21:55, cierre Vie
//        19:59 y pausa diaria 20:00-22:00 (cubre cierre del cash y reapertura de futuros).
//        Verificar en https://get.exness.help/hc/en-us/articles/4405235684498-Instrument-trading-hours
//        y ajustar SCHEDULE_PROFILES.index si difiere. Aunque este perfil se equivoque, la
//        capa de "feed sin velas nuevas" (SCHEDULE_CONFIG.feedStaleMultiplier) bloquea igual.
const SCHEDULE_CONFIG = {
  preCloseBlockMin: 15,      // sin señales nuevas en los N min previos a una pausa/cierre
  postOpenBlockMin: 30,      // ni en los N min posteriores a reabrir (liquidez fina, spreads anchos)
  feedStaleMultiplier: 3     // sin velas nuevas por más de N x timeframe => feed pausado o caído
};
const SCHEDULE_PROFILES = {
  forex: {
    label: 'Forex', estimated: false,
    weekOpen: { h: 21, m: 5 }, weekClose: { h: 20, m: 59 },
    dailyBreaks: [],
    rollover: { h: 21, m: 0, durMin: 65 }
  },
  gold: {
    label: 'Oro', estimated: false,
    weekOpen: { h: 22, m: 5 }, weekClose: { h: 20, m: 58 },
    dailyBreaks: [{ h: 20, m: 58, durMin: 63 }],
    rollover: null
  },
  index: {
    label: 'Índice', estimated: true,
    weekOpen: { h: 21, m: 55 }, weekClose: { h: 19, m: 59 },
    dailyBreaks: [{ h: 20, m: 0, durMin: 120 }],
    rollover: null
  },
  // FIX (21/9): US500 pasó a usar SPY (ETF de NYSE) como fuente de datos en vez del futuro/
  // índice real — SPY solo tiene velas nuevas en el horario real de la bolsa de Nueva York
  // (9:30am-4:00pm hora NY = 13:30-20:00 UTC en horario de verano, lunes a viernes). Antes,
  // con el perfil 'index' (pensado para imitar el CFD ~24hs de Exness), el símbolo se marcaba
  // "abierto" casi todo el día pero sin velas nuevas fuera de ese rango, y quedaba bloqueado
  // igual por la capa de "feed sin velas nuevas" — funcionaba, pero de forma indirecta y con
  // el estado mostrado ("open") sin coincidir con la realidad. Este perfil nuevo refleja el
  // horario real de NYSE directamente: cierre nocturno todos los días (20:00 UTC a 13:30 UTC
  // del día siguiente, modelado como "pausa diaria" de 1050 min) + fin de semana. Resultado:
  // señales de US500 solo se generan durante el horario de NYSE (~6.5hs/día), no las ~24hs
  // que ofrece Exness para ese símbolo — decisión aceptada por el usuario (opción A, 21/9)
  // en vez de pagar Twelve Data Grow para tener el índice real con cobertura horaria completa.
  us500_cash: {
    label: 'US500 (horario NYSE vía SPY)', estimated: true,
    weekOpen: { h: 13, m: 30 }, weekClose: { h: 20, m: 0 },
    weekOpenDaysAfterFriday: 3, // FIX (10/10): cash NYSE reabre el LUNES 13:30 UTC, no el domingo
    dailyBreaks: [{ h: 20, m: 0, durMin: 1050 }],
    rollover: null
  }
};
// Feriados con cierre total (fechas UTC 'YYYY-MM-DD'), de la lista publicada por Exness para
// 2026-2027. Exness avisa por email el horario exacto de cada feriado por instrumento: los
// feriados con horario reducido (no cierre total) se bloquean acá por conservador solo si
// se agregan. Actualizar cada año.
const HOLIDAY_CLOSURES = {
  ALL: ['2026-12-25', '2027-01-01'],
  US500: ['2026-11-26']   // Thanksgiving (EE.UU.)
};
const SCHEDULE_PHASE_LABEL = { weekend: 'cierre semanal del mercado', daily_break: 'pausa diaria', holiday: 'feriado', rollover: 'rollover diario' };
const SCHEDULE_PHASE_WITH_ARTICLE = { weekend: 'el cierre semanal del mercado', daily_break: 'la pausa diaria', holiday: 'el feriado', rollover: 'el rollover diario' };

function nthSundayUTC(year, month, n) {
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return Date.UTC(year, month, 1 + ((7 - firstDow) % 7) + (n - 1) * 7);
}
function isExnessSummer(ms) {
  const y = new Date(ms).getUTCFullYear();
  return ms >= nthSundayUTC(y, 2, 2) && ms < nthSundayUTC(y, 10, 1);
}
function isScheduleHoliday(symbol, dateKey) {
  return (HOLIDAY_CLOSURES.ALL || []).includes(dateKey) || (HOLIDAY_CLOSURES[symbol] || []).includes(dateKey);
}
function getScheduleIntervals(profile, symbol, nowMs) {
  const MIN = 60000, DAY = 86400000;
  const closed = [], blackouts = [];
  const nd = new Date(nowMs);
  const base = Date.UTC(nd.getUTCFullYear(), nd.getUTCMonth(), nd.getUTCDate());
  for (let off = -9; off <= 9; off++) {
    const dayMs = base + off * DAY;
    const dow = new Date(dayMs).getUTCDay();
    const shift = isExnessSummer(dayMs) ? 0 : 60;
    const at = (hm, addMin = 0) => dayMs + (hm.h * 60 + hm.m + shift + addMin) * MIN;
    if (dow === 5) {
      // FIX (10/10, auditoría de mejoras): la reapertura semanal se calculaba siempre el domingo
      // (+2 días). Para US500 (cash NYSE vía SPY) eso daba "reabre domingo 13:30 UTC": el domingo
      // el mercado figuraba abierto y se gastaban ~96 ciclos x 3 pedidos de Twelve Data hasta el
      // lunes. weekOpenDaysAfterFriday: 3 => reabre el lunes. Los demás perfiles no lo definen (2).
      const sunMs = dayMs + (profile.weekOpenDaysAfterFriday || 2) * DAY;
      const sunShift = isExnessSummer(sunMs) ? 0 : 60;
      closed.push({ start: at(profile.weekClose), end: sunMs + (profile.weekOpen.h * 60 + profile.weekOpen.m + sunShift) * MIN, type: 'weekend' });
    }
    if (dow >= 1 && dow <= 4) {
      profile.dailyBreaks.forEach(b => closed.push({ start: at(b), end: at(b, b.durMin), type: 'daily_break' }));
      if (profile.rollover) blackouts.push({ start: at(profile.rollover), end: at(profile.rollover, profile.rollover.durMin), type: 'rollover' });
    }
    if (isScheduleHoliday(symbol, new Date(dayMs).toISOString().slice(0, 10))) closed.push({ start: dayMs, end: dayMs + DAY, type: 'holiday' });
  }
  return { closed, blackouts };
}
function getMarketStatus(symbol, nowMs = Date.now()) {
  const asset = ASSETS[symbol];
  const profile = asset && SCHEDULE_PROFILES[asset.scheduleProfile];
  if (!profile) return { symbol, open: true, signalsAllowed: true, phase: 'no_schedule', reason: null, resumesAtUtc: null, estimated: false };
  const MIN = 60000;
  const { closed, blackouts } = getScheduleIntervals(profile, symbol, nowMs);
  const iso = ms => new Date(ms).toISOString();
  const current = closed.filter(iv => nowMs >= iv.start && nowMs < iv.end).sort((a, b) => b.end - a.end)[0];
  if (current) {
    let end = current.end, grew = true;
    while (grew) { grew = false; for (const iv of closed) { if (iv.start <= end && iv.end > end) { end = iv.end; grew = true; } } }
    return { symbol, open: false, signalsAllowed: false, phase: current.type,
      reason: `${SCHEDULE_PHASE_LABEL[current.type]} — reabre ${iso(end).slice(0, 16).replace('T', ' ')} UTC`,
      resumesAtUtc: iso(end), estimated: !!profile.estimated };
  }
  let block = null;
  for (const iv of closed) {
    if (nowMs >= iv.start - SCHEDULE_CONFIG.preCloseBlockMin * MIN && nowMs < iv.start) {
      block = { reason: `faltan ${Math.ceil((iv.start - nowMs) / MIN)} min para ${SCHEDULE_PHASE_WITH_ARTICLE[iv.type]}`, until: iv.start };
    } else if (nowMs >= iv.end && nowMs < iv.end + SCHEDULE_CONFIG.postOpenBlockMin * MIN) {
      block = { reason: `reapertura reciente (tras ${SCHEDULE_PHASE_WITH_ARTICLE[iv.type]}) — liquidez fina`, until: iv.end + SCHEDULE_CONFIG.postOpenBlockMin * MIN };
    }
  }
  for (const iv of blackouts) {
    if (nowMs >= iv.start && nowMs < iv.end) block = { reason: 'rollover diario — spreads anchos', until: iv.end };
  }
  return { symbol, open: true, signalsAllowed: !block, phase: block ? 'signal_block' : 'open',
    reason: block ? block.reason : null, resumesAtUtc: block ? iso(block.until) : null, estimated: !!profile.estimated };
}
function isMarketOpenForAsset(symbol) { return getMarketStatus(symbol).open; }
// Capa de respaldo, independiente de la tabla de horarios: si el feed no trae velas nuevas
// hace más de N x timeframe estando "abierto" según el calendario (feriado no listado, pausa
// no prevista, proveedor caído o sirviendo caché viejo), no se generan señales nuevas.
function getFeedStatus(candles, tf) {
  const tfMin = ({ '5m': 5, '15m': 15, '1h': 60 })[tf] || 15;
  const last = candles && candles.length ? candles[candles.length - 1] : null;
  const ageMin = last ? (Date.now() - last.time) / 60000 : Infinity;
  const stale = ageMin > tfMin * SCHEDULE_CONFIG.feedStaleMultiplier;
  return { stale, ageMin: Number.isFinite(ageMin) ? Math.round(ageMin) : null, tfMin };
}

function calculateSpread(bid, ask, pipSize = 0.0001) { if (!bid || !ask || bid <= 0 || ask <= 0) return null; return (ask - bid) / pipSize; }

// FIX (24/9, hallazgo real confirmado con logs de Render del 23/9 — punto G del respaldo):
// cuando el proveedor no trae bid/ask real (Twelve Data en su plan free: /quote no devuelve
// bid/ask, así que el código cae a bid=ask=close), calculateSpread() da 0 pips siempre, aunque
// quote.estimatedSpread quede correctamente marcado como true. La compuerta de costo (Gate 2b,
// decide si descartar una señal por spread alto respecto al stop) usaba ese quote.spread=0
// directo — nunca bloqueaba ninguna señal en ningún activo, sin importar el spread real del
// momento. Esta función centraliza el criterio correcto: si el spread es estimado (no vino
// real del proveedor), usar la tabla CONFIG.ESTIMATED_SPREAD_PIPS_BY_SYMBOL (valores reales de
// Exness por activo) en vez del 0 calculado — mismo criterio que YA se usaba bien en el
// descuento de spread al cerrar una operación (rMultiple neto, más abajo en este archivo), pero
// que faltaba aplicar acá, en el punto donde más importa: antes de decidir si tomar la señal.
function getEffectiveSpreadPips(quote, symbol) {
  if (!quote) return null;
  if (quote.estimatedSpread) {
    const tablePips = CONFIG.ESTIMATED_SPREAD_PIPS_BY_SYMBOL[symbol];
    if (tablePips != null) return tablePips;
  }
  return quote.spread;
}

function addLog(provider, action, symbol) {
  const entry = { time: new Date().toLocaleTimeString('es-ES'), provider, action, symbol };
  state.logs.unshift(entry); if (state.logs.length > 20) state.logs.pop();
}

// FIX (7.3, sesión 25/8): antes, cuando un proveedor quedaba afuera de `eligible`
// en getQuote/getOHLCV por haber agotado su cupo diario (PROVIDER_DAILY_LIMITS),
// simplemente desaparecía de la lista sin dejar rastro — la única pista indirecta
// era que el mensaje final de error mencionara solo a los proveedores restantes
// (ver caso EURUSD/exchangerate en logs del 25/8, sin ninguna mención de
// twelveData/alphaVantage). Misma clase de falla silenciosa que el filtro H1 (7.2).
// Ahora se deja un log explícito y se guarda en state.providerQuotaExclusions,
// expuesto por /api/state, para poder confirmar con certeza qué proveedor se agotó
// y a qué hora, sin tener que inferirlo.
function logQuotaExcluded(providerName, symbol, usage) {
  console.warn(`[cupo] ${providerName} excluido para ${symbol}: cupo diario agotado (${usage.used}/${usage.limit})`);
  addLog(providerName, `CUPO AGOTADO (${usage.used}/${usage.limit})`, symbol);
  state.providerQuotaExclusions = state.providerQuotaExclusions || {};
  state.providerQuotaExclusions[providerName] = { used: usage.used, limit: usage.limit, lastSymbol: symbol, at: Date.now() };
}
function getProviderCooldownMs(errorMessage) {
  const msg = (errorMessage || '').toLowerCase();
  if (msg.includes('premium endpoint') || msg.includes('premium plan') || msg.includes('unlock all premium')) {
    return 24 * 60 * 60 * 1000;
  }
  if (msg.includes('requests per day') || msg.includes('per day') || msg.includes('daily rate limit')) {
    return 12 * 60 * 60 * 1000;
  }
  if (msg.includes('429') || msg.includes('rate limit') || msg.includes('spreading out') || msg.includes('too many requests')) {
    return 10 * 60 * 1000;
  }
  if (msg.includes('401')) return 24 * 60 * 60 * 1000;
  if (msg.includes('451')) return 30 * 60 * 1000;
  if (msg.includes('402')) return 60 * 60 * 1000;
  if (msg.includes('403')) return 15 * 60 * 1000;
  return null;
}

// NUEVO (20/9): un error de "este símbolo no está incluido en tu plan / no existe" (caso
// típico: US500 en el plan gratis de Twelve Data) NO debe poner en cooldown al proveedor
// entero — dejaría sin datos a los otros 3 activos. Se bloquea solo esa combinación
// proveedor+símbolo por SYMBOL_BLOCK_MS. Los errores de cupo/límite siguen siendo
// cooldown de proveedor completo, como siempre.
const SYMBOL_BLOCK_MS = 6 * 60 * 60 * 1000;
function isSymbolAccessError(errorMessage) {
  const msg = (errorMessage || '').toLowerCase();
  if (/per day|requests per|api credits|rate limit|429|too many requests|spreading out/.test(msg)) return false;
  return /available starting|upgrade|grow|venture|pro plan|premium|your plan|symbol.*(not found|invalid|missing)|figi/.test(msg);
}
function isProviderSymbolBlocked(providerName, symbol) {
  const until = state.providerSymbolBlockedUntil && state.providerSymbolBlockedUntil[`${providerName}:${symbol}`];
  return !!until && Date.now() < until;
}
function markProviderCooldown(providerName, errorMessage, symbol = null) {
  if (symbol && isSymbolAccessError(errorMessage)) {
    state.providerSymbolBlockedUntil = state.providerSymbolBlockedUntil || {};
    state.providerSymbolBlockedUntil[`${providerName}:${symbol}`] = Date.now() + SYMBOL_BLOCK_MS;
    console.warn(`[proveedor] ${providerName} no sirve ${symbol} (${errorMessage}) — bloqueado solo para ese símbolo por ${SYMBOL_BLOCK_MS / 3600000}h; el resto de los activos sigue normal`);
    return;
  }
  let ms = getProviderCooldownMs(errorMessage); if (!ms) return;
  // v4.8.4: 429 pelado de Twelve Data (típico límite por minuto tras un redeploy) -> 90s, no 10min.
  if (providerName === 'twelveData' && ms === 10 * 60 * 1000) ms = 90 * 1000;
  state.providerCooldownUntil = state.providerCooldownUntil || {};
  state.providerCooldownUntil[providerName] = Date.now() + ms;
}
function isProviderInCooldown(providerName) {
  const until = state.providerCooldownUntil && state.providerCooldownUntil[providerName];
  return !!until && Date.now() < until;
}

const ResponseCache = {
  data: {},
  get(key) {
    const entry = this.data[key]; if (!entry) return null;
    if (Date.now() - entry.time > CONFIG.CACHE_TTL) { delete this.data[key]; return null; }
    return entry.value;
  },
  set(key, value) { this.data[key] = { time: Date.now(), value }; },
  clear() { this.data = {}; },
  clearSymbol(symbol) { Object.keys(this.data).forEach(key => { if (key.includes(symbol)) delete this.data[key]; }); }
};
// v4.8: NewsCalendar — insumo interno para computeContextualScore() (custom-strategies.js).
// A pedido explícito de Soy: la noticia NO se muestra en la UI ni en la señal como campo
// nuevo, solo ajusta el score contextual que ya existe (mismo mecanismo que el historial
// reciente de la estrategia). Fuente: feed público de ForexFactory, sin cuenta ni API key
// (se descartó Finnhub — /calendar/economic confirmado fuera del tier gratis, ver
// respaldo de sesión). Cache propio de 30min (no el CACHE_TTL de 30s de ResponseCache,
// que es para cotizaciones — un calendario semanal no cambia de un ciclo al siguiente).
// NUEVO (20/9): divisas cuyas noticias de alto impacto afectan el score de cada activo.
// GBPUSD suma GBP (decisiones del BoE, IPC UK). EURUSD/XAUUSD/US500 quedan solo en USD, como antes.
const NEWS_CURRENCIES_BY_SYMBOL = { XAUUSD: ['USD'], EURUSD: ['USD', 'EUR'], US500: ['USD'], GBPUSD: ['USD', 'GBP'] }; // v4.8.18: EURUSD suma EUR (decisiones del BCE)
// NUEVO (v4.8.18, 11/10): CALENDARIO PROPIO de eventos de alto impacto, sin depender de ningún
// servidor externo. Motivo: el feed de ForexFactory está bloqueado (429) desde la IP de Render,
// así que NewsCalendar nunca devolvió una noticia real. Acá se cargan a mano las fechas OFICIALES
// (publicadas con meses de anticipación) de los eventos que más mueven EURUSD, GBPUSD, XAUUSD y
// US500: decisión de tasas de la Fed (FOMC), empleo (NFP) e inflación (CPI) de EE.UU., decisión
// del BCE y decisión del Banco de Inglaterra. Alimenta el MISMO ajuste de puntaje de siempre
// (computeContextualScore): no bloquea señales ni toca estrategias.
// FUENTES: federalreserve.gov/monetarypolicy/fomccalendars.htm (las fechas de 2027-2028 son
// tentativas hasta confirmarse en la reunión previa), bls.gov/schedule (NFP y CPI),
// ecb.europa.eu (calendario de reuniones de política monetaria), bankofengland.co.uk
// (fechas confirmadas del MPC). Verificadas el 11/10/2026.
// COBERTURA: hasta STATIC_NEWS_COVERS_UNTIL. Pasada esa fecha NO hay noticias propias: hay que
// agregar el año nuevo (ver cómo se actualiza en el Mapa maestro). 60 días antes avisa en los logs.
// Hora del evento = hora local oficial de cada organismo (se convierte a UTC con su huso horario,
// con horario de verano incluido): Fed 14:00 Nueva York, BLS 8:30 Nueva York, BCE 14:15 Fráncfort,
// Banco de Inglaterra 12:00 Londres.
const STATIC_NEWS_COVERS_UNTIL = '2027-12-31';
const STATIC_NEWS_EVENTS = [
  { tz: 'America/New_York', time: '14:00', country: 'USD', title: 'Decisión de tasas FOMC (Fed)',
    dates: ['2026-10-28', '2026-12-09', '2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-10-27', '2027-12-08'] },
  { tz: 'America/New_York', time: '08:30', country: 'USD', title: 'Empleo no agrícola EE.UU. (NFP)',
    dates: ['2026-11-06', '2026-12-04', '2027-01-08', '2027-02-05', '2027-03-05', '2027-04-02', '2027-05-07', '2027-06-04', '2027-07-02', '2027-08-06', '2027-09-03', '2027-10-08', '2027-11-05', '2027-12-03'] },
  { tz: 'America/New_York', time: '08:30', country: 'USD', title: 'Inflación CPI EE.UU.',
    dates: ['2026-10-14', '2026-11-10', '2026-12-10', '2027-01-13', '2027-02-11', '2027-03-10', '2027-04-13', '2027-05-12', '2027-06-10', '2027-07-14', '2027-08-11', '2027-09-14', '2027-10-14', '2027-11-10', '2027-12-10'] },
  { tz: 'Europe/Berlin', time: '14:15', country: 'EUR', title: 'Decisión de tasas BCE',
    dates: ['2026-10-29', '2026-12-17', '2027-02-04', '2027-03-18', '2027-04-29', '2027-06-10', '2027-07-22', '2027-09-09', '2027-10-28', '2027-12-16'] },
  { tz: 'Europe/London', time: '12:00', country: 'GBP', title: 'Decisión de tasas Banco de Inglaterra',
    dates: ['2026-11-05', '2026-12-17', '2027-02-04', '2027-03-18', '2027-04-29', '2027-06-17', '2027-07-29', '2027-09-16', '2027-11-04', '2027-12-16'] }
];
// Convierte una fecha y hora LOCAL de un huso horario (con su horario de verano) a milisegundos UTC.
function zonedTimeToUtcMs(dateStr, timeStr, tz) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const wanted = Date.UTC(y, mo - 1, d, hh, mm);
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const localAsUtc = (ms) => {
    const p = {}; fmt.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  };
  let ms = wanted - (localAsUtc(wanted) - wanted);
  ms = wanted - (localAsUtc(ms) - ms); // segunda pasada: corrige si el cambio de horario cae en medio
  return ms;
}
const NewsCalendar = {
  FEED_URL: 'https://nfs.faireconomy.media/ff_calendar_thisweek.json',
  CACHE_MS: 30 * 60 * 1000,
  // FIX (27/8): backoff tras fallo. Antes, un 429 no actualizaba _cacheAt, así que
  // el próximo ciclo (y el siguiente símbolo del MISMO ciclo, ver getNearbyHighImpact
  // llamado 1x por símbolo) volvía a intentar el fetch de inmediato — eso generaba
  // ráfagas de 4 fetches en segundos contra el feed público, perpetuando el 429.
  // Confirmado en logs de producción del 27/8 (ráfagas de 4 fallos en <30s por ciclo).
  // AJUSTE (28/8): subido de 10min a 8h. El fix del 27/8 solo bajó la frecuencia de
  // reintentos, no resolvió el 429 — faireconomy.media rechaza de forma sostenida la
  // IP de Render (0 llamadas exitosas en 4hs de logs revisados).
  // FIX (2/9): el bloqueo era específicamente a la IP de Render, no al feed en sí.
  // Se agrega un proxy público (allorigins) como primer intento: el pedido sale con
  // otra IP y evita el 429 sin costo. Si el proxy también falla, se reintenta directo
  // como respaldo (por si algún día se levanta el bloqueo o el proxy está caído).
  // Con esto activo, el fallo pasa a ser más esporádico que sostenido — se baja el
  // backoff de 8h a 30min (igual al CACHE_MS) para no tardar tanto en recuperarse de
  // un corte transitorio del proxy. Si vuelve a fallar de forma sostenida, revisar
  // logs antes de subirlo de nuevo — no asumir que es el mismo bloqueo de antes.
  PROXY_URL: 'https://api.allorigins.win/raw?url=',
  BACKOFF_MS: 30 * 60 * 1000,
  _cache: null,
  _cacheAt: 0,
  _lastFailAt: 0,   // v4.8.5: momento del último fallo total (proxy y directo); 0 = sin fallo vigente
  _inflight: null,  // v4.8.5: promesa del fetch en curso, compartida entre símbolos simultáneos
  async _fetchJson(url) {
    const res = await fetchWithTimeout(url, CONFIG.REQUEST_TIMEOUT, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PulseTradePRO/1.0; +https://pulsetrade-analisis.onrender.com)' }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Respuesta inesperada del calendario económico');
    return data;
  },

  async getEvents() {
    const now = Date.now();
    if (this._cache && (now - this._cacheAt) < this.CACHE_MS) return this._cache;
    // v4.8.5: backoff independiente del cache. Antes solo aplicaba si ya había un fetch exitoso
    // guardado; sin él, cada símbolo reintentaba en cada ciclo (ver cabecera v4.8.5).
    if (this._lastFailAt && (now - this._lastFailAt) < this.BACKOFF_MS) return this._cache || [];
    if (this._inflight) return this._inflight;
    this._inflight = this._refresh().finally(() => { this._inflight = null; });
    return this._inflight;
  },

  async _refresh() {
    try {
      const data = await this._fetchJson(this.PROXY_URL + encodeURIComponent(this.FEED_URL));
      this._cache = data; this._cacheAt = Date.now(); this._lastFailAt = 0;
      return data;
    } catch (proxyError) {
      console.warn('[NewsCalendar] fallo vía proxy, reintentando directo:', proxyError.message);
      try {
        const data = await this._fetchJson(this.FEED_URL);
        this._cache = data; this._cacheAt = Date.now(); this._lastFailAt = 0;
        return data;
      } catch (directError) {
        console.warn('[NewsCalendar] fallo al traer calendario económico (proxy y directo):', directError.message);
        // Si falla, se sigue usando el cache viejo si existe (mejor un calendario un poco
        // desactualizado que dejar de scorear por completo), o array vacío si nunca hubo éxito.
        // El backoff se registra en _lastFailAt (v4.8.5), sin tocar _cacheAt.
        this._lastFailAt = Date.now();
        return this._cache || [];
      }
    }
  },

  // Devuelve el evento de mayor impacto dentro de ±windowMinutes del momento actual,
  // filtrado por moneda (USD afecta a los 4 activos de esta app). null si no hay ninguno.
  // v4.8.18: eventos del calendario propio (STATIC_NEWS_EVENTS), convertidos una sola vez a UTC.
  _staticEvents: null,
  getStaticEvents() {
    if (!this._staticEvents) {
      this._staticEvents = [];
      STATIC_NEWS_EVENTS.forEach(g => g.dates.forEach(dt => {
        this._staticEvents.push({ title: g.title, country: g.country, impact: 'High', date: new Date(zonedTimeToUtcMs(dt, g.time, g.tz)).toISOString(), source: 'static' });
      }));
    }
    // Aviso de vencimiento del calendario propio: una vez por día, desde 60 días antes del final.
    const coversMs = Date.parse(STATIC_NEWS_COVERS_UNTIL + 'T23:59:59Z');
    const daysLeft = Math.floor((coversMs - Date.now()) / 86400000);
    if (daysLeft <= 60 && this._lastCoverWarnDay !== new Date().toISOString().slice(0, 10)) {
      this._lastCoverWarnDay = new Date().toISOString().slice(0, 10);
      console.warn(`[NewsCalendar] el calendario propio ${daysLeft >= 0 ? 'vence en ' + daysLeft + ' días' : 'VENCIÓ'} (cubre hasta ${STATIC_NEWS_COVERS_UNTIL}): hay que cargar el año nuevo en STATIC_NEWS_EVENTS`);
    }
    return this._staticEvents;
  },

  async getNearbyHighImpact(currency = 'USD', windowMinutes = 60) {
    const events = (await this.getEvents()).concat(this.getStaticEvents());
    const now = Date.now();
    const windowMs = windowMinutes * 60 * 1000;
    let closest = null;
    let closestDist = Infinity;
    const currencies = Array.isArray(currency) ? currency : [currency]; // (20/9) acepta lista
    for (const ev of events) {
      if (!ev || !currencies.includes(ev.country)) continue;
      if ((ev.impact || '').toLowerCase() !== 'high') continue;
      const ts = Date.parse(ev.date);
      if (isNaN(ts)) continue;
      const dist = Math.abs(ts - now);
      if (dist <= windowMs && dist < closestDist) {
        closest = { title: ev.title, currency: ev.country, timestamp: ts, minutesAway: Math.round((ts - now) / 60000) };
        closestDist = dist;
      }
    }
    return closest;
  }
};

const ProviderAdapters = {
  // (20/9) Retirados los adapters okx, binanceSpot, binanceFutures y coingecko: solo servían
  // a BTCUSD/ETHUSD, que salieron de la app.
  exchangerate: {
    name: 'ExchangeRate-API', requiresKey: false, supports: ['EURUSD','GBPUSD'],
    // v4.6.3: open.er-api.com actualiza su tasa 1x/día. Como ahora es último recurso,
    // igual puede quedar "vivo" horas con el mismo valor si twelveData y alphaVantage
    // fallan. Se guarda el último valor+hora vistos (en memoria del proceso) y si el
    // valor no cambió en más de STALE_AFTER_MS, se rechaza en vez de darlo por bueno —
    // mejor sin señal de precio que con un precio de hace 24hs para cerrar SL/TP.
    _lastRate: null,
    _lastRateAt: null,
    STALE_AFTER_MS: 15 * 60 * 1000,
    async fetchQuote(symbol) {
      const asset = ASSETS[symbol];
      const cacheKey = `er_quote_${symbol}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      const res = await fetchWithTimeout(`${CONFIG.ENDPOINTS.EXCHANGERATE}/USD`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const rate = data.rates[asset.symbols.exchangerate];
      if (!rate) throw new Error('Rate not found');
      const price = 1 / rate;
      const now = Date.now();
      if (this._lastRate === rate) {
        if (this._lastRateAt && (now - this._lastRateAt) > this.STALE_AFTER_MS) {
          throw new Error(`Tasa congelada: mismo valor desde hace ${Math.round((now - this._lastRateAt) / 60000)}min (open.er-api actualiza 1x/día)`);
        }
      } else {
        this._lastRate = rate;
        this._lastRateAt = now;
      }
      const marketData = new MarketData({
        bid: price * 0.9995, ask: price * 1.0005, last: price, open: price, high: price, low: price, close: price, volume: 0,
        timestamp: Date.now(), timeframe: '1d', marketStatus: 'open',
        spread: calculateSpread(price * 0.9995, price * 1.0005, asset.pipSize), source: 'ExchangeRate-API', symbol, estimatedSpread: true
      });
      ResponseCache.set(cacheKey, marketData); return marketData;
    }
  },
  twelveData: {
    name: 'Twelve Data', requiresKey: true, supports: ['XAUUSD','EURUSD','US500','GBPUSD'],
    async fetchQuote(symbol) {
      if (!state.apiKeys.twelveData) throw new Error('API key no configurada');
      const asset = ASSETS[symbol];
      const cacheKey = `td_quote_${symbol}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      const headers = new Headers(); headers.append('Authorization', `apikey ${state.apiKeys.twelveData}`);
      const res = await fetchWithTimeout(`${CONFIG.ENDPOINTS.TWELVEDATA}/quote?symbol=${asset.symbols.twelveData}`, CONFIG.REQUEST_TIMEOUT, { headers }, 'twelveData');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const d = await res.json();
      if (d.status === 'error') throw new Error(d.message || 'Error de Twelve Data');
      const lastPrice = parseFloat(d.close) * (asset.priceMultiplier || 1);
      const bid = (parseFloat(d.bid) || parseFloat(d.close)) * (asset.priceMultiplier || 1);
      const ask = (parseFloat(d.ask) || parseFloat(d.close)) * (asset.priceMultiplier || 1);
      const source = asset.priceMultiplier ? `Twelve Data (proxy ${asset.symbols.twelveData} x${asset.priceMultiplier})` : 'Twelve Data';
      const data = new MarketData({
        bid, ask, last: lastPrice, open: parseFloat(d.open) * (asset.priceMultiplier || 1), high: parseFloat(d.high) * (asset.priceMultiplier || 1),
        low: parseFloat(d.low) * (asset.priceMultiplier || 1), close: parseFloat(d.previous_close) * (asset.priceMultiplier || 1), volume: parseFloat(d.volume), timestamp: Date.now(),
        timeframe: '1d', marketStatus: d.is_market_open ? 'open' : 'closed',
        spread: calculateSpread(bid, ask, asset.pipSize), source, symbol, estimatedSpread: !d.bid || !d.ask
      });
      ResponseCache.set(cacheKey, data); return data;
    },
    async fetchOHLCV(symbol, interval, limit = 100) {
      if (!state.apiKeys.twelveData) throw new Error('API key no configurada');
      const asset = ASSETS[symbol];
      const cacheKey = `td_ohlcv_${symbol}_${interval}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      const tfMap = { '5m': '5min', '15m': '15min', '1h': '1h' };
      const headers = new Headers(); headers.append('Authorization', `apikey ${state.apiKeys.twelveData}`);
      const res = await fetchWithTimeout(`${CONFIG.ENDPOINTS.TWELVEDATA}/time_series?symbol=${asset.symbols.twelveData}&interval=${tfMap[interval]||'15min'}&outputsize=${limit}&timezone=UTC`, CONFIG.REQUEST_TIMEOUT, { headers }, 'twelveData');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data.status === 'error') throw new Error(data.message || 'Error de Twelve Data');
      // FIX (21/9): US500 pasó de pedir 'SPX' (índice, plan Grow) a 'SPY' (ETF, plan free) —
      // priceMultiplier escala las velas de vuelta a nivel de índice. Para el resto de
      // símbolos priceMultiplier es undefined y "|| 1" no cambia nada.
      const mult = asset.priceMultiplier || 1;
      const result = new OHLCVData(data.values.reverse().map(k => ({ time: new Date(k.datetime).getTime(), open: parseFloat(k.open) * mult, high: parseFloat(k.high) * mult, low: parseFloat(k.low) * mult, close: parseFloat(k.close) * mult, volume: parseFloat(k.volume) })));
      ResponseCache.set(cacheKey, result); return result;
    }
  },
  finnhub: {
    name: 'Finnhub', requiresKey: true, supports: ['XAUUSD','EURUSD','GBPUSD','US500'],
    // v4.8.4: las velas (candle) devuelven 403 en el plan gratis -> solo cotizaciones.
    ohlcvSupported: process.env.FINNHUB_OHLCV_ENABLED === 'true',
    async fetchQuote(symbol) {
      if (!state.apiKeys.finnhub) throw new Error('API key no configurada');
      const asset = ASSETS[symbol];
      const cacheKey = `fh_quote_${symbol}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      const res = await fetchWithTimeout(`${CONFIG.ENDPOINTS.FINNHUB}/quote?symbol=${asset.symbols.finnhub}&token=${state.apiKeys.finnhub}`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const d = await res.json(); if (d.error) throw new Error(d.error);
      // FIX (20/9): US500 llega acá como proxy SPY — asset.priceMultiplier lo escala a nivel
      // de índice. Para el resto de los símbolos (forex/oro) priceMultiplier es undefined y
      // el "|| 1" lo deja sin efecto, mismo comportamiento que antes de este fix.
      const mult = asset.priceMultiplier || 1;
      const price = d.c * mult; const bid = price * 0.9995; const ask = price * 1.0005;
      const source = asset.priceMultiplier
        ? `Finnhub (proxy SPY x${asset.priceMultiplier})`
        : 'Finnhub';
      const data = new MarketData({
        bid, ask, last: price, open: d.o * mult, high: d.h * mult, low: d.l * mult, close: d.pc * mult, volume: d.v,
        timestamp: Date.now(), timeframe: '1d', marketStatus: 'open',
        spread: calculateSpread(bid, ask, asset.pipSize), source, symbol, estimatedSpread: true
      });
      ResponseCache.set(cacheKey, data); return data;
    },
    async fetchOHLCV(symbol, interval, limit = 100) {
      if (!state.apiKeys.finnhub) throw new Error('API key no configurada');
      const asset = ASSETS[symbol];
      const cacheKey = `fh_ohlcv_${symbol}_${interval}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      const tfMap = { '5m': '5', '15m': '15', '1h': '60' };
      const now = Math.floor(Date.now() / 1000);
      const from = now - (limit * parseInt(tfMap[interval]||'15') * 60);
      const res = await fetchWithTimeout(`${CONFIG.ENDPOINTS.FINNHUB}/stock/candle?symbol=${asset.symbols.finnhub}&resolution=${tfMap[interval]||'15'}&from=${from}&to=${now}&token=${state.apiKeys.finnhub}`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json(); if (data.s !== 'ok') throw new Error('Sin datos de velas');
      // FIX (20/9): mismo escalado que fetchQuote, aplicado a las velas — así los indicadores
      // (ATR, EMA, VWAP, etc.) de las estrategias trabajan sobre un precio ya a nivel de
      // índice y no sobre la escala nativa de SPY (~1/10). Sin esto, SL/TP en unidades
      // absolutas de las estrategias quedarían mal calibrados para US500.
      const mult = asset.priceMultiplier || 1;
      const result = new OHLCVData(data.t.map((t, i) => ({ time: t * 1000, open: data.o[i] * mult, high: data.h[i] * mult, low: data.l[i] * mult, close: data.c[i] * mult, volume: data.v[i] })));
      ResponseCache.set(cacheKey, result); return result;
    }
  },
  alphaVantage: {
    name: 'Alpha Vantage', requiresKey: true, supports: ['XAUUSD','EURUSD','GBPUSD'],
    async fetchQuote(symbol) {
      if (!state.apiKeys.alphaVantage) throw new Error('API key no configurada');
      const asset = ASSETS[symbol];
      const cacheKey = `av_quote_${symbol}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      // FIX (20/9): antes todo lo que no fuera EURUSD se mapeaba a 'XAU' — con GBPUSD habría
      // traído el precio del ORO como si fuera libra. Ahora la divisa base sale del propio símbolo.
      const fromCurr = asset.symbols.alphaVantage === 'XAU' ? 'XAU' : asset.symbols.alphaVantage.slice(0, 3);
      const url = `${CONFIG.ENDPOINTS.ALPHAVANTAGE}?function=CURRENCY_EXCHANGE_RATE&from_currency=${fromCurr}&to_currency=USD&apikey=${state.apiKeys.alphaVantage}`;
      const res = await fetchWithTimeout(url, CONFIG.REQUEST_TIMEOUT, {}, 'alphaVantage');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data['Error Message']) throw new Error(data['Error Message']);
      if (data['Note']) throw new Error('Límite diario alcanzado: ' + data['Note']);
      if (data['Information']) throw new Error(data['Information']);
      const d = data['Realtime Currency Exchange Rate']; if (!d) throw new Error('Respuesta inesperada de Alpha Vantage');
      const price = parseFloat(d['5. Exchange Rate']);
      const marketData = new MarketData({
        bid: price * 0.9995, ask: price * 1.0005, last: price, open: price, high: price, low: price, close: price, volume: 0,
        timestamp: Date.now(), timeframe: '1d', marketStatus: 'open',
        spread: calculateSpread(price * 0.9995, price * 1.0005, asset.pipSize), source: 'Alpha Vantage', symbol, estimatedSpread: true
      });
      ResponseCache.set(cacheKey, marketData); return marketData;
    },
    async fetchOHLCV(symbol, interval, limit = 100) {
      if (!state.apiKeys.alphaVantage) throw new Error('API key no configurada');
      const asset = ASSETS[symbol];
      const cacheKey = `av_ohlcv_${symbol}_${interval}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      const tfMap = { '5m': '5min', '15m': '15min', '1h': '60min' };
      const fromSym = asset.symbols.alphaVantage === 'XAU' ? 'XAU' : asset.symbols.alphaVantage.slice(0, 3); // FIX (20/9): ver fetchQuote
      const url = `${CONFIG.ENDPOINTS.ALPHAVANTAGE}?function=FX_INTRADAY&from_symbol=${fromSym}&to_symbol=USD&interval=${tfMap[interval]||'15min'}&apikey=${state.apiKeys.alphaVantage}`;
      const res = await fetchWithTimeout(url, CONFIG.REQUEST_TIMEOUT, {}, 'alphaVantage');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data['Error Message']) throw new Error(data['Error Message']);
      if (data['Note']) throw new Error('Límite diario alcanzado: ' + data['Note']);
      if (data['Information']) throw new Error(data['Information']);
      const key = Object.keys(data).find(k => k.includes('Time Series')); if (!key) throw new Error('Sin datos históricos');
      const result = new OHLCVData(Object.entries(data[key]).slice(0, limit).reverse().map(([time, vals]) => ({
        time: new Date(time).getTime(), open: parseFloat(vals['1. open']), high: parseFloat(vals['2. high']),
        low: parseFloat(vals['3. low']), close: parseFloat(vals['4. close']), volume: parseFloat(vals['5. volume'] || 0)
      })));
      ResponseCache.set(cacheKey, result); return result;
    }
  },
  fmp: {
    name: 'Financial Modeling Prep', requiresKey: true, supports: ['XAUUSD','EURUSD','GBPUSD'],
    // v4.8.4: el endpoint historical-chart devuelve 402 en el plan gratis -> solo cotizaciones.
    ohlcvSupported: process.env.FMP_OHLCV_ENABLED === 'true',
    // v4.6.4: detección de congelamiento genérica, mismo patrón que exchangerate.
    // Se vio en logs (24/8) que XAUUSD quedó con quote.last idéntico ~30min cuando
    // fmp era el proveedor activo (twelveData agotado). Por símbolo porque fmp sirve
    // los 4 activos, no uno solo como exchangerate.
    _lastQuotes: {},
    STALE_AFTER_MS: 20 * 60 * 1000,
    async fetchQuote(symbol) {
      if (!state.apiKeys.fmp) throw new Error('API key no configurada');
      const asset = ASSETS[symbol];
      const cacheKey = `fmp_quote_${symbol}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      const res = await fetchWithTimeout(`${CONFIG.ENDPOINTS.FMP}/quote?symbol=${asset.symbols.fmp}&apikey=${state.apiKeys.fmp}`, CONFIG.REQUEST_TIMEOUT, {}, 'fmp');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json(); if (data['Error Message']) throw new Error(data['Error Message']);
      const d = data[0]; if (!d) throw new Error('Sin datos');
      const price = d.price;
      const now = Date.now();
      const last = this._lastQuotes[symbol];
      if (last && last.price === price) {
        if (now - last.at > this.STALE_AFTER_MS) {
          throw new Error(`Precio congelado: mismo valor desde hace ${Math.round((now - last.at) / 60000)}min (FMP)`);
        }
      } else {
        this._lastQuotes[symbol] = { price, at: now };
      }
      const bid = price * 0.9995; const ask = price * 1.0005;
      const marketData = new MarketData({
        bid, ask, last: price, open: d.open, high: d.dayHigh, low: d.dayLow, close: d.previousClose, volume: d.volume,
        timestamp: Date.now(), timeframe: '1d', marketStatus: d.isMarketOpen ? 'open' : 'closed',
        spread: calculateSpread(bid, ask, asset.pipSize), source: 'FMP', symbol, estimatedSpread: true
      });
      ResponseCache.set(cacheKey, marketData); return marketData;
    },
    async fetchOHLCV(symbol, interval, limit = 100) {
      if (!state.apiKeys.fmp) throw new Error('API key no configurada');
      const asset = ASSETS[symbol];
      const cacheKey = `fmp_ohlcv_${symbol}_${interval}`;
      const cached = ResponseCache.get(cacheKey); if (cached) return cached;
      const res = await fetchWithTimeout(`${CONFIG.ENDPOINTS.FMP}/historical-chart/${interval === '5m' ? '5min' : interval === '15m' ? '15min' : '1hour'}?symbol=${asset.symbols.fmp}&apikey=${state.apiKeys.fmp}`, CONFIG.REQUEST_TIMEOUT, {}, 'fmp');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json(); if (data['Error Message']) throw new Error(data['Error Message']);
      const result = new OHLCVData(data.slice(0, limit).reverse().map(k => ({ time: new Date(k.date).getTime(), open: k.open, high: k.high, low: k.low, close: k.close, volume: k.volume })));
      ResponseCache.set(cacheKey, result); return result;
    }
  }
};
const MarketDataProvider = {
  async getQuote(symbol, forceRefresh = false) {
    const asset = ASSETS[symbol];
    if (!asset) throw new Error('Activo no configurado: ' + symbol);
    if (!isMarketOpenForAsset(symbol)) throw new Error('MERCADO_CERRADO');
    const providerList = asset.providerPriority || CONFIG.PROVIDER_PRIORITY;
    const eligible = providerList.filter(providerName => {
      const adapter = ProviderAdapters[providerName];
      if (!adapter) return false;
      if (!adapter.supports.includes(symbol)) return false;
      if (adapter.requiresKey && !state.apiKeys[providerName]) return false;
      if (isProviderSymbolBlocked(providerName, symbol)) return false;
      const usage = RequestTracker.getUsage(providerName);
      if (usage.limit && usage.used >= usage.limit) { logQuotaExcluded(providerName, symbol, usage); return false; }
      return true;
    });
    if (eligible.length === 0) throw new Error(`Datos de mercado temporalmente no disponibles para ${symbol}.`);
    const readyProviders = eligible.filter(p => !isProviderInCooldown(p));
    const providersToTry = readyProviders.length > 0 ? readyProviders : eligible;
    for (const providerName of providersToTry) {
      const adapter = ProviderAdapters[providerName];
      addLog(adapter.name, 'INTENTO', symbol);
      try {
        const data = await adapter.fetchQuote(symbol);
        if (!data.isValid) throw new Error('Datos inválidos');
        state.providers[providerName] = 'ok';
        state.providerStats[providerName] = { lastSuccess: Date.now(), successCount: (state.providerStats[providerName]?.successCount || 0) + 1 };
        addLog(adapter.name, 'ÉXITO', symbol);
        state.currentProvider = providerName;
        // FIX (09/9): se cachea el último quote exitoso por símbolo para que un
        // fallo puntual de getQuote (ej. cooldown/rate-limit transitorio) no tire
        // todo el ciclo de refreshAsset a 'no-data' — mismo patrón que ya usa
        // getOHLCV con su fallback a state.klineHistory. Ver uso en refreshAsset.
        state.lastQuote = state.lastQuote || {};
        state.lastQuote[symbol] = data;
        return data;
      } catch (error) {
        state.providers[providerName] = 'fail';
        state.providerStats[providerName] = {
          lastSuccess: state.providerStats[providerName]?.lastSuccess || null,
          lastError: Date.now(), errorCount: (state.providerStats[providerName]?.errorCount || 0) + 1, lastErrorMsg: error.message
        };
        markProviderCooldown(providerName, error.message, symbol);
        addLog(adapter.name, 'FALLO: ' + error.message, symbol);
        console.warn(`Provider ${providerName} falló para ${symbol}:`, error.message);
        await sleep(1500);
      }
    }
    const detailMessages = providersToTry.map((name) => {
      const stats = state.providerStats[name]; return `${name}: ${stats?.lastErrorMsg || 'falló'}`;
    }).join('; ');
    throw new Error(`Todos los proveedores fallaron: ${detailMessages}`);
  },
  async getOHLCV(symbol, tf, limit = 100, forceRefresh = false) {
    const asset = ASSETS[symbol];
    if (!asset) return new OHLCVData([]);
    // FIX (Etapa 3, hallazgo cache klineHistory): antes la caché se guardaba en
    // state.klineHistory[symbol], una sola clave por símbolo sin distinguir timeframe.
    // Como getOHLCV se llama tanto para el TF base (15m, ~90-100 velas) como para el
    // HTF (1h, 60 velas) dentro del mismo ciclo de refreshAsset(), la llamada HTF
    // pisaba lo que acababa de guardar la llamada TF. Efecto real: si en el ciclo
    // siguiente los proveedores fallaban al pedir TF, el fallback devolvía las velas
    // de 1h del ciclo anterior creyendo que eran de 15m (contaminando evaluateAll());
    // y quickPriceCheck() (BTC/ETH) podía terminar escaneando SL/TP intrabar contra
    // velas de 1h en vez de 15m, con rango de precio por vela ~4x más ancho. Ahora la
    // caché queda separada por símbolo+timeframe: state.klineHistory[symbol][tf].
    if (!isMarketOpenForAsset(symbol)) {
      return (state.klineHistory[symbol] && state.klineHistory[symbol][tf]) || new OHLCVData([]);
    }
    // v4.8.7: cache de velas HTF (1h) — solo cambian una vez por hora, no hace falta repedirlas
    // en cada ciclo. Se saltea con forceRefresh y si no hay velas cacheadas.
    const isHtfRequest = Object.values(CONFIG.HTF_MAP).includes(tf);
    const htfKey = `${symbol}_${tf}`;
    // v4.8.14 (7/10, gasto de llamadas Twelve Data — sesión 7/10): el TTL fijo de 15min
    // (CONFIG.HTF_CACHE_TTL_MS, ahora sin uso acá) repetía el mismo pedido de HTF hasta 4
    // veces por hora aunque la vela de 1h solo cambia una vez por hora — 3 de cada 4
    // pedidos HTF traían exactamente lo mismo que ya estaba cacheado. Confirmado con
    // cálculo de cupo diario (~846 créditos/día contra el tope de 800) que esto era la
    // principal fuente de gasto evitable, y que el "[supply_demand] sin htfCandles" de los
    // logs es síntoma del mismo agotamiento de cupo (htfOhlcv falla y cae a null en
    // refreshAsset más abajo), no un bug aparte de supply_demand/session_breakout_vwap.
    // kill_zone_ny no usa htfCandles (confirmado en custom-strategies.js evaluateAll:
    // detectKillZoneNY recibe solo `candles`), así que este cambio no lo afecta.
    // FIX: el caché ahora es válido mientras no se haya cruzado un cierre de hora real
    // desde el último pedido (mismo bucket de 1h que Date.now()), no un timer ciego —
    // 1 pedido HTF por hora en vez de hasta 4, sin perder frescura real (la vela no
    // cambia dentro de la hora) y sin tocar CONFIG.DYNAMIC_REFRESH (cadencia de
    // precio/señal intacta, como pidió el usuario).
    if (isHtfRequest && !forceRefresh) {
      const cachedHtf = state.klineHistory[symbol] && state.klineHistory[symbol][tf];
      const at = htfFetchedAt[htfKey];
      const tfMs = TF_MS[tf] || TF_MS['1h'];
      if (cachedHtf && cachedHtf.candles.length > 0 && at && Math.floor(Date.now() / tfMs) === Math.floor(at / tfMs)) return cachedHtf;
    }
    const providerList = asset.providerPriority || CONFIG.PROVIDER_PRIORITY;
    const eligible = providerList.filter(providerName => {
      const adapter = ProviderAdapters[providerName];
      if (!adapter || !adapter.fetchOHLCV || !adapter.supports.includes(symbol)) return false;
      if (adapter.ohlcvSupported === false) return false; // v4.8.4: proveedor solo-cotizaciones en este plan
      if (adapter.requiresKey && !state.apiKeys[providerName]) return false;
      if (isProviderSymbolBlocked(providerName, symbol)) return false;
      const usage = RequestTracker.getUsage(providerName);
      if (usage.limit && usage.used >= usage.limit) { logQuotaExcluded(providerName, symbol, usage); return false; }
      return true;
    });
    if (eligible.length > 0) {
      const readyProviders = eligible.filter(p => !isProviderInCooldown(p));
      const providersToTry = readyProviders.length > 0 ? readyProviders : eligible;
      for (const providerName of providersToTry) {
        try {
          const data = await ProviderAdapters[providerName].fetchOHLCV(symbol, tf, limit);
          if (!data.isValid) throw new Error('Datos insuficientes');
          // FIX (Etapa 3, mismo hallazgo): OHLCV_STRATEGY_MIN_CANDLES=90 es el piso
          // pensado solo para el TF base 15m (bollinger_squeeze). Antes se comparaba
          // sin distinguir, así que el pedido HTF (1h, limit=60) siempre disparaba el
          // warning de "insuficiente" aunque 60 sea lo esperado y suficiente para el
          // filtro de tendencia HTF. Ahora el piso de 90 solo se evalúa cuando el
          // pedido es igual o mayor a ese límite (o sea, el TF base); para pedidos
          // más chicos (HTF) se compara contra lo efectivamente pedido (limit).
          const isBaseTFRequest = limit >= CONFIG.OHLCV_STRATEGY_MIN_CANDLES;
          const effectiveMin = isBaseTFRequest ? CONFIG.OHLCV_STRATEGY_MIN_CANDLES : limit;
          if (data.candles.length < effectiveMin) {
            // Caso real de riesgo: por debajo de esto, la estrategia que hizo este
            // pedido (bollinger_squeeze en TF base, o el filtro de tendencia HTF de
            // quien pidió HTF) no tiene suficientes velas para evaluar.
            console.warn(`OHLCV ${providerName} INSUFICIENTE para estrategias: ${symbol} ${tf} — recibió ${data.candles.length}, mínimo requerido ${effectiveMin}`);
          } else if (data.candles.length < limit) {
            // Proveedor devolvió menos velas de las pedidas (pero más que el mínimo
            // requerido): no afecta a ninguna estrategia activa.
            console.info(`OHLCV ${providerName} ${symbol} ${tf} — recibió ${data.candles.length}/${limit} (techo del proveedor, dentro de lo requerido)`);
          }
          if (!state.klineHistory[symbol]) state.klineHistory[symbol] = {};
          state.klineHistory[symbol][tf] = data;
          htfFetchedAt[htfKey] = Date.now();
          return data;
        } catch (error) {
          markProviderCooldown(providerName, error.message, symbol);
          console.warn(`OHLCV ${providerName} falló:`, error.message);
          await sleep(1500);
        }
      }
      if (state.klineHistory[symbol] && state.klineHistory[symbol][tf] && state.klineHistory[symbol][tf].candles.length > 0) {
        return state.klineHistory[symbol][tf];
      }
      throw new Error(`No se pudieron obtener velas históricas`);
    }
    if (state.klineHistory[symbol] && state.klineHistory[symbol][tf] && state.klineHistory[symbol][tf].candles.length > 0) {
      return state.klineHistory[symbol][tf];
    }
    throw new Error('No hay datos históricos disponibles');
  },
  setApiKey(provider, key) {
    state.apiKeys[provider] = key;
    if (state.persistKeys) {
      const storageKey = { twelveData: 'pt_api_twelve', finnhub: 'pt_api_finnhub', alphaVantage: 'pt_api_alpha', fmp: 'pt_api_fmp' }[provider];
      if (storageKey) localStorage.setItem(storageKey, key);
    }
  }
};
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
const BacktestEngine = {
  async fetchCandles(symbol, interval) {
    return this.fetchCandlesTwelveData(symbol, interval);
  },
  async fetchCandlesTwelveData(symbol, interval) {
    if (!state.apiKeys.twelveData) return null;
    const asset = ASSETS[symbol];
    const tfMap = { '15m': '15min', '1h': '1h' };
    const headers = { 'Authorization': `apikey ${state.apiKeys.twelveData}` };
    const url = `${CONFIG.ENDPOINTS.TWELVEDATA}/time_series?symbol=${asset.symbols.twelveData}&interval=${tfMap[interval] || '15min'}&outputsize=${CONFIG.BACKTEST.TWELVEDATA_CANDLE_LIMIT}&timezone=UTC`;
    const res = await fetchWithTimeout(url, 10000, { headers }, 'twelveData');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (data.status === 'error' || !data.values) throw new Error(data.message || 'Sin datos históricos');
    return data.values.slice().reverse().map(v => ({
      time: new Date(v.datetime).getTime(), open: parseFloat(v.open), high: parseFloat(v.high),
      low: parseFloat(v.low), close: parseFloat(v.close), volume: v.volume ? parseFloat(v.volume) : 0
    }));
  },
  // v4.8.33 (6/11): descarga paginada para el reporte de backtest. Pide `pages` paginas de `perPage` velas
  // (5000 es el maximo de Twelve Data por pedido), cada una terminando antes de donde empezo la anterior.
  // Devuelve velas en orden cronologico, sin duplicados, con el mismo priceMultiplier que el motor en vivo.
  async fetchCandlesPaged(symbol, interval, perPage, pages) {
    if (!state.apiKeys.twelveData) return null;
    const asset = ASSETS[symbol] || TREND_EXTRA_ASSETS[symbol]; // v4.8.37: BTC/ETH solo para el marco diario de tendencia
    const tfMap = { '15m': '15min', '1h': '1h', '1d': '1day' }; // v4.8.36: marco diario
    const headers = { 'Authorization': `apikey ${state.apiKeys.twelveData}` };
    const mult = asset.priceMultiplier || 1;
    const parse = str => { const x = String(str).replace(' ', 'T'); return Date.parse(x.length === 10 ? x + 'T00:00:00Z' : x + 'Z'); }; // v4.8.36: las velas diarias vienen como AAAA-MM-DD
    let all = [];
    let endDate = null;
    for (let p = 0; p < pages; p++) {
      if (isProviderInCooldown('twelveData')) throw new Error('Twelve Data en cooldown');
      let url = `${CONFIG.ENDPOINTS.TWELVEDATA}/time_series?symbol=${asset.symbols.twelveData}&interval=${tfMap[interval] || '15min'}&outputsize=${perPage}&timezone=UTC`;
      if (endDate) url += `&end_date=${encodeURIComponent(endDate)}`;
      const res = await fetchWithTimeout(url, 40000, { headers }, 'twelveData');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data.status === 'error' || !data.values || !data.values.length) {
        if (p === 0) throw new Error(data.message || 'Sin datos históricos');
        break;
      }
      all = all.concat(data.values.map(v => ({
        time: parse(v.datetime), open: parseFloat(v.open) * mult, high: parseFloat(v.high) * mult,
        low: parseFloat(v.low) * mult, close: parseFloat(v.close) * mult, volume: v.volume ? parseFloat(v.volume) : 0
      })));
      if (data.values.length < perPage) break;
      const oldest = parse(data.values[data.values.length - 1].datetime);
      endDate = new Date(oldest - 1000).toISOString().slice(0, 19).replace('T', ' ');
      await sleep(12000); // v4.8.34: 5 pedidos/min (el plan gratis permite 8/min); deja 3/min para el motor en vivo
    }
    const seen = new Set();
    return all.filter(c => isFinite(c.time) && isFinite(c.close) && !seen.has(c.time) && seen.add(c.time)).sort((a, b) => a.time - b.time);
  },
  async simulateCustom(candles, symbol, asset) {
    const cfg = CONFIG.BACKTEST;
    const events = [];
    const lastSignalIndexByStrategy = {};
    for (let i = cfg.MIN_LOOKBACK; i < candles.length - 1; i++) {
      if (i % cfg.YIELD_EVERY === 0) await sleep(0);
      const windowStart = Math.max(0, i - cfg.WINDOW_SIZE + 1);
      const window = candles.slice(windowStart, i + 1);
      let signals;
      try { signals = CustomStrategies.evaluateAll(window, symbol, asset, null); }
      catch (e) { continue; }
            const disabledForSymbol = CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol] || [];
      const filteredSignals = signals.filter(sig => {
        if (!CONFIG.ENABLED_STRATEGIES.includes(sig.strategy)) return false;
        if (disabledForSymbol.includes(sig.strategy)) return false;
        return true;
      });

      for (const sig of filteredSignals) {
        const lastIdx = lastSignalIndexByStrategy[sig.strategy] ?? -9999;
        if (i - lastIdx < cfg.COOLDOWN_CANDLES) continue;
        const entry = sig.entry, sl = sig.sl, tp1 = sig.tp1;
        const tp2 = (sig.tp2 !== undefined && sig.tp2 !== null) ? sig.tp2 : null;
        if (entry == null || sl == null || tp1 == null) continue;
        const isLong = sig.direction === 'long';
        let result = null;
        let finalTarget = tp1; // el nivel que efectivamente cierra la operación
        let tp1AlreadyHit = false;
        const horizon = Math.min(candles.length, i + 1 + cfg.MAX_HOLD_CANDLES);
        // v4.7 (Etapa 3 — consistencia con evaluateCustomSignalOutcome/checkHistoryOutcomes):
        // antes el backtest cerraba en 'win' apenas tocaba TP1, ignorando tp2 aunque la
        // estrategia lo definiera (ny_open_kill_zone, bollinger_squeeze) — sembraba stats
        // de arranque más optimistas de la cuenta pero con el R equivocado (el de TP1, no
        // el de TP2). Ahora, si hay tp2, sigue escaneando después de tocar TP1 esperando
        // TP2 o SL, igual que en producción. Si se acaba el horizonte de MAX_HOLD_CANDLES
        // con TP1 ya tocado (sin SL ni TP2), se cuenta como ganada al R de TP1 — el mismo
        // criterio que la expiración en checkHistoryOutcomes.
        for (let j = i + 1; j < horizon; j++) {
          const c = candles[j];
          const hitSL = isLong ? c.low <= sl : c.high >= sl;
          const hitTP1 = isLong ? c.high >= tp1 : c.low <= tp1;
          const hitTP2 = tp2 != null && (isLong ? c.high >= tp2 : c.low <= tp2);
          if (hitSL) { result = 'loss'; break; }
          if (tp2 != null) {
            if (hitTP2) { result = 'win'; finalTarget = tp2; break; }
            if (hitTP1) tp1AlreadyHit = true;
          } else if (hitTP1) {
            result = 'win'; finalTarget = tp1; break;
          }
        }
        if (!result && tp2 != null && tp1AlreadyHit) {
          result = 'win'; finalTarget = tp1; // se acabó el horizonte con TP1 ya tocado
        }
        if (result) {
          const risk = Math.abs(entry - sl);
          const reward = Math.abs(finalTarget - entry);
          const rMultiple = result === 'win' ? (risk > 0 ? +(reward / risk).toFixed(2) : 2) : -1;
          events.push({ index: i, strategy: sig.strategy, direction: sig.direction, result, rMultiple });
          lastSignalIndexByStrategy[sig.strategy] = i;
        }
      }
    }
    return events;
  },
  aggregateCustomStats(events) {
    const stats = {};
    events.forEach(e => {
      if (!stats[e.strategy]) stats[e.strategy] = { wins: 0, losses: 0, totalR: 0 };
      if (e.result === 'win') stats[e.strategy].wins++; else stats[e.strategy].losses++;
      stats[e.strategy].totalR += (e.rMultiple != null ? e.rMultiple : (e.result === 'win' ? 2 : -1));
    });
    Object.keys(stats).forEach(key => {
      const s = stats[key];
      const total = s.wins + s.losses;
      s.sampleSize = total;
      s.winRate = total ? +(s.wins / total).toFixed(2) : 0;
      s.totalR = +s.totalR.toFixed(2);
      s.avgR = total ? +(s.totalR / total).toFixed(2) : 0; // v4.6.1: R-multiple promedio
    });
    return stats;
  },
  async runSymbol(symbol) {
    const asset = ASSETS[symbol];
    let allCustomEvents = [];
    let candlesAnalyzed = 0;
    for (const tf of CONFIG.BACKTEST.TIMEFRAMES) {
      const twelveDataUsage = RequestTracker.getUsage('twelveData');
      if (twelveDataUsage.limit && twelveDataUsage.used >= twelveDataUsage.limit) {
        console.warn(`Backtest: cupo diario de twelveData agotado (${twelveDataUsage.used}/${twelveDataUsage.limit}), se corta ${symbol} en ${tf}`);
        break;
      }
      if (isProviderInCooldown('twelveData')) {
        console.warn(`Backtest: twelveData en cooldown, se corta ${symbol} en ${tf}`);
        break;
      }
      if (isProviderSymbolBlocked('twelveData', symbol)) {
        console.warn(`Backtest: twelveData no sirve ${symbol} (bloqueado por símbolo), se omite`);
        break;
      }
      try {
        const candles = await this.fetchCandles(symbol, tf);
        if (!candles || !candles.length) continue;
        candlesAnalyzed += candles.length;
        const customEvents = await this.simulateCustom(candles, symbol, asset);
        allCustomEvents = allCustomEvents.concat(customEvents);
      } catch (e) {
        console.warn(`Backtest: no se pudo traer historial de ${symbol} en ${tf}:`, e.message);
        markProviderCooldown('twelveData', e.message, symbol);
      }
      await sleep(6000);
    }
    if (!allCustomEvents.length) return null;
    const customStats = this.aggregateCustomStats(allCustomEvents);
    return { symbol, candlesAnalyzed, customStats };
  },
  async runAll(force = false) {
    if (state.backtestRunning) return;
    const cfg = CONFIG.BACKTEST;
    const lastRun = parseInt(localStorage.getItem('pt_backtest_last_run') || '0', 10);
    const lastAttempt = parseInt(localStorage.getItem('pt_backtest_last_attempt') || '0', 10);
    if (!force && Date.now() - lastRun < cfg.RERUN_INTERVAL_MS) { renderBacktestStatus(); return; }
    if (!force && Date.now() - lastAttempt < cfg.RETRY_INTERVAL_MS) { renderBacktestStatus(); return; }
    state.backtestRunning = true;
    localStorage.setItem('pt_backtest_last_attempt', String(Date.now()));
    renderBacktestStatus();
    const results = {};
    try {
      for (const symbol of cfg.SYMBOLS) {
        const r = await this.runSymbol(symbol);
        if (r) results[symbol] = r;
        if (isProviderInCooldown('twelveData')) {
          console.warn('Backtest: twelveData en cooldown, se corta la corrida completa');
          break;
        }
        await sleep(6000);
      }
      if (Object.keys(results).length) {
        seedStrategyStatsFromBacktest(results);
        const combinedCustomStats = {};
        Object.values(results).forEach(r => {
          Object.entries(r.customStats || {}).forEach(([key, s]) => {
            if (!combinedCustomStats[key]) combinedCustomStats[key] = { wins: 0, losses: 0 };
            combinedCustomStats[key].wins += s.wins; combinedCustomStats[key].losses += s.losses;
          });
        });
        Object.keys(combinedCustomStats).forEach(key => {
          const s = combinedCustomStats[key];
          const total = s.wins + s.losses;
          s.sampleSize = total;
          s.winRate = total ? s.wins / total : 0;
        });
        state.backtestCustomStats = combinedCustomStats;
        localStorage.setItem('pt_backtest_custom_stats', JSON.stringify(combinedCustomStats));
        localStorage.setItem('pt_backtest_last_run', String(Date.now()));
        state.backtestResults = results;
      }
    } catch (e) {
      console.warn('Backtest: error general', e);
    } finally {
      state.backtestRunning = false;
      renderBacktestStatus();
      Object.keys(ASSETS).forEach(sym => renderAutoTuneStatus(sym));
      renderAutoTuneStatus();
    }
  }
};
function renderBacktestStatus() {}
function fmt(value, decimals) {
  if (value === null || value === undefined || isNaN(value)) return '--';
  return Number(value).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
function toPips(priceA, priceB, asset) {
  if (priceA === null || priceA === undefined || priceB === null || priceB === undefined) return null;
  const pipSize = asset && asset.pipSize ? asset.pipSize : 1;
  return Math.abs(priceA - priceB) / pipSize;
}
function fmtPips(pips) {
  if (pips === null || pips === undefined || isNaN(pips)) return '--';
  return pips.toFixed(1) + ' pips';
}
function pctDiff(a, b) {
  if (a === null || a === undefined || !b) return 0;
  return ((a - b) / b) * 100;
}
function updatePriceUI(symbol, quote, asset) {
  state.livePrices = state.livePrices || {};
  state.livePrices[symbol] = {
    name: asset.name, decimals: asset.decimals, last: quote.last, change: pctDiff(quote.last, quote.open),
    bid: quote.bid || null, ask: quote.ask || null, spread: quote.spread !== undefined ? quote.spread : null,
    estimatedSpread: !!quote.estimatedSpread, timestamp: quote.timestamp, source: quote.source
  };
}
function renderTradingHoursBar() {}
function assetFeedSkeleton() { return ''; }
function renderAssetsFeedSkeleton() {}
function renderAssetHoursPill() {}
function renderMarketBanner() {}
function renderApiError(symbol, message) { if (message) console.warn(`[${symbol}] ${message}`); }
function setLoading() {}
function renderSignal(symbol, signalDisplay) { state.lastDisplay = state.lastDisplay || {}; state.lastDisplay[symbol] = signalDisplay; }

function renderCustomSignal(symbol, strategyKey, display) {
  state.lastCustomDisplay = state.lastCustomDisplay || {};
  state.lastCustomDisplay[symbol] = state.lastCustomDisplay[symbol] || {};
  state.lastCustomDisplay[symbol][strategyKey] = display || { type: 'no-signal' };
}
function renderConfidence() {}

 // NUEVO (20/9): antes, con el mercado cerrado, refreshAsset solo tocaba state.lastDisplay (que
// el panel no lee) y las tarjetas quedaban con lo último que hubiera. Ahora cada estrategia
// habilitada para el símbolo, SIN trade abierto, muestra el motivo real del bloqueo
// (pausa diaria, cierre semanal, feriado...). Un trade abierto conserva su tarjeta.
function markMarketClosedDisplays(symbol, reason) {
  const disabled = CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol] || [];
  CONFIG.ENABLED_STRATEGIES.forEach(strategyKey => {
    if (disabled.includes(strategyKey)) return;
    const open = state.activeCustomSignals[`${symbol}_${strategyKey}`];
    if (open) {
      // FIX (10/10, v4.8.16): la tarjeta de un trade abierto se conservaba SIEMPRE, aun con la
      // señal ya vencida por tiempo: el vencimiento solo se evalúa en un ciclo con datos
      // (evaluateCustomSignalOutcome / checkHistoryOutcomes) y con el mercado cerrado o fuera de
      // sesión no hay ciclos. Caso real: GBPUSD kill_zone_ny salida el viernes 15:15 (hora Argentina),
      // vence a las 4h, quedó "abierta" todo el fin de semana. Ahora, si ya pasó su plazo, se muestra
      // el cierre de mercado; la señal NO se da de baja acá: el resultado real (SL/TP/vencida) lo
      // fija checkHistoryOutcomes con las velas apenas se reanuden los datos. Vigentes: sin cambios.
      const expMs = (CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY && CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY[open.source]) || CONFIG.SIGNAL_EXPIRATION_MS;
      if (Date.now() - open.timestamp <= expMs) return;
    }
    renderCustomSignal(symbol, strategyKey, { type: 'market-closed', reason });
  });
}
function clearMarketClosedDisplays(symbol) {
  const bucket = state.lastCustomDisplay && state.lastCustomDisplay[symbol];
  if (!bucket) return;
  Object.keys(bucket).forEach(k => { if (bucket[k] && bucket[k].type === 'market-closed') bucket[k] = { type: 'no-signal' }; });
}

function pushSignalHistory(signal) {
  if (signal.type !== 'long' && signal.type !== 'short') return;
  const entry = {
    id: Date.now(), symbol: signal.symbol, name: signal.asset.name, type: signal.type,
    entry: signal.entry, sl: signal.sl, tp1: signal.tp1, tp2: signal.tp2,
    slPips: signal.slPips, tp1Pips: signal.tp1Pips, tp2Pips: signal.tp2Pips,
    decimals: signal.decimals, confidence: signal.confidence, scoreFactors: signal.scoreFactors || [], result: 'pending', timestamp: signal.timestamp,
    entryCandleTime: signal.entryCandleTime != null ? signal.entryCandleTime : null, // FIX (9/10): ver checkHistoryOutcomes
    strategyKeys: signal.strategyKeys || [], rMultiple: null, regime: signal.regime || 'unknown',
    // FIX (15/9, auditoría): antes el fallback era 'smc', mezclando en las estadísticas
    // señales viejas sin campo source (de antes de trackear por estrategia) con la
    // estrategia real 'smc'. Ahora usan su propio bucket, separable en cualquier reporte.
    source: signal.source || 'legacy_untagged',
    // NUEVO (auditoría 18/9 v2, punto A1): ver nota en resolveCustomSignal/frozen.
    provider: signal.provider || 'unknown', estimatedSpread: !!signal.estimatedSpread,
      // NUEVO (18/9, Motor de Rentabilidad V1): "no ocultar el motivo al usuario" —
    // riskWeight faltaba acá desde antes (solo vivía en frozen/push), lo agrego ahora
    // porque es necesario para ver el efecto real de probationRiskMultiplier en el
    // historial. profitabilityMode/Reason/Sample/ExpectancyR solo tienen valor real
    // cuando profitabilityMode==='probation'; en 'ok' documentan que pasó el gate.
    riskWeight: signal.riskWeight != null ? signal.riskWeight : 1,
    shadow: !!signal.shadow, // NUEVO (20/9): modo sombra (sin push, no cuenta para el Daily Risk Guard)
    profitabilityMode: signal.profitabilityMode || 'ok',
    profitabilityReason: signal.profitabilityReason || null,
    profitabilitySample: signal.profitabilitySample != null ? signal.profitabilitySample : null,
    profitabilityExpectancyR: signal.profitabilityExpectancyR != null ? signal.profitabilityExpectancyR : null
  };
  state.signalHistory.unshift(entry);
  if (state.signalHistory.length > CONFIG.HISTORY_LIMIT) state.signalHistory.pop();
  localStorage.setItem('pt_v4_signals', JSON.stringify(state.signalHistory));
}

function updatePatternStats(entry) {
  if (!entry.strategyKeys || !entry.strategyKeys.length) return;
  entry.strategyKeys.forEach(key => {
    if (!state.patternStats[key]) state.patternStats[key] = { wins: 0, losses: 0 };
    if (entry.result === 'win') state.patternStats[key].wins++;
    else if (entry.result === 'loss') state.patternStats[key].losses++;
  });
  localStorage.setItem('pt_pattern_stats', JSON.stringify(state.patternStats));
}
function updateStrategyStatsBySymbol(entry) {
  if (entry.result !== 'win' && entry.result !== 'loss') return;
  const symbol = entry.symbol, key = entry.source || 'legacy_untagged'; // FIX (15/9, auditoría): ver nota en pushSignalHistory
  if (!symbol || !key) return;
  state.strategyStatsBySymbol[symbol] = state.strategyStatsBySymbol[symbol] || {};
  if (!state.strategyStatsBySymbol[symbol][key]) {
    state.strategyStatsBySymbol[symbol][key] = { wins: 0, losses: 0, totalR: 0, avgR: 0 };
  }
  const stats = state.strategyStatsBySymbol[symbol][key];
  if (entry.result === 'win') stats.wins++;
  else stats.losses++;
  const r = entry.rMultiple != null ? entry.rMultiple : (entry.result === 'win' ? 2 : -1);
  stats.totalR = +((stats.totalR || 0) + r).toFixed(2);
  
  const totalOps = stats.wins + stats.losses;
  stats.avgR = totalOps > 0 ? +(stats.totalR / totalOps).toFixed(2) : 0; // v4.6.1: Recalcular R promedio
  
  localStorage.setItem('pt_strategy_stats_by_symbol', JSON.stringify(state.strategyStatsBySymbol));

  checkCircuitBreaker(symbol, key, entry.result);
  // (20/9) una operación en modo sombra NO alimenta el breaker agregado (cruza símbolos): sus
  // pérdidas simuladas no deben apagar la estrategia en los activos con dinero real. El breaker
  // por combinación símbolo+estrategia SÍ la cuenta (mismas reglas que una señal real).
  if (!entry.shadow) checkCircuitBreakerAggregate(key, entry.result);
  checkProbationGraduation(key);
}

// NUEVO (18/9, Motor de Rentabilidad V1): mismo criterio de entrada que
// updateStrategyStatsBySymbol (misma llamada, mismo entry) pero escribe en
// state.liveStrategyStatsBySymbol, nunca tocado por el backtest — ver nota en el
// objeto de estado. Solo cuenta 'win'/'loss' (EXPIRED y PENDING quedan afuera por el
// mismo guard que ya usa updateStrategyStatsBySymbol).
function updateLiveProfitabilityStats(entry) {
  if (entry.result !== 'win' && entry.result !== 'loss') return;
  const symbol = entry.symbol, key = entry.source || 'legacy_untagged';
  if (!symbol || !key) return;
  state.liveStrategyStatsBySymbol[symbol] = state.liveStrategyStatsBySymbol[symbol] || {};
  if (!state.liveStrategyStatsBySymbol[symbol][key]) {
    state.liveStrategyStatsBySymbol[symbol][key] = { wins: 0, losses: 0, totalR: 0, avgR: 0, recentResults: [] };
  }
  const stats = state.liveStrategyStatsBySymbol[symbol][key];
  if (entry.result === 'win') stats.wins++; else stats.losses++;
  const r = entry.rMultiple != null ? entry.rMultiple : (entry.result === 'win' ? 2 : -1);
  stats.totalR = +((stats.totalR || 0) + r).toFixed(2);
  const totalOps = stats.wins + stats.losses;
  stats.avgR = totalOps > 0 ? +(stats.totalR / totalOps).toFixed(2) : 0;
  // Más reciente primero, igual que signalHistory (unshift). Se guarda algo más que
  // recentWindow (mínimo 8) por si en el futuro se sube el número en config sin tener
  // que esperar a acumular de nuevo.
  stats.recentResults.unshift({ result: entry.result, rMultiple: r, timestamp: entry.timestamp });
  const keepWindow = Math.max((CONFIG.PROFITABILITY_ENGINE_V1 && CONFIG.PROFITABILITY_ENGINE_V1.recentWindow) || 8, 8);
  if (stats.recentResults.length > keepWindow) stats.recentResults.length = keepWindow;
  localStorage.setItem('pt_live_strategy_stats_by_symbol', JSON.stringify(state.liveStrategyStatsBySymbol));
}
function getLiveProfitabilityStats(symbol, strategyKey) {
  const bucket = state.liveStrategyStatsBySymbol[symbol] && state.liveStrategyStatsBySymbol[symbol][strategyKey];
  return bucket || { wins: 0, losses: 0, totalR: 0, avgR: 0, recentResults: [] };
}

// NUEVO v4.8.2 (21/9): siembra UNA SOLA VEZ de state.liveStrategyStatsBySymbol para los
// símbolos de CONFIG.PROFITABILITY_ENGINE_V1.seedFromClosedHistory.symbols, repitiendo
// (replay) sus operaciones reales cerradas guardadas en closed_signals:YYYY-MM-DD.
// - Fuente 100% LIVE (cierres reales por SL/TP1), nunca el backtest: no rompe la regla de
//   "no mezclar seed y live" del Motor de Rentabilidad.
// - Reemplaza (no suma) el bucket de cada combinación símbolo+estrategia habilitada: las
//   operaciones cerradas desde el 18/9 ya estaban contadas en vivo y están también en
//   closed_signals, así que el replay las reproduce sin duplicarlas.
// - Mapea keys renombradas (ny_open_kill_zone -> kill_zone_ny) con RENAMED_STRATEGY_KEYS.
// - Solo estrategias de ENABLED_STRATEGIES; el resto no interviene en ninguna decisión.
// - Idempotente: deja la marca 'pt_live_stats_seed_v1' y no vuelve a correr.
function seedLiveStatsFromClosedHistory() {
  const cfg = CONFIG.PROFITABILITY_ENGINE_V1 && CONFIG.PROFITABILITY_ENGINE_V1.seedFromClosedHistory;
  if (!cfg || !cfg.enabled) return;
  const SEED_FLAG = 'pt_live_stats_seed_v1';
  if (localStorage.getItem(SEED_FLAG)) return;
  const seedSymbols = new Set(cfg.symbols || []);
  const oldToNew = {};
  Object.entries(CONFIG.RENAMED_STRATEGY_KEYS || {}).forEach(([newKey, oldKey]) => { oldToNew[oldKey] = newKey; });
  let days;
  try { days = JSON.parse(localStorage.getItem('closed_signals_days') || '[]'); } catch (e) { days = []; }
  const entries = [];
  days.forEach(day => {
    let list;
    try { list = JSON.parse(localStorage.getItem(`closed_signals:${day}`) || '[]'); } catch (e) { list = []; }
    list.forEach(e => {
      // FIX (28/9): faltaba excluir entradas shadow (riesgo 0, simuladas) — sin este
      // filtro, un símbolo con historial mayormente shadow (GBPUSD/US500 antes del
      // 25/9) contaminaría liveStrategyStatsBySymbol con operaciones que nunca
      // arriesgaron dinero real. seedFromClosedHistory.symbols solo trae XAUUSD/EURUSD
      // hoy (nunca estuvieron en shadow), así que esto no cambia el resultado del seed
      // ya consumido — pero deja la función correcta para cualquier reseed futuro.
      if (!e || (e.result !== 'win' && e.result !== 'loss') || e.shadow || !seedSymbols.has(e.symbol)) return;
      const key = oldToNew[e.source] || e.source;
      if (!CONFIG.ENABLED_STRATEGIES.includes(key)) return;
      entries.push({ symbol: e.symbol, key, result: e.result, rMultiple: e.rMultiple, timestamp: e.timestamp || 0 });
    });
  });
  entries.sort((a, b) => a.timestamp - b.timestamp); // del más viejo al más nuevo
  const keepWindow = Math.max((CONFIG.PROFITABILITY_ENGINE_V1 && CONFIG.PROFITABILITY_ENGINE_V1.recentWindow) || 8, 8);
  const rebuilt = {};
  entries.forEach(e => {
    rebuilt[e.symbol] = rebuilt[e.symbol] || {};
    const b = rebuilt[e.symbol][e.key] = rebuilt[e.symbol][e.key] || { wins: 0, losses: 0, totalR: 0, avgR: 0, recentResults: [] };
    if (e.result === 'win') b.wins++; else b.losses++;
    const r = e.rMultiple != null ? e.rMultiple : (e.result === 'win' ? 2 : -1);
    b.totalR = +((b.totalR || 0) + r).toFixed(2);
    b.avgR = +(b.totalR / (b.wins + b.losses)).toFixed(2);
    b.recentResults.unshift({ result: e.result, rMultiple: r, timestamp: e.timestamp }); // más reciente primero
    if (b.recentResults.length > keepWindow) b.recentResults.length = keepWindow;
  });
  let combos = 0;
  Object.keys(rebuilt).forEach(sym => {
    state.liveStrategyStatsBySymbol[sym] = state.liveStrategyStatsBySymbol[sym] || {};
    Object.keys(rebuilt[sym]).forEach(key => {
      state.liveStrategyStatsBySymbol[sym][key] = rebuilt[sym][key];
      const b = rebuilt[sym][key];
      console.log(`[seed] ${sym} ${key}: ${b.wins}G/${b.losses}P, ${b.totalR}R, R prom ${b.avgR}`);
      combos++;
    });
  });
  localStorage.setItem('pt_live_strategy_stats_by_symbol', JSON.stringify(state.liveStrategyStatsBySymbol));
  localStorage.setItem(SEED_FLAG, JSON.stringify({ at: Date.now(), combos, trades: entries.length }));
  console.log(`[seed] stats LIVE sembradas desde el historial real: ${combos} combinaciones, ${entries.length} operaciones`);
}

// NUEVO (18/9, Motor de Rentabilidad V1): reglas A-E del plan de rentabilidad, en el
// mismo orden lógico salvo D (deterioro reciente), que se chequea PRIMERO a propósito —
// pedido explícito del plan: "no permitir que un historial antiguo positivo oculte un
// deterioro reciente". Eso incluye no dejar pasar a PROBATION (regla A) una combinación
// que viene con 5+ pérdidas en sus últimas 8 operaciones reales, aunque tenga muestra
// chica y confianza técnica alta.
// NUEVO v4.8.21 (13/10): historial que usa el factor "historial reciente" del puntaje de
// confianza (computeContextualScore, custom-strategies.js). Una combinación en prueba de
// reactivación (state.reactivationTesting) se saca de ahí: su historial viejo es justo el que la
// hizo apagar, y evaluateProfitability() ya lo ignora para ella (regla R, "o la prueba nunca
// arranca"). Sin esto el puntaje lo volvía a aplicar y la prueba quedaba trabada: XAUUSD
// kill_zone_ny (4G/9P, peso de muestra 0,46 => -7 puntos) salía con 58 contra el umbral de 65,
// no operaba, y sin operar la prueba seguía en 0/5 indefinidamente. No cambia ningún umbral:
// solo deja de contar contra la prueba el mismo historial que ya la dejó apagada.
function getStatsForConfidenceScore(symbol) {
  const live = state.liveStrategyStatsBySymbol && state.liveStrategyStatsBySymbol[symbol];
  if (!live) return null;
  const testing = state.reactivationTesting || {};
  const out = {};
  Object.keys(live).forEach(k => { if (!testing[`${symbol}_${k}`]) out[k] = live[k]; });
  return out;
}
function evaluateProfitability(symbol, strategyKey, confidence) {
  const cfg = CONFIG.PROFITABILITY_ENGINE_V1;
  if (!cfg || !cfg.enabled) return { decision: 'TRADE', mode: 'DISABLED', sample: null, expectancyR: null, winRate: null, recentLosses: null, reason: 'Motor de Rentabilidad deshabilitado' };
  const stats = getLiveProfitabilityStats(symbol, strategyKey);
  const sample = stats.wins + stats.losses;
  const winRate = sample > 0 ? +((stats.wins / sample) * 100).toFixed(1) : null;
  const expectancyR = sample > 0 ? stats.avgR : null;

  const recentSlice = stats.recentResults.slice(0, cfg.recentWindow);
  const recentLosses = recentSlice.filter(r => r.result === 'loss').length;
  const base = { sample, expectancyR, winRate, recentLosses };

  // S0. v4.8.30: SOMBRA POR ESTRATEGIA (CONFIG.SHADOW_MODE.strategies). Va primero a propósito:
  // la estrategia no opera con dinero real en ningún activo, y no se debe cortar su registro
  // por ninguna otra regla (sigue sumando muestra para poder re-evaluarla con datos).
  const shadowStratCfg = CONFIG.SHADOW_MODE;
  if (shadowStratCfg && shadowStratCfg.enabled && (shadowStratCfg.strategies || []).includes(strategyKey)) {
    return { decision: 'SHADOW', mode: 'SHADOW_STRATEGY', ...base,
      reason: `modo sombra por estrategia: ${strategyKey} se registra sin push ni riesgo real (${sample} operaciones LIVE hasta ahora)` };
  }

  // R. PRUEBA DE REACTIVACIÓN (v4.8.13): la combinación cumplió el cooldown del circuit breaker y
  // está juntando 5 operaciones nuevas con riesgo reducido. Su historial LIVE viejo (el que la
  // hizo apagar) no debe volver a bloquearla acá, o la prueba nunca arranca. La calidad mínima
  // sigue exigiéndose vía confianza técnica.
  if (state.reactivationTesting && state.reactivationTesting[`${symbol}_${strategyKey}`]) {
    if (confidence != null && confidence >= cfg.probationMinConfidence) {
      return { decision: 'TRADE', mode: 'REACTIVATION_TEST', ...base,
        reason: `prueba de reactivación — confianza técnica ${confidence}% >= ${cfg.probationMinConfidence}%, opera con riesgo reducido x${CONFIG.CIRCUIT_BREAKER_REACTIVATION.testRiskMultiplier}` };
    }
    return { decision: 'NO_TRADE', mode: 'REACTIVATION_TEST_LOW_CONFIDENCE', ...base,
      reason: `prueba de reactivación y confianza técnica ${confidence != null ? confidence + '%' : 'n/d'} < ${cfg.probationMinConfidence}% requerido` };
  }

  // D. Deterioro reciente
  if (cfg.recentDeteriorationEnabled !== false && recentSlice.length >= cfg.recentWindow && recentLosses >= cfg.maxRecentLosses) {
    return { decision: 'NO_TRADE', mode: 'RECENT_DETERIORATION', ...base,
      reason: `${recentLosses} de las últimas ${recentSlice.length} operaciones LIVE fueron pérdidas (umbral ${cfg.maxRecentLosses})` };
  }

  // S. MODO SOMBRA (20/9): activos nuevos (CONFIG.SHADOW_MODE.symbols) con muestra LIVE
  // insuficiente — se registran y trackean sin push ni riesgo real, para poder juntar la
  // muestra que la regla A exigiría de otro modo (círculo cerrado). Va después de D a
  // propósito: un deterioro reciente sigue cortando incluso en sombra.
  const shadowCfg = CONFIG.SHADOW_MODE;
  if (shadowCfg && shadowCfg.enabled && (shadowCfg.symbols || []).includes(symbol) && sample < cfg.minLiveSample) {
    return { decision: 'SHADOW', mode: 'SHADOW_SAMPLE', ...base,
      reason: `modo sombra: ${sample}/${cfg.minLiveSample} operaciones LIVE — se registra sin push ni riesgo real hasta juntar muestra` };
  }

  // A. Muestra LIVE insuficiente
  if (sample < cfg.minLiveSample) {
    if (confidence != null && confidence >= cfg.probationMinConfidence) {
      return { decision: 'PROBATION', mode: 'INSUFFICIENT_SAMPLE', ...base, riskMultiplier: cfg.probationRiskMultiplier,
        reason: `muestra LIVE insuficiente (${sample}/${cfg.minLiveSample}) — confianza técnica ${confidence}% >= ${cfg.probationMinConfidence}%, opera con riesgo reducido x${cfg.probationRiskMultiplier}` };
    }
    return { decision: 'NO_TRADE', mode: 'INSUFFICIENT_SAMPLE', ...base,
      reason: `muestra LIVE insuficiente (${sample}/${cfg.minLiveSample}) y confianza técnica ${confidence != null ? confidence + '%' : 'n/d'} < ${cfg.probationMinConfidence}% requerido para probation` };
  }

  // A2. v4.8.27: con menos de expectancyGateMinSample operaciones LIVE la expectancy no se juzga todavia
  // (el margen de error con 12-99 operaciones es mayor que cualquier ventaja realista): sigue en PROBATION.
  const gateSample = cfg.expectancyGateMinSample || cfg.minLiveSample;
  if (sample < gateSample) {
    if (confidence != null && confidence >= cfg.probationMinConfidence) {
      return { decision: 'PROBATION', mode: 'BELOW_EXPECTANCY_GATE', ...base, riskMultiplier: cfg.probationRiskMultiplier,
        reason: `muestra LIVE ${sample}/${gateSample} para juzgar la expectancy — confianza técnica ${confidence}% >= ${cfg.probationMinConfidence}%, opera con riesgo reducido x${cfg.probationRiskMultiplier}` };
    }
    return { decision: 'NO_TRADE', mode: 'INSUFFICIENT_SAMPLE', ...base,
      reason: `muestra LIVE ${sample}/${gateSample} para juzgar la expectancy y confianza técnica ${confidence != null ? confidence + '%' : 'n/d'} < ${cfg.probationMinConfidence}% requerido para probation` };
  }

  // B. Expectativa LIVE no positiva
  if (expectancyR <= cfg.minExpectancyR) {
    return { decision: 'NO_TRADE', mode: 'NEGATIVE_EXPECTANCY', ...base,
      reason: `expectancy LIVE ${expectancyR}R <= ${cfg.minExpectancyR}R (${sample} operaciones)` };
  }

  // C. Expectativa débil en muestra robusta
  if (sample >= cfg.robustLiveSample && expectancyR < cfg.robustMinExpectancyR) {
    return { decision: 'NO_TRADE', mode: 'WEAK_ROBUST_EXPECTANCY', ...base,
      reason: `expectancy LIVE ${expectancyR}R < ${cfg.robustMinExpectancyR}R exigido con muestra robusta (${sample} operaciones)` };
  }

  // E. TRADE
  return { decision: 'TRADE', mode: 'OK', ...base,
    reason: `expectancy LIVE ${expectancyR}R con ${sample} operaciones, sin deterioro reciente` };
}

// NUEVO (auditoría 18/9 v2): fusiona el historial de una key vieja de estrategia
// (renombrada en CONFIG.RENAMED_STRATEGY_KEYS) dentro de la key nueva, una sola vez,
// en strategyStatsBySymbol + consecutiveLosses + autoDisabledStrategies. Sin esto,
// getCircuitBreakerThreshold() nunca ve el historial real de una estrategia renombrada
// (ver nota en CONFIG.RENAMED_STRATEGY_KEYS). Idempotente: si la key vieja ya no existe
// en algún symbol (ya migrada, o nunca tuvo datos ahí), no hace nada para ese symbol.
function migrateRenamedStrategyKeys() {
  const renames = CONFIG.RENAMED_STRATEGY_KEYS || {};
  Object.entries(renames).forEach(([newKey, oldKey]) => {
    Object.keys(state.strategyStatsBySymbol || {}).forEach(symbol => {
      const bucket = state.strategyStatsBySymbol[symbol];
      const oldStats = bucket && bucket[oldKey];
      if (!oldStats) return; // ya migrada o sin datos viejos en este símbolo

      const newStats = bucket[newKey] || { wins: 0, losses: 0, totalR: 0, avgR: 0 };
      newStats.wins = (newStats.wins || 0) + (oldStats.wins || 0);
      newStats.losses = (newStats.losses || 0) + (oldStats.losses || 0);
      newStats.totalR = +(((newStats.totalR || 0) + (oldStats.totalR || 0)).toFixed(2));
      const totalOps = newStats.wins + newStats.losses;
      newStats.avgR = totalOps > 0 ? +(newStats.totalR / totalOps).toFixed(2) : 0;
      bucket[newKey] = newStats;
      delete bucket[oldKey];

      // consecutiveLosses: conserva la racha activa más relevante (la key nueva es la
      // que sigue recibiendo señales reales hoy; si la vieja tenía una racha mayor sin
      // haber sido desactivada, es la más conservadora — nos quedamos con el máximo).
      const oldCkey = `${symbol}_${oldKey}`, newCkey = `${symbol}_${newKey}`;
      if (state.consecutiveLosses[oldCkey] != null) {
        state.consecutiveLosses[newCkey] = Math.max(state.consecutiveLosses[newCkey] || 0, state.consecutiveLosses[oldCkey]);
        delete state.consecutiveLosses[oldCkey];
      }
      // Si la key vieja ya estaba auto-desactivada para este símbolo, la desactivación
      // aplica igual bajo la key nueva (es la misma estrategia, solo cambió el nombre).
      if (state.autoDisabledStrategies[oldCkey] && !state.autoDisabledStrategies[newCkey]) {
        state.autoDisabledStrategies[newCkey] = { ...state.autoDisabledStrategies[oldCkey], key: newKey };
      }
      delete state.autoDisabledStrategies[oldCkey];

      console.log(`[MIGRATE] ${symbol}: fusionadas stats de '${oldKey}' -> '${newKey}' (${oldStats.wins}W/${oldStats.losses}L, ${oldStats.totalR}R)`);
    });

    // FIX (20/9): la migración de arriba cubre strategyStatsBySymbol/consecutiveLosses/
    // autoDisabledStrategies (por símbolo+estrategia), pero nunca tocaba el breaker
    // AGREGADO (across símbolos) — confirmado con /api/state real: 'ny_open_kill_zone'
    // y 'kill_zone_ny' coexistían como keys separadas en consecutiveLossesAggregate.
    // Mismo criterio que arriba: nos quedamos con el máximo de la racha activa.
    if (state.consecutiveLossesAggregate[oldKey] != null) {
      state.consecutiveLossesAggregate[newKey] = Math.max(
        state.consecutiveLossesAggregate[newKey] || 0,
        state.consecutiveLossesAggregate[oldKey]
      );
      delete state.consecutiveLossesAggregate[oldKey];
      console.log(`[MIGRATE] aggregate: fusionada racha de '${oldKey}' -> '${newKey}'`);
    }
    if (state.autoDisabledStrategiesAggregate[oldKey] && !state.autoDisabledStrategiesAggregate[newKey]) {
      state.autoDisabledStrategiesAggregate[newKey] = { ...state.autoDisabledStrategiesAggregate[oldKey], key: newKey };
    }
    delete state.autoDisabledStrategiesAggregate[oldKey];
  });
  localStorage.setItem('pt_strategy_stats_by_symbol', JSON.stringify(state.strategyStatsBySymbol));
  localStorage.setItem('pt_consecutive_losses', JSON.stringify(state.consecutiveLosses));
  localStorage.setItem('pt_auto_disabled_strategies', JSON.stringify(state.autoDisabledStrategies));
  localStorage.setItem('pt_consecutive_losses_aggregate', JSON.stringify(state.consecutiveLossesAggregate));
  localStorage.setItem('pt_auto_disabled_strategies_aggregate', JSON.stringify(state.autoDisabledStrategiesAggregate));
}
// v4.9 (sección 14, 27/8): breaker agregado — pérdidas seguidas de una estrategia sin
// importar el símbolo. Umbral 8 (no 5, el mismo que el breaker por símbolo): con 4 activos
// en juego, una racha diluida entre todos tarda más en acumularse que una concentrada en
// uno solo, así que el umbral agregado tiene que ser más alto para no dispararse por
// varianza normal entre símbolos independientes — 8 es el doble del umbral por símbolo,
// coherente con "la mitad de las combinaciones fallando seguido" como piso razonable de
// alarma real. Apaga la estrategia en los 4 símbolos a la vez (agrega la key a
// DISABLED_STRATEGIES_BY_SYMBOL de cada uno de SYMBOLS), separado del registro del breaker
// por símbolo para poder diferenciar en el push y en autoDisabledStrategiesAggregate cuál
// disparó.
// NUEVO (18/9, auditoría completa): centraliza el efecto de "apagar la combinación
// agregada" (agregarla a DISABLED_STRATEGIES_BY_SYMBOL en los 4 símbolos, registrarla
// en autoDisabledStrategiesAggregate, avisar por push) para que lo disparen por igual
// una pérdida real en vivo (checkCircuitBreakerAggregate) y el chequeo retroactivo al
// arrancar (applyRetroactiveCircuitBreaker) — mismo patrón ya usado para el breaker
// individual (ver disableCombinationByCircuitBreaker). extra.retroactive evita el push
// cuando es solo aplicar al arrancar una regla vigente sobre estado ya conocido.
function disableAggregateByCircuitBreaker(key, streak, extra = {}) {
  if (state.autoDisabledStrategiesAggregate[key]) return; // ya estaba apagada, no repetir aviso

  Object.keys(ASSETS || {}).forEach(symbol => {
    if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol]) CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol] = [];
    if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].includes(key)) {
      CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].push(key);
    }
  });
  state.autoDisabledStrategiesAggregate[key] = { key, disabledAt: Date.now(), lossStreak: streak, ...extra };
  localStorage.setItem('pt_auto_disabled_strategies_aggregate', JSON.stringify(state.autoDisabledStrategiesAggregate));

  const tag = extra.retroactive ? ' - RETROACTIVO' : '';
  console.log(`[CIRCUIT BREAKER AGREGADO${tag}] ${key} auto-desactivada en todos los símbolos tras racha de ${streak}`);

  if (extra.retroactive) return; // aplicar regla vigente sobre estado ya conocido, sin spamear push

  const title = '🛑 Circuit breaker AGREGADO: estrategia pausada en todos los activos';
  const body = `${key} se auto-desactivó en los 4 activos tras ${streak} pérdidas seguidas repartidas entre símbolos. Revisala cuando puedas.`;
  sendPushToAll({ title, body, signal: { strategy: key, autoDisabled: true, aggregate: true } }).catch(err => console.error('Error enviando push de circuit breaker agregado:', err.message));
}
function checkCircuitBreakerAggregate(key, result) {
  if (!CONFIG.CIRCUIT_BREAKER || !CONFIG.CIRCUIT_BREAKER.enabled) return;
  if (result === 'win') {
    if (state.consecutiveLossesAggregate[key]) {
      state.consecutiveLossesAggregate[key] = 0;
      // FIX (2/10): antes el reseteo quedaba solo en memoria y un reinicio traía de vuelta la racha vieja.
      localStorage.setItem('pt_consecutive_losses_aggregate', JSON.stringify(state.consecutiveLossesAggregate));
    }
    return;
  }
  if (result !== 'loss') return;

  state.consecutiveLossesAggregate[key] = (state.consecutiveLossesAggregate[key] || 0) + 1;
  localStorage.setItem('pt_consecutive_losses_aggregate', JSON.stringify(state.consecutiveLossesAggregate));

  const threshold = CONFIG.CIRCUIT_BREAKER.consecutiveLossThresholdAggregate || (CONFIG.CIRCUIT_BREAKER.consecutiveLossThreshold * 2);
  if (state.consecutiveLossesAggregate[key] < threshold) return;
  disableAggregateByCircuitBreaker(key, state.consecutiveLossesAggregate[key]);
}

// NUEVO (16/9, plan de rentabilidad, punto 4): umbral escalonado por calidad
// histórica real de la combinación symbol+estrategia, en vez de un número fijo para
// todas. Lee state.strategyStatsBySymbol[symbol][key] (incluye seeded + operaciones
// reales en vivo, ya mezclados ahí desde antes). Sin historial o con expectancy no
// positiva -> defaultThreshold (estricto). Con historial real y expectancy positiva
// -> qualifiedThreshold (más tolerante, para no apagar una estrategia buena por una
// racha normal de varianza).
// FIX (25/9): antes leía state.strategyStatsBySymbol, que mezcla el seed histórico/
// backtest con lo real en vivo. Eso podía calificar una combinación para el umbral
// tolerante (5) usando expectancy vieja, aunque el desempeño real reciente
// (state.liveStrategyStatsBySymbol — OJO: esta fuente SÍ incluye las operaciones en modo
// sombra, a propósito, ver SHADOW_MODE; solo excluye el seed/backtest) fuera negativo.
// Ahora decide solo con datos reales en vivo — sin trades reales todavía, cae a
// defaultThreshold (mismo comportamiento conservador que antes para combos sin
// historial).
function getCircuitBreakerThreshold(symbol, key) {
  const cb = CONFIG.CIRCUIT_BREAKER;
  const stats = state.liveStrategyStatsBySymbol[symbol] && state.liveStrategyStatsBySymbol[symbol][key];
  if (stats) {
    const total = (stats.wins || 0) + (stats.losses || 0);
    const avgR = stats.avgR != null ? stats.avgR : (total > 0 ? (stats.totalR || 0) / total : 0);
    if (total >= cb.qualifiedMinSample && avgR > 0) return cb.qualifiedThreshold;
  }
  return cb.defaultThreshold;
}

// NUEVO (16/9): centraliza el efecto de "apagar la combinación" (agregarla a
// DISABLED_STRATEGIES_BY_SYMBOL, registrarla en autoDisabledStrategies, avisar por
// push) para que lo disparen por igual una pérdida real en vivo (checkCircuitBreaker),
// el seed inicial de datos históricos (seedStrategyStatsFromBacktest, ver fix del
// punto 3 del plan) y el chequeo retroactivo al arrancar (applyRetroactiveCircuitBreaker),
// sin triplicar la misma lógica. extra.seeded / extra.retroactive ajustan el mensaje y
// si corresponde mandar push (retroactive no manda, igual que el comportamiento
// original: es solo aplicar al arrancar una regla vigente sobre estado ya conocido).
function disableCombinationByCircuitBreaker(symbol, key, streak, extra = {}) {
  const ckey = `${symbol}_${key}`;
  // FIX (30/9): durante la fase de prueba de reactivación la combinación SIGUE figurando en
  // autoDisabledStrategies (con el disabledAt viejo), así que este return temprano impedía que
  // el breaker la volviera a apagar. En prueba se permite re-apagar y se actualiza disabledAt
  // (checkReactivationOutcome usa eso para cortar la prueba).
  if (state.autoDisabledStrategies[ckey] && !state.reactivationTesting[ckey]) return; // ya estaba apagada, no repetir aviso

  if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol]) CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol] = [];
  if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].includes(key)) {
    CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].push(key);
  }
  state.autoDisabledStrategies[ckey] = { symbol, key, disabledAt: Date.now(), lossStreak: streak, ...extra };
  localStorage.setItem('pt_auto_disabled_strategies', JSON.stringify(state.autoDisabledStrategies));

  const tag = extra.seeded ? ' - SEED' : (extra.retroactive ? ' - RETROACTIVO' : '');
  console.log(`[CIRCUIT BREAKER${tag}] ${ckey} auto-desactivada tras racha de ${streak}`);

  if (extra.retroactive) return; // aplicar regla vigente sobre estado ya conocido, sin spamear push

  const title = '🛑 Circuit breaker: estrategia pausada';
  const body = extra.seeded
    ? `${key} en ${symbol} arrancó pausada: su historial importado tiene ${streak} pérdidas seguidas sin ninguna ganada. Revisala cuando puedas.`
    : `${key} en ${symbol} se auto-desactivó tras ${streak} pérdidas seguidas. Revisala cuando puedas.`;
  sendPushToAll({ title, body, symbol, signal: { strategy: key, autoDisabled: true } }).catch(err => console.error('Error enviando push de circuit breaker:', err.message));
}
// v4.7: si una combinación symbol+strategy encadena su umbral vigente
// (getCircuitBreakerThreshold) de pérdidas seguidas, se apaga sola (sin esperar a que
// Soy sume tablas a mano) y avisa por push. Una ganada en el medio resetea el
// contador a 0 — es "pérdidas SEGUIDAS", no acumuladas.
function checkCircuitBreaker(symbol, key, result) {
  if (!CONFIG.CIRCUIT_BREAKER || !CONFIG.CIRCUIT_BREAKER.enabled) return;
  const ckey = `${symbol}_${key}`;
  if (result === 'win') {
    if (state.consecutiveLosses[ckey]) {
      state.consecutiveLosses[ckey] = 0;
      // FIX (2/10): antes el reseteo quedaba solo en memoria y un reinicio traía de vuelta la racha vieja.
      localStorage.setItem('pt_consecutive_losses', JSON.stringify(state.consecutiveLosses));
    }
    return;
  }
  if (result !== 'loss') return;

  state.consecutiveLosses[ckey] = (state.consecutiveLosses[ckey] || 0) + 1;
  // NUEVO (30/9): contraste con el orden cronológico real (recentResults). Si el contador
  // se desfasó (cierres procesados en otro orden, restart, seed), manda el historial.
  // Durante una fase de prueba de reactivación la racha es propia de la prueba (arranca en 0):
  // el historial en vivo todavía trae las pérdidas que la apagaron, así que no se contrasta.
  const live = state.reactivationTesting[ckey] ? null : getLiveLossStreak(symbol, key);
  if (live && !live.saturated && live.streak !== state.consecutiveLosses[ckey]) {
    console.log(`[CIRCUIT BREAKER] ${ckey}: contador de racha desfasado (${state.consecutiveLosses[ckey]}), el historial real indica ${live.streak} — se corrige`);
    state.consecutiveLosses[ckey] = live.streak;
  } else if (live && live.saturated && live.streak > state.consecutiveLosses[ckey]) {
    state.consecutiveLosses[ckey] = live.streak;
  }
  localStorage.setItem('pt_consecutive_losses', JSON.stringify(state.consecutiveLosses));

  const threshold = getCircuitBreakerThreshold(symbol, key);
  if (state.consecutiveLosses[ckey] < threshold) return;
  disableCombinationByCircuitBreaker(symbol, key, state.consecutiveLosses[ckey]);
}
// NUEVO (30/9): racha de pérdidas EN VIVO de una combinación, leída de recentResults (más
// reciente primero, guardado en orden cronológico). saturated=true significa que TODA la
// ventana guardada son pérdidas: la racha real puede ser mayor y no se puede acotar.
function getLiveLossStreak(symbol, key) {
  const b = state.liveStrategyStatsBySymbol[symbol] && state.liveStrategyStatsBySymbol[symbol][key];
  if (!b || !Array.isArray(b.recentResults) || !b.recentResults.length) return null;
  let n = 0;
  for (const r of b.recentResults) { if (r.result === 'loss') n++; else break; }
  return { streak: n, saturated: n === b.recentResults.length };
}
// NUEVO (30/9): una combinación solo es candidata a reactivación si todavía puede operar.
function isCombinationOperable(symbol, key) {
  if (!ASSETS || !ASSETS[symbol]) return false;                              // símbolo retirado
  if (!CONFIG.ENABLED_STRATEGIES.includes(key)) return false;                // estrategia eliminada/apagada
  if (state.autoDisabledStrategiesAggregate && state.autoDisabledStrategiesAggregate[key]) return false; // breaker agregado
  return true;
}
// NUEVO (27/9, reactivación inteligente): corre 1 vez por ciclo completo (ver
// refreshAllData). Para cada combinación en autoDisabledStrategies que todavía no
// está en reactivationTesting, si ya pasó cooldownMs desde disabledAt, sale de
// DISABLED_STRATEGIES_BY_SYMBOL (vuelve a generar señales) y arranca su fase de
// prueba. No toca autoDisabledStrategiesAggregate (breaker agregado) ni nada puesto
// a mano por Soy en DISABLED_STRATEGIES_BY_SYMBOL — ver nota en el config.
function checkReactivationEligibility() {
  const cfg = CONFIG.CIRCUIT_BREAKER_REACTIVATION;
  if (!cfg || !cfg.enabled) return;
  const now = Date.now();
  Object.entries(state.autoDisabledStrategies).forEach(([ckey, info]) => {
    if (!isCombinationOperable(info.symbol, info.key)) return; // FIX (30/9): símbolo retirado, estrategia fuera de ENABLED o breaker agregado
    const testing = state.reactivationTesting[ckey];
    if (testing) {
      // FIX (30/9): idempotente. Si el breaker la volvió a apagar durante la prueba
      // (disabledAt posterior al inicio) se respeta; si no, se garantiza que siga habilitada
      // (un redeploy re-aplicaba el apagado y la prueba quedaba trabada en 0 operaciones).
      if (info.disabledAt >= testing.startedAt) return;
      const dl = CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[info.symbol] || [];
      const di = dl.indexOf(info.key);
      if (di !== -1) { dl.splice(di, 1); console.log(`[REACTIVACIÓN] ${ckey}: seguía apagada pese a estar en prueba — se vuelve a habilitar`); }
      return;
    }
    if (now - info.disabledAt < cfg.cooldownMs) return; // cooldown no cumplido
    const disabledForSymbol = CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[info.symbol] || [];
    const idx = disabledForSymbol.indexOf(info.key);
    if (idx !== -1) disabledForSymbol.splice(idx, 1);
    state.consecutiveLosses[ckey] = 0; // FIX (30/9): la prueba arranca sin la racha que la apagó (como decía el header v4.8.9)
    localStorage.setItem('pt_consecutive_losses', JSON.stringify(state.consecutiveLosses));
    state.reactivationTesting[ckey] = { symbol: info.symbol, key: info.key, startedAt: now, wins: 0, losses: 0, totalR: 0 };
    localStorage.setItem('pt_reactivation_testing', JSON.stringify(state.reactivationTesting));
    console.log(`[REACTIVACIÓN] ${ckey}: cooldown cumplido (${Math.round((now - info.disabledAt) / 86400000)} días) — entra en fase de prueba (${cfg.testSampleSize} operaciones, riesgo x${cfg.testRiskMultiplier}, sin push)`);
    addLog('reactivation', `${info.key} entra en fase de prueba tras cooldown de circuit breaker`, info.symbol);
  });
}
// NUEVO (27/9, reactivación inteligente): se llama junto al resto de updates de
// resultado (mismo forEach que updateStrategyStatsBySymbol/updateLiveProfitabilityStats,
// ver checkHistoryOutcomes) para cualquier combinación en state.reactivationTesting.
// Corre DESPUÉS de updateStrategyStatsBySymbol (que ya llamó a checkCircuitBreaker):
// si esta misma pérdida volvió a apagar la combinación, la prueba se corta acá sin
// esperar a juntar testSampleSize completo — "fail fast".
function checkReactivationOutcome(entry) {
  if (entry.result !== 'win' && entry.result !== 'loss') return;
  const symbol = entry.symbol, key = entry.source || 'legacy_untagged';
  const ckey = `${symbol}_${key}`;
  const test = state.reactivationTesting[ckey];
  if (!test) return;

  if (state.autoDisabledStrategies[ckey] && state.autoDisabledStrategies[ckey].disabledAt >= test.startedAt) {
    delete state.reactivationTesting[ckey];
    localStorage.setItem('pt_reactivation_testing', JSON.stringify(state.reactivationTesting));
    console.log(`[REACTIVACIÓN] ${ckey}: el circuit breaker la volvió a apagar durante la prueba (${test.wins}G/${test.losses}P) — cooldown reinicia`);
    return;
  }

  if (entry.result === 'win') test.wins++; else test.losses++;
  const r = entry.rMultiple != null ? entry.rMultiple : (entry.result === 'win' ? 2 : -1);
  test.totalR = +((test.totalR || 0) + r).toFixed(2);
  const sample = test.wins + test.losses;

  const cfg = CONFIG.CIRCUIT_BREAKER_REACTIVATION;
  if (sample < cfg.testSampleSize) {
    localStorage.setItem('pt_reactivation_testing', JSON.stringify(state.reactivationTesting));
    return;
  }

  if (test.totalR > 0) {
    delete state.reactivationTesting[ckey];
    delete state.autoDisabledStrategies[ckey];
    state.consecutiveLosses[ckey] = 0;
    localStorage.setItem('pt_auto_disabled_strategies', JSON.stringify(state.autoDisabledStrategies));
    localStorage.setItem('pt_consecutive_losses', JSON.stringify(state.consecutiveLosses));
    localStorage.setItem('pt_reactivation_testing', JSON.stringify(state.reactivationTesting));
    console.log(`[REACTIVACIÓN] ${ckey} graduada tras ${sample} operaciones de prueba (${test.totalR}R) — reactivación completa, riesgo normal`);
    sendPushToAll({
      title: '🔄 Estrategia reactivada',
      body: `${key} en ${symbol} pasó la fase de prueba (${sample} operaciones, ${test.totalR > 0 ? '+' : ''}${test.totalR}R) — vuelve a operar con tamaño normal.`,
      signal: { strategy: key, symbol, reactivated: true }
    }).catch(err => console.error('Error enviando push de reactivación:', err.message));
  } else {
    delete state.reactivationTesting[ckey];
    if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol]) CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol] = [];
    if (!CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].includes(key)) {
      CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol].push(key);
    }
    state.autoDisabledStrategies[ckey] = { symbol, key, disabledAt: Date.now(), lossStreak: state.consecutiveLosses[ckey] || 0, reactivationFailed: true };
    localStorage.setItem('pt_auto_disabled_strategies', JSON.stringify(state.autoDisabledStrategies));
    localStorage.setItem('pt_reactivation_testing', JSON.stringify(state.reactivationTesting));
    console.log(`[REACTIVACIÓN] ${ckey} no pasó la prueba (${sample} operaciones, ${test.totalR}R) — vuelve a apagarse, cooldown reinicia`);
  }
}
function seedStrategyStatsFromBacktest(resultsBySymbol) {
  Object.entries(resultsBySymbol).forEach(([symbol, r]) => {
    state.strategyStatsBySymbol[symbol] = state.strategyStatsBySymbol[symbol] || {};
    Object.entries(r.customStats || {}).forEach(([key, s]) => {
      if (!state.strategyStatsBySymbol[symbol][key]) {
        const totalR = s.totalR != null ? s.totalR : (s.wins * 2 - s.losses);
        const totalOps = s.wins + s.losses;
        state.strategyStatsBySymbol[symbol][key] = { 
          wins: s.wins, 
          losses: s.losses, 
          totalR, 
          avgR: totalOps > 0 ? +(totalR / totalOps).toFixed(2) : 0, // v4.6.1
          seeded: true 
        };
        // FIX (16/9, plan de rentabilidad, punto 3): un combo seeded con 0 ganadas y
        // N perdidas tiene una racha de pérdidas consecutivas conocida con certeza
        // (=N, no hay ninguna ganada en el medio que la corte), aunque no tengamos el
        // orden cronológico real de cada operación importada. Antes esto nunca tocaba
        // consecutiveLosses ni pasaba por el Circuit Breaker — quedaba corriendo en
        // vivo con 0% winrate real hasta que Soy lo notara a mano (caso real
        // detectado en el respaldo del 16/9: session_false_breakout en EURUSD,
        // 0G/6P). Con wins>0 no se puede saber el orden real de lo importado, así que
        // esos combos se dejan sin tocar acá — igual quedan protegidos por el
        // circuit breaker normal desde la primera pérdida real en vivo.
        if (CONFIG.CIRCUIT_BREAKER && CONFIG.CIRCUIT_BREAKER.enabled && s.wins === 0 && s.losses > 0) {
          const ckey = `${symbol}_${key}`;
          state.consecutiveLosses[ckey] = s.losses;
          const threshold = getCircuitBreakerThreshold(symbol, key);
          if (s.losses >= threshold) disableCombinationByCircuitBreaker(symbol, key, s.losses, { seeded: true });
        }
      }
    });
  });
  localStorage.setItem('pt_strategy_stats_by_symbol', JSON.stringify(state.strategyStatsBySymbol));
  localStorage.setItem('pt_consecutive_losses', JSON.stringify(state.consecutiveLosses));
}
// NUEVO (16/9, plan de rentabilidad, punto 5): si key está en
// CONFIG.PROBATION_STRATEGIES y todavía no se graduó, revisa si ya juntó
// CONFIG.PROBATION.minSampleToGraduate señales resueltas (sumadas entre los 4
// símbolos) con R neto positivo. Si es así, se marca como graduada (deja de estar
// silenciada en resolveCustomSignal) y se avisa una sola vez por push.
function checkProbationGraduation(key) {
  if (!CONFIG.PROBATION_STRATEGIES.includes(key)) return;
  if (state.probationGraduated[key]) return;
  let totalWins = 0, totalLosses = 0, totalR = 0;
  Object.values(state.strategyStatsBySymbol).forEach(bySymbol => {
    const s = bySymbol[key];
    if (s) { totalWins += s.wins || 0; totalLosses += s.losses || 0; totalR += s.totalR || 0; }
  });
  const total = totalWins + totalLosses;
  if (total < CONFIG.PROBATION.minSampleToGraduate) return;
  if (totalR <= 0) return; // ya tiene muestra pero expectancy todavía no es positiva, sigue en probation

  state.probationGraduated[key] = true;
  localStorage.setItem('pt_probation_graduated', JSON.stringify(state.probationGraduated));
  console.log(`[PROBATION] ${key} graduada tras ${total} señales resueltas (${totalR.toFixed(2)}R) — vuelve a notificar por push`);
  sendPushToAll({
    title: '✅ Estrategia graduada de probation',
    body: `${key} acumuló ${total} señales resueltas entre los 4 activos con expectancy positiva (${totalR.toFixed(2)}R) — ya manda notificaciones push normales.`,
    signal: { strategy: key, probationGraduated: true }
  }).catch(err => console.error('Error enviando push de graduación de probation:', err.message));
}
function reconcileStaleActiveCustomSignals(symbol) {
  // FIX (sesión hoy, complemento al de arriba): las 3 tarjetas encontradas
  // realmente rotas en producción (EURUSD bollinger_squeeze, XAUUSD
  // ema_cross_scalping, BTCUSD bollinger_squeeze) ya tienen result:"loss" en
  // signalHistory desde antes de este fix — checkHistoryOutcomes() nunca las
  // vuelve a mirar porque solo procesa entradas con result:"pending". Sin esta
  // pasada aparte quedarían rotas para siempre aunque el fix de arriba ya
  // funcione para los próximos cierres. Barre activeCustomSignals del symbol y
  // lo cruza contra CUALQUIER entrada ya resuelta de history (no solo pending),
  // usando el mismo criterio de match (symbol+strategyKey+timestamp exacto).
  Object.keys(state.activeCustomSignals).forEach(liveKey => {
    if (!liveKey.startsWith(symbol + '_')) return;
    const active = state.activeCustomSignals[liveKey];
    if (!active) return;
    const resolved = state.signalHistory.find(h =>
      h.symbol === symbol && h.timestamp === active.timestamp &&
      h.strategyKeys && h.strategyKeys[0] === active.strategyKeys[0] &&
      h.result !== 'pending'
    );
    if (resolved) {
      delete state.activeCustomSignals[liveKey];
      try { localStorage.setItem('pt_active_custom_signals', JSON.stringify(state.activeCustomSignals)); } catch (e) {}
      state.pendingCustomDisplayReset = state.pendingCustomDisplayReset || {};
      state.pendingCustomDisplayReset[liveKey] = true;
    }
  });
}
function checkHistoryOutcomes(symbol, currentPrice, candles) {
  reconcileStaleActiveCustomSignals(symbol);
  let changed = false;
  const resolvedEntries = [];
  // NUEVO (30/8): ver TP_CONFIRMATION_BUFFER_PIPS_BY_SYMBOL en CONFIG — exige que
  // el precio vaya este tanto más allá de TP1/TP2 antes de confirmar el toque,
  // para amortiguar diferencias de mecha entre el feed de datos y el broker real
  // del usuario (Exness). No toca la lógica de SL: el objetivo es reducir falsos
  // "win", no ocultar pérdidas reales.
  const asset = ASSETS[symbol];
  const pipSize = (asset && asset.pipSize) || 1;
  const bufferPips = (CONFIG.TP_CONFIRMATION_BUFFER_PIPS_BY_SYMBOL && CONFIG.TP_CONFIRMATION_BUFFER_PIPS_BY_SYMBOL[symbol]) || 0;
  const tpBuffer = bufferPips * pipSize;
  state.signalHistory.forEach(h => {
    if (h.symbol !== symbol || h.result !== 'pending') return;
    const isLong = h.type === 'long';
    const hasTp2 = h.tp2 != null;
    const rTP1 = (h.tp1Pips && h.slPips) ? +(h.tp1Pips / h.slPips).toFixed(2) : 2;
    const rTP2 = (hasTp2 && h.tp2Pips && h.slPips) ? +(h.tp2Pips / h.slPips).toFixed(2) : null;
    const tp1Level = isLong ? h.tp1 + tpBuffer : h.tp1 - tpBuffer;
    const tp2Level = hasTp2 ? (isLong ? h.tp2 + tpBuffer : h.tp2 - tpBuffer) : null;
    let outcome = null;
    let rHit = rTP1;
    let tp1AlreadyHit = false;
    let beStopped = false; // v4.8.24: despues de TP1 el precio volvio a la entrada (SL a breakeven habria saltado)
    // FIX (9/10, auditoría de rentabilidad): antes se descartaban todas las velas con
    // apertura anterior a h.timestamp (momento en que el motor detecta la señal, unos
    // minutos DESPUÉS del cierre de la vela de entrada). Eso dejaba afuera la primera
    // vela posterior a la entrada: un SL o TP tocado ahí no se registraba (sesgo
    // optimista, sobre todo con stops cortos). La entrada se asume al cierre de la vela
    // que disparó la señal (entry = last.close), así que se controla desde la vela
    // siguiente. Señales viejas sin entryCandleTime mantienen el criterio anterior.
    // v4.8.20 (11/10): tope de vencimiento. Antes se miraban TODAS las velas posteriores a la
    // entrada, aun las que ocurrieron después de vencida la señal (caso típico: señal del
    // viernes con mercado cerrado el fin de semana, que se resuelve el lunes con velas del lunes).
    // Un SL/TP tocado después del plazo se contaba como resultado real. Ahora solo cuentan las
    // velas dentro de la ventana de vida de la señal (timestamp + vencimiento).
    const expirationMs = (CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY && CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY[h.source]) || CONFIG.SIGNAL_EXPIRATION_MS;
    const pastExpiry = (Date.now() - h.timestamp) > expirationMs;
    const expiryCutoff = h.timestamp + expirationMs;
    const relevantCandles = (candles || []).filter(c =>
      (h.entryCandleTime != null ? c.time > h.entryCandleTime : c.time >= h.timestamp) && c.time <= expiryCutoff);
    // v4.7 (Etapa 3 — auditoría de cierre de operaciones): antes esta función
    // cerraba en 'win' apenas la vela tocaba TP1, sin mirar h.tp2 para nada —
    // h.tp2/h.tp2Pips se guardaban en el historial pero no se usaban acá. Para
    // estrategias con TP2 real (ny_open_kill_zone, bollinger_squeeze) ahora se
    // sigue escaneando vela por vela después de tocar TP1: si el precio llega a
    // TP2 antes que al SL, gana con el R de TP2 (no el de TP1). Si el SL llega
    // primero (haya pasado o no por TP1 antes), se registra pérdida -1R — el
    // motor no simula mover el stop a breakeven tras TP1, así que no se inventa
    // ese comportamiento acá. TP1 solo queda registrado como marca informativa
    // (tp1AlreadyHit) para el caso de expiración con TP1 ya tocado (ver abajo).
    // NUEVO (10/10, diagnóstico de rentabilidad — solo medición, no cambia ningún resultado):
    // mfeR = cuánto llegó a moverse el precio A FAVOR (en múltiplos de R) antes del cierre;
    // maeR = cuánto en contra. closeCandleTime = vela en la que se tocó SL/TP. Sirve para saber
    // si las perdedoras iban ganando antes de tocar el SL y cuánto tarda cada operación.
    const riskDist = Math.abs(h.entry - h.sl) || 0;
    let mfeR = 0, maeR = 0, closeCandleTime = null;
    if (relevantCandles.length) {
      for (const c of relevantCandles) {
        const hitSL = isLong ? c.low <= h.sl : c.high >= h.sl;
        const hitTP1 = isLong ? c.high >= tp1Level : c.low <= tp1Level;
        const hitTP2 = hasTp2 && (isLong ? c.high >= tp2Level : c.low <= tp2Level);
        if (riskDist > 0) {
          const fav = (isLong ? c.high - h.entry : h.entry - c.low) / riskDist;
          // en la vela del SL no se sabe el orden high/low: no se suma al MFE (criterio conservador)
          if (!hitSL && fav > mfeR) mfeR = fav;
          const against = (isLong ? h.entry - c.low : c.high - h.entry) / riskDist;
          if (against > maeR) maeR = against;
        }
        // v4.8.24: velas POSTERIORES a la que toco TP1: si vuelve a la entrada, el SL a breakeven salta
        // (conservador: si en la misma vela toca la entrada y TP2, se asume la entrada primero).
        const hitEntry = isLong ? c.low <= h.entry : c.high >= h.entry;
        if (tp1AlreadyHit && !beStopped && hitEntry) beStopped = true;
        if (hitSL) { outcome = 'loss'; rHit = -1; closeCandleTime = c.time; break; }
        if (hasTp2) {
          if (hitTP2) { outcome = 'win'; rHit = rTP2; tp1AlreadyHit = true; closeCandleTime = c.time; break; }
          if (hitTP1) {
            // v4.8.24: en la propia vela de TP1, si tambien toco la entrada se asume que fue DESPUES (conservador)
            if (!tp1AlreadyHit && hitEntry) beStopped = true;
            tp1AlreadyHit = true; // sigue pendiente, esperando TP2 o SL
          }
        } else if (hitTP1) {
          outcome = 'win'; rHit = rTP1; closeCandleTime = c.time; break;
        }
      }
    }
    // v4.8.20: si la señal ya venció, el precio de AHORA no cuenta (puede ser de días después).
    if (!outcome && !pastExpiry) {
      if (isLong && currentPrice <= h.sl) { outcome = 'loss'; rHit = -1; }
      else if (!isLong && currentPrice >= h.sl) { outcome = 'loss'; rHit = -1; }
      else if (hasTp2) {
        if (isLong && currentPrice >= tp2Level) { outcome = 'win'; rHit = rTP2; }
        else if (!isLong && currentPrice <= tp2Level) { outcome = 'win'; rHit = rTP2; }
        else if (isLong && currentPrice >= tp1Level) { tp1AlreadyHit = true; }
        else if (!isLong && currentPrice <= tp1Level) { tp1AlreadyHit = true; }
      } else {
        if (isLong && currentPrice >= tp1Level) { outcome = 'win'; rHit = rTP1; }
        else if (!isLong && currentPrice <= tp1Level) { outcome = 'win'; rHit = rTP1; }
      }
    }
    let expiryMarked = false, expiryMarkPrice = null;
    if (!outcome && pastExpiry) {
      // Si expiró habiendo tocado TP1 en el camino (pero nunca SL ni TP2), se
      // registra como ganada al R real de TP1 en vez de 'expired'/0R — el precio
      // sí llegó a un objetivo real antes de que se acabara el tiempo.
      if (hasTp2 && tp1AlreadyHit) { outcome = 'win'; rHit = rTP1; }
      else {
        outcome = 'expired'; rHit = 0;
        // v4.8.20 (11/10): una vencida ya no vale 0R fijo. Se valúa "a mercado" con el cierre de la
        // última vela dentro de la ventana de vida de la señal: lo que habrías ganado o perdido si
        // cerrabas la operación al vencer. Sigue siendo 'expired' (NO entra en winrate, expectancy
        // ni circuit breaker: esas cuentas no cambian); solo se guarda el R real para medirlo.
        const lastC = relevantCandles.length ? relevantCandles[relevantCandles.length - 1] : null;
        if (lastC && riskDist > 0 && lastC.close != null) {
          const rawR = (isLong ? lastC.close - h.entry : h.entry - lastC.close) / riskDist;
          rHit = +Math.max(-1, Math.min(rTP1, rawR)).toFixed(2);
          expiryMarked = true; expiryMarkPrice = lastC.close;
        }
      }
    }
    if (!outcome) ExitAssist.checkExhaustion(h, relevantCandles, state); // v4.8.26: aviso, no cierra nada
    if (outcome) {
      // NUEVO (Etapa 3 real, Punto 6 — spread/comisión): rHit hasta acá es el R "en
      // limpio" (solo distancia de precio). Se descuenta el costo estimado de spread
      // en unidades R (spreadPips / h.slPips = cuánto vale el spread relativo al
      // riesgo de ESA operación puntual — no es el mismo % en todas, depende de qué
      // tan ajustado estaba el SL). Se guarda también el bruto (grossRMultiple) sin
      // tocar, por si en algún momento se quiere comparar "en limpio" vs. real.
      const spreadPips = CONFIG.ESTIMATED_SPREAD_PIPS_BY_SYMBOL[symbol] || 0;
      const spreadCostR = h.slPips ? spreadPips / h.slPips : 0;
      h.result = outcome; h.grossRMultiple = rHit; h.rMultiple = +(rHit - spreadCostR).toFixed(2); changed = true; resolvedEntries.push(h);
      // v4.8.20 (11/10): doble cuenta TP1 / TP2. rMultiple (arriba) es lo que la app registra: paga TP2
      // cuando la estrategia lo define. rIfTP1 es lo que habría dado la MISMA operación si hubieras
      // cerrado todo en TP1: si el precio tocó TP1 antes de cerrar, vale el R de TP1 (aunque después
      // volviera al SL); si no lo tocó, vale lo mismo que ya está registrado. Solo medición.
      const tp1Touched = tp1AlreadyHit || outcome === 'win';
      const grossIfTP1 = tp1Touched ? rTP1 : rHit;
      h.tp1Touched = tp1Touched; h.rTP1 = rTP1; h.rTP2 = rTP2;
      h.rIfTP1 = +(grossIfTP1 - spreadCostR).toFixed(2);
      // v4.8.24 (23/10): tercera cuenta, "mitad en TP1 + SL a entrada para el resto". Solo medicion.
      // Sin TP1 tocado vale lo mismo que lo registrado. Con TP1 tocado: 50% cobra rTP1 y el otro 50%
      // sale en TP2 (si llego antes de volver a la entrada), en 0R (si el precio volvio a la entrada o
      // si perdio, porque para perder tuvo que cruzar la entrada), o en rTP1 (vencio con TP1 tocado,
      // igual que el criterio ya registrado). Sin TP2 definido no hay segundo objetivo: cierra todo en TP1.
      let grossHalf;
      if (!tp1Touched) grossHalf = rHit;
      else if (!hasTp2) grossHalf = rTP1;
      else {
        let rest;
        if (beStopped || outcome === 'loss') rest = 0;
        else rest = rHit; // win en TP2 -> rTP2; win por vencimiento con TP1 tocado -> rTP1
        grossHalf = 0.5 * rTP1 + 0.5 * rest;
      }
      h.rHalfTP1 = +(grossHalf - spreadCostR).toFixed(2);
      h.beStopped = !!(tp1Touched && hasTp2 && (beStopped || outcome === 'loss'));
      if (outcome === 'expired') { h.expiryMarked = expiryMarked; h.expiryMarkPrice = expiryMarkPrice; }
      h.closedAt = Date.now(); h.closeCandleTime = closeCandleTime; h.mfeR = +mfeR.toFixed(2); h.maeR = +maeR.toFixed(2);
      // v4.8.25 (24/10): cuarta cuenta, "todo en +1R". Si el precio llego a +1R a favor antes del cierre, vale +1R
      // (menos spread); si no, vale lo mismo que ya esta registrado. mfeR no suma la vela del SL. Solo medicion.
      h.rIf1R = +((mfeR >= 1 ? 1 : rHit) - spreadCostR).toFixed(2);
      // v4.8.26 (27/10): quinta cuenta, break-even + trailing (solo medicion, ver exit-assist.js).
      ExitAssist.annotateClosed(h, relevantCandles, { isLong, riskDist, hasTp2, tp1Level, tp2Level, rTP1, rTP2, rHit, spreadCostR, closeCandleTime });
      // FIX (30/8): esta función resuelve el historial mirando la mecha (high/low)
      // de las velas del proveedor de datos, pero el widget en vivo
      // (activeCustomSignals / evaluateCustomSignalOutcome) solo mira quote.last
      // (el tick actual) y nunca se enteraba de esta resolución. Resultado real
      // detectado: una señal quedaba "win" en signalHistory mientras el widget en
      // vivo la seguía mostrando "abierta, sin tocar TP1" — dos estados
      // contradictorios para el mismo id. Se sincroniza acá: si hay una entrada
      // activa para este symbol+estrategia con el mismo timestamp (mismo id de
      // señal), se da de baja también del tracker en vivo.
      if (h.strategyKeys && h.strategyKeys[0]) {
        const liveKey = `${h.symbol}_${h.strategyKeys[0]}`;
        const activeEntry = state.activeCustomSignals[liveKey];
        if (activeEntry && activeEntry.timestamp === h.timestamp) {
          delete state.activeCustomSignals[liveKey];
          try { localStorage.setItem('pt_active_custom_signals', JSON.stringify(state.activeCustomSignals)); } catch (e) {}
       // FIX (sesión hoy): faltaba esta línea. Sin ella, activeCustomSignals
          // quedaba limpio pero state.lastCustomDisplay (lo que expone /api/state
          // como customSignals, la tarjeta en pantalla) nunca se enteraba del
          // cierre — evaluateCustomSignalOutcome() sí marca pendingCustomDisplayReset
          // cuando cierra por tick en vivo, pero este otro camino (cierre detectado
          // acá, por mecha de vela, vía checkHistoryOutcomes) no lo hacía. Resultado
          // confirmado con /api/state real: 3 tarjetas (EURUSD bollinger_squeeze,
          // XAUUSD ema_cross_scalping, BTCUSD bollinger_squeeze) con result:"loss"
          // en history pero seguían "abiertas" en pantalla indefinidamente, porque
          // al salir de activeCustomSignals el loop de refreshActiveCustomSignalsDisplay
  state.pendingCustomDisplayReset = state.pendingCustomDisplayReset || {};
          state.pendingCustomDisplayReset[liveKey] = true;
        }
      }
    }
  });
  if (changed) {
    localStorage.setItem('pt_v4_signals', JSON.stringify(state.signalHistory));
    // FIX (30/9): signalHistory va de la más nueva a la más vieja, así que con 2+ cierres en
    // el mismo ciclo las rachas y recentResults se armaban al revés. Se procesa de la más
    // vieja a la más nueva. updateLiveProfitabilityStats() va primero para que
    // checkCircuitBreaker() (dentro de updateStrategyStatsBySymbol) ya vea el resultado nuevo.
    resolvedEntries.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    resolvedEntries.forEach(entry => { updatePatternStats(entry); updateLiveProfitabilityStats(entry); updateStrategyStatsBySymbol(entry); checkReactivationOutcome(entry); appendClosedSignal(entry); });
    runAutoTune(symbol);
  }
}
function runAutoTuneForKey(key, closedEntries) {
  const cfg = CONFIG.AUTO_TUNE;
  if (!state.autoTuneStats[key]) state.autoTuneStats[key] = { sampleSize: 0, lastWinRate: null, lastExpectancy: null };
  const stats = state.autoTuneStats[key];
  stats.sampleSize = closedEntries.length;
  if (closedEntries.length < cfg.minSampleSize) return;
  const recent = closedEntries.slice(0, cfg.windowSize);
  const wins = recent.filter(h => h.result === 'win').length;
  const winRate = wins / recent.length;
  const rawExpectancy = recent.reduce((sum, h) => sum + (h.rMultiple != null ? h.rMultiple : (h.result === 'win' ? 2 : -1)), 0) / recent.length;
  const shrinkageK = 15;
  const confidenceWeight = recent.length / (recent.length + shrinkageK);
  const expectancy = confidenceWeight * rawExpectancy;
  stats.lastWinRate = winRate; stats.lastExpectancy = expectancy; stats.rawExpectancy = +rawExpectancy.toFixed(2); stats.confidenceWeight = +confidenceWeight.toFixed(2);
  const currentThreshold = state.autoConfidenceThreshold[key] || CONFIG.CONFIDENCE_THRESHOLD;
  let newThreshold = currentThreshold;
  // FIX (09/9): antes se comparaba `expectancy` (rawExpectancy encogido por
  // confidenceWeight) contra targetExpectancyLow/High. Con confidenceWeight
  // ~0.46 en la muestra típica, alcanzar targetExpectancyLow=0.35 exigía un
  // rawExpectancy real de ~0.76R -> el umbral casi nunca podía bajar y subía
  // en casi todos los ciclos (ratchet unidireccional hacia maxThreshold).
  // Ahora se decide con rawExpectancy directo; confidenceWeight solo gatea
  // si hay muestra suficiente para confiar en la decisión (>=0.3, ~7+ trades
  // con shrinkageK=15). `expectancy` se sigue guardando en stats solo a fines
  // de diagnóstico/UI, ya no participa de la decisión.
  if (confidenceWeight >= 0.3) {
    if (rawExpectancy < cfg.targetExpectancyLow) newThreshold = Math.min(cfg.maxThreshold, currentThreshold + cfg.step);
    else if (rawExpectancy > cfg.targetExpectancyHigh) newThreshold = Math.max(cfg.minThreshold, currentThreshold - cfg.step);
  }
  if (newThreshold !== currentThreshold) state.autoConfidenceThreshold[key] = newThreshold;
}
// FIX (11/9): antes runAutoTune calculaba un único umbral por símbolo, mezclando
// el historial cerrado de TODAS las estrategias de ese símbolo en una sola
// expectancy. Efecto real detectado con datos de producción: ny_open_kill_zone
// en BTCUSD (+11.17R, la mejor combinación de toda la app) compartía el mismo
// umbral adaptativo que pivots_breakout_reversal en BTCUSD (-4.29R, ya
// desactivada por Circuit Breaker) — una estrategia mala podía frenar el umbral
// arriba y bloquear señales válidas de la buena, o viceversa. Ahora se agrupa
// por symbol+estrategia (misma key que ya usan activeCustomSignals/
// lastCustomSignalAt en resolveCustomSignal), así cada combinación se ajusta
// según su propio historial real. Efecto esperado: cada key individual junta
// su muestra más despacio que antes (ya no comparte volumen con otras
// estrategias del mismo símbolo), así que puede tardar más en alcanzar
// AUTO_TUNE.minSampleSize (10) por combinación nueva.
function runAutoTune(symbol) {
  const closedSymbolAll = state.signalHistory.filter(h => h.symbol === symbol && (h.result === 'win' || h.result === 'loss'));
  const strategiesInSymbol = new Set(closedSymbolAll.map(h => h.strategyKeys && h.strategyKeys[0]).filter(Boolean));
  strategiesInSymbol.forEach(strategy => {
    const closedForStrategy = closedSymbolAll.filter(h => h.strategyKeys && h.strategyKeys[0] === strategy);
    const key = `${symbol}_${strategy}`;
    runAutoTuneForKey(key, closedForStrategy);
    ['trending', 'ranging'].forEach(regime => {
      const closedRegime = closedForStrategy.filter(h => h.regime === regime);
      if (closedRegime.length) runAutoTuneForKey(key + '_' + regime, closedRegime);
    });
  });
  saveAutoTuneState();
  renderAutoTuneStatus(symbol);
}
function renderAutoTuneStatus() {}
function localDayKey(timestamp) {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function appendClosedSignal(entry) {
  if (entry.result !== 'win' && entry.result !== 'loss') return;
  const dayKey = localDayKey(entry.timestamp);
  const storageKey = `closed_signals:${dayKey}`;
  let dayList;
  try { dayList = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch (e) { dayList = []; }
  dayList.push({
    symbol: entry.symbol, type: entry.type, source: entry.source || 'legacy_untagged', // FIX (15/9, auditoría)
    result: entry.result, rMultiple: entry.rMultiple, timestamp: entry.timestamp,
    // NUEVO (auditoría 18/9 v2, punto A1): ver nota en resolveCustomSignal/frozen.
    provider: entry.provider || 'unknown', estimatedSpread: !!entry.estimatedSpread,
    shadow: !!entry.shadow, // NUEVO (20/9)
    // NUEVO v4.8.21 (13/10): solo medición — ver scoreFactors en resolveCustomSignal/frozen.
    confidence: entry.confidence != null ? entry.confidence : null,
    scoreFactors: entry.scoreFactors || []
  });
  localStorage.setItem(storageKey, JSON.stringify(dayList));
  let daysIndex;
  try { daysIndex = JSON.parse(localStorage.getItem('closed_signals_days') || '[]'); } catch (e) { daysIndex = []; }
  if (!daysIndex.includes(dayKey)) {
    daysIndex.push(dayKey);
    daysIndex.sort();
    localStorage.setItem('closed_signals_days', JSON.stringify(daysIndex));
  }
}
// NUEVO (auditoría 18/9 v2, plan de rentabilidad — gestión de riesgo): lee
// closed_signals:HOY (ya lo escribe appendClosedSignal en cada cierre real) y decide
// si una señal nueva para `symbol` debe bloquearse. No mira señales 'pending' — solo
// resultados ya cerrados (win/loss), igual que el resto del sistema de stats. Se llama
// desde resolveCustomSignal ANTES de crear una señal nueva, nunca después.
function getTodayClosedSignals() {
  const dayKey = localDayKey(Date.now());
  try { return JSON.parse(localStorage.getItem(`closed_signals:${dayKey}`) || '[]'); }
  catch (e) { return []; }
}
function countTrailingLosses(list) {
  // list ya viene en orden de cierre (appendClosedSignal hace push); contamos desde
  // el final (el cierre más reciente) hacia atrás, cortando en la primera 'win'.
  let streak = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].result === 'loss') streak++;
    else break; // 'win' corta la racha, igual que checkCircuitBreaker
  }
  return streak;
}
function checkDailyRiskGuard(symbol) {
  const guard = CONFIG.DAILY_RISK_GUARD;
  if (!guard || !guard.enabled) return { blocked: false };

  // (20/9) las operaciones en modo sombra no cuentan: no son dinero real, no deben frenar
  // (ni gastar el tope diario de) señales reales.
  const today = getTodayClosedSignals().filter(s => !s.shadow);
  const symbolToday = today.filter(s => s.symbol === symbol);

  const symbolSignalCount = symbolToday.length;
  if (symbolSignalCount >= guard.maxSignalsPerSessionPerSymbol) {
    return { blocked: true, reason: `máx. ${guard.maxSignalsPerSessionPerSymbol} señales/sesión alcanzado en ${symbol}` };
  }

  const symbolConsecLosses = countTrailingLosses(symbolToday);
  if (guard.pauseAfterConsecutiveStopsPerSymbol > 0 && symbolConsecLosses >= guard.pauseAfterConsecutiveStopsPerSymbol) {
    return { blocked: true, reason: `${symbolConsecLosses} stops seguidos en ${symbol} hoy — pausado` };
  }

  const symbolR = symbolToday.reduce((sum, s) => sum + (s.rMultiple || 0), 0);
  if (symbolR <= guard.dailyLossCapRPerSymbol) {
    return { blocked: true, reason: `tope diario de ${guard.dailyLossCapRPerSymbol}R alcanzado en ${symbol} (${symbolR.toFixed(2)}R)` };
  }

  const globalR = today.reduce((sum, s) => sum + (s.rMultiple || 0), 0);
  if (globalR <= guard.dailyLossCapRGlobal) {
    return { blocked: true, reason: `tope diario GLOBAL de ${guard.dailyLossCapRGlobal}R alcanzado (${globalR.toFixed(2)}R, los 4 activos)` };
  }

  return { blocked: false };
}
function historyCardHtml() { return ''; }
function renderHistory() {}
function clearHistory() { state.history = []; try { localStorage.setItem('pt_v4_signals', '[]'); } catch (e) {} }
function renderSettings() {}
function togglePersistKeys() {}
function updateApiKey(provider, value) { state.apiKeys[provider] = value; }
function renderLogs() {}
function toggleSection() {}
function toggleView() {}
function requestNotification() {}
function playAlertBeep() {}
function showSignalAlertBanner() {}
function notifyNewSignal(signal) {
  const asset = ASSETS[signal.symbol];
  const title = `${signal.type === 'long' ? '🟢 LONG' : '🔴 SHORT'} ${asset ? asset.name : signal.symbol}${signal.source && signal.source !== 'legacy_untagged' ? ' · ' + signal.strategyLabels[0] : ''}`;
  const confPart = (signal.confidence !== null && signal.confidence !== undefined) ? `· Confianza ${signal.confidence}%` : '';
  // NUEVO (15/9): tamaño sugerido visible en el push cuando no es el default (1) — ver
  // CONFIG.STRATEGY_RISK_WEIGHT. Puramente informativo, no ajusta nada solo.
  const weightPart = (signal.riskWeight && signal.riskWeight !== 1) ? ` · Tamaño sugerido ${signal.riskWeight}x` : '';
  const body = `Entrada ${fmt(signal.entry, signal.decimals)} · SL ${fmt(signal.sl, signal.decimals)} · TP1 ${fmt(signal.tp1, signal.decimals)}${confPart}${weightPart} · Gestión: ${signal.tp2 != null ? '1/2 en TP1 + SL a entrada' : 'cerrar todo en TP1'}`;
  // v4.8.2: deja rastro en los logs de Render cada vez que se intenta un push REAL (las señales
  // en sombra/probation nunca llegan hasta acá) — permite distinguir "no se intentó enviar" de
  // "se intentó y el push falló".
  console.log(`[push] enviando ${signal.symbol} ${signal.type} (${signal.source || 'n/a'})`);
  sendPushToAll({ title, body, symbol: signal.symbol, signal }).catch(err => console.error('Error enviando push:', err.message));
}
function toggleSound() {}
function toggleStrictMode() { state.strictMode = !state.strictMode; }
// NUEVO v4.8.21 (13/10): lado del dólar de una señal — ver CONFIG.USD_EXPOSURE_CAP. Devuelve
// 'usd_short' (la señal gana si el dólar baja), 'usd_long', o null si el símbolo no es una
// apuesta direccional sobre el dólar (US500).
function getUsdSide(symbol, direction) {
  const cap = CONFIG.USD_EXPOSURE_CAP;
  if (!cap) return null;
  const isLong = direction === 'long';
  if ((cap.usdShortWhenLong || []).includes(symbol)) return isLong ? 'usd_short' : 'usd_long';
  if ((cap.usdLongWhenLong || []).includes(symbol)) return isLong ? 'usd_long' : 'usd_short';
  return null;
}
// NUEVO v4.8.22 (19/10): ordena las señales de un mismo ciclo y símbolo de mayor a menor rentabilidad
// real. Usa solo operaciones reales cerradas (state.liveStrategyStatsBySymbol). Puntaje = totalR / (n + shrinkK):
// es la expectativa por operación "encogida" hacia 0, para que una muestra chica con suerte no pase por
// delante de una muestra grande. Desempate: win rate y luego tamaño de muestra. No filtra ni modifica señales.
function rankSignalsByEdge(symbol, signals) {
  const cfg = CONFIG.SIGNAL_PRIORITY;
  if (!cfg || !cfg.enabled || !Array.isArray(signals) || signals.length < 2) return signals;
  const stats = (state.liveStrategyStatsBySymbol || {})[symbol] || {};
  const scored = signals.map((sig, i) => {
    const st = stats[sig.strategy] || {};
    const wins = st.wins || 0, losses = st.losses || 0, totalR = st.totalR || 0;
    const n = wins + losses;
    return { sig, i, n, winRate: n ? wins / n : 0, score: n ? totalR / (n + cfg.shrinkK) : 0 };
  });
  scored.sort((a, b) => (b.score - a.score) || (b.winRate - a.winRate) || (b.n - a.n) || (a.i - b.i));
  return scored.map(x => x.sig);
}
// NUEVO v4.8.41 (29/11): ¿el tablero de tendencia (solo compras) tiene este activo comprado, o con una ENTRADA pendiente?
// Mira el 55/20 y el 20/10 del tablero (state.trendBoard). Si el tablero todavia no existe o cambia de formato, devuelve false
// (no bloquea nada): es una proteccion, nunca puede frenar una señal por un dato que falta.
function trendOpenForSymbol(symbol) {
  try {
    const b = state.trendBoard && state.trendBoard.symbols && state.trendBoard.symbols[symbol];
    if (!b) return false;
    const isOpen = e => {
      if (!e) return false;
      if (e.posicionSistema) return true;
      if (['dentro', 'comprado', 'largo', 'long'].includes(String(e.estadoSistema || '').toLowerCase())) return true;
      return e.evento === 'ENTRADA' && e.barTime && (Date.now() - e.barTime) <= 40 * 60 * 60 * 1000;
    };
    return isOpen(b) || isOpen(b.rapido20_10);
  } catch (e) { return false; }
}
// Riesgo abierto (% de la cuenta) de las posiciones de tendencia: riesgo base x riesgoRelativo por activo; BTC y ETH comparten un solo cupo.
function trendOpenRiskPct() {
  try {
    const symbols = (state.trendBoard && state.trendBoard.symbols) || {};
    let total = 0, crypto = 0;
    Object.keys(symbols).forEach(sym => {
      if (!trendOpenForSymbol(sym)) return;
      const rel = symbols[sym].riesgoRelativo != null ? symbols[sym].riesgoRelativo : 1;
      const r = TREND_RISK_BASE_PCT * rel;
      if (TREND_EXTRA_ASSETS[sym]) crypto += r; else total += r;
    });
    const cryptoCap = TREND_RISK_BASE_PCT * 0.5;
    return total + Math.min(crypto, cryptoCap);
  } catch (e) { return 0; }
}
// Decide si una señal NUEVA de `symbol`/`direction` puede abrirse, mirando las señales reales
// ya abiertas (state.activeCustomSignals). `ownKey` (symbol_strategy) se excluye: esa misma
// combinación la reemplazaría la señal nueva. No toca estado: solo lee.
function checkUsdExposureCap(symbol, direction, ownKey) {
  const cap = CONFIG.USD_EXPOSURE_CAP;
  if (!cap || !cap.enabled) return { blocked: false };
  const now = Date.now();
  const open = Object.entries(state.activeCustomSignals || {})
    // v4.8.27: una señal cuenta mientras siga viva según SU expiración (kill_zone_ny 4 h, el resto 72 h);
    // cap.maxAgeMs queda como piso. Con 12 h fijas, una session_breakout_vwap de más de 12 h dejaba de contar.
    .filter(([k, s]) => {
      if (!k || !s || k === ownKey || s.shadow) return false;
      const stratExp = (CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY && CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY[s.source]) || CONFIG.SIGNAL_EXPIRATION_MS || 0;
      return (now - (s.timestamp || 0)) <= Math.max(cap.maxAgeMs || 0, stratExp);
    })
    .map(([k, s]) => ({ key: k, symbol: s.symbol, type: s.type, usdSide: getUsdSide(s.symbol, s.type), riskWeight: s.riskWeight != null ? s.riskWeight : 1 }));
  // v4.8.41: proteccion contra operaciones cruzadas con el sistema de tendencia (ver changelog 4.8.41).
  if (cap.trendGuard) {
    if (direction === 'short' && trendOpenForSymbol(symbol)) {
      return { blocked: true, kind: 'trend_opposite', open: [],
        reason: `el sistema de tendencia tiene ${symbol} comprado (o con entrada pendiente) — no se abre una VENTA de corto plazo en el mismo activo` };
    }
    const trendRisk = trendOpenRiskPct();
    const openIntraday = open.reduce((sum, s) => sum + TREND_RISK_BASE_PCT * (s.riskWeight || 0), 0);
    const newRisk = TREND_RISK_BASE_PCT * (cap.trendGuardNewRiskWeight != null ? cap.trendGuardNewRiskWeight : 0.5);
    if (trendRisk > 0 && (trendRisk + openIntraday + newRisk) > TREND_RISK_CAP_PCT + 1e-9) {
      return { blocked: true, kind: 'risk_cap', open: open.map(s => s.key),
        reason: `riesgo abierto total ${(trendRisk + openIntraday).toFixed(2)}% (tendencia ${trendRisk.toFixed(2)}% + corto plazo ${openIntraday.toFixed(2)}%) + esta señal ${newRisk.toFixed(2)}% pasaria el tope de ${TREND_RISK_CAP_PCT}%` };
    }
  }
  // v4.8.22: señal contraria abierta en el mismo símbolo = conflicto, sin ventaja en ninguna: no se abre.
  if (cap.blockOpposite) {
    const opposite = open.filter(s => s.symbol === symbol && s.type !== direction);
    if (opposite.length > 0) {
      return { blocked: true, kind: 'opposite_side', open: opposite.map(s => s.key),
        reason: `ya hay una señal ${direction === 'long' ? 'SHORT' : 'LONG'} abierta en ${symbol} (${opposite.map(s => s.key).join(', ')}) — no se abre una señal contraria en el mismo activo` };
    }
  }
  const sameSymbolSide = open.filter(s => s.symbol === symbol && s.type === direction);
  if (cap.maxPerSymbolSide != null && sameSymbolSide.length >= cap.maxPerSymbolSide) {
    return { blocked: true, kind: 'symbol_side', open: sameSymbolSide.map(s => s.key),
      reason: `ya hay ${sameSymbolSide.length} señal(es) ${direction === 'long' ? 'LONG' : 'SHORT'} abierta(s) en ${symbol} (${sameSymbolSide.map(s => s.key).join(', ')}) — máx. ${cap.maxPerSymbolSide} por símbolo y dirección` };
  }
  const usdSide = getUsdSide(symbol, direction);
  if (usdSide && cap.maxPerUsdSide != null) {
    const sameUsd = open.filter(s => s.usdSide === usdSide);
    if (sameUsd.length >= cap.maxPerUsdSide) {
      return { blocked: true, kind: 'usd_side', usdSide, open: sameUsd.map(s => s.key),
        reason: `ya hay ${sameUsd.length} señales abiertas ${usdSide === 'usd_short' ? 'contra' : 'a favor del'} dólar (${sameUsd.map(s => s.key).join(', ')}) — máx. ${cap.maxPerUsdSide} por lado del dólar` };
    }
  }
  return { blocked: false, usdSide };
}
function resolveCustomSignal(symbol, quote, customSig, asset, entryCandleTime = null) {
  const key = `${symbol}_${customSig.strategy}`;
  const existing = state.activeCustomSignals[key];
  const isNewDirection = !existing || existing.type !== customSig.direction;
  const lastAt = state.lastCustomSignalAt[key] || 0;
  const cooldownRemainingMs = CONFIG.SIGNAL_COOLDOWN_MS - (Date.now() - lastAt);
  const inCooldown = isNewDirection && cooldownRemainingMs > 0;
  // FIX (31/8): CONFIG.AUTO_TUNE calcula state.autoConfidenceThreshold[symbol] hace
  // rato (sube hasta 90 si a la estrategia le viene yendo mal, baja hasta 65 si le
  // viene yendo bien) pero nunca se leía en ningún lado — se calculaba y quedaba
  // guardado sin frenar nada. Confirmado con las estadísticas reales (semana 24-30/8:
  // Kill Zone Apertura NY cayó de 66.7% a 11.8% winrate operando igual de seguido, sin
  // que nada la frenara). Acá se conecta: una señal detectada con confianza por debajo
  // del umbral adaptativo de su símbolo ya NO se cuenta como operación real — no se
  // guarda en signalHistory, no se trackea en activeCustomSignals, no dispara
  // notificación push. Sigue siendo visible (se manda a renderCustomSignal) para que no
  // desaparezca de la pantalla, pero marcada como informativa (belowConfidenceThreshold)
  // para diferenciarla de una operación tomada de verdad.
  // FIX (11/9): antes leía state.autoConfidenceThreshold[symbol] (un umbral
  // compartido por todas las estrategias del símbolo). Ahora lee por
  // symbol+estrategia, en línea con el cambio en runAutoTune. Si la combinación
  // todavía no tiene umbral propio calculado (pocas operaciones cerradas), cae
  // a CONFIG.CONFIDENCE_THRESHOLD igual que antes.
  const thresholdKey = `${symbol}_${customSig.strategy}`;
  // v4.8.28: tope CONFIG.AUTO_TUNE.maxThreshold. Un umbral guardado antes del cambio (ej. 67) ya no descarta señales de 65%.
  const confidenceThreshold = Math.min(state.autoConfidenceThreshold[thresholdKey] || CONFIG.CONFIDENCE_THRESHOLD, CONFIG.AUTO_TUNE.maxThreshold || CONFIG.CONFIDENCE_THRESHOLD);
  const meetsConfidenceThreshold = customSig.confidence == null || customSig.confidence >= confidenceThreshold;
  let belowThresholdDisplay = null;
  if (isNewDirection && !inCooldown && !meetsConfidenceThreshold) {
    belowThresholdDisplay = {
      type: customSig.direction, symbol, belowConfidenceThreshold: true,
      confidence: customSig.confidence, confidenceThreshold,
      strategyLabels: [customSig.label], strategyKeys: [customSig.strategy],
      detectedAt: Date.now()
    };
    addLog(quote.source, `[${customSig.label}] señal ${customSig.direction === 'long' ? 'LONG' : 'SHORT'} detectada pero confianza ${customSig.confidence}% < umbral ${confidenceThreshold}% — no se opera`, symbol);
  }
  // NUEVO (auditoría 18/9 v2, plan de rentabilidad — gestión de riesgo): mismo patrón
  // que el gate de confianza de arriba (belowThresholdDisplay) — una señal bloqueada
  // por la guardia de riesgo diario NO se cuenta como operación real (no se guarda en
  // signalHistory/activeCustomSignals, no dispara push), pero sí se manda a
  // renderCustomSignal para que no desaparezca de la pantalla, marcada como
  // informativa.
  let riskGuardBlockedDisplay = null;
  if (isNewDirection && !inCooldown && meetsConfidenceThreshold) {
    const guardCheck = checkDailyRiskGuard(symbol);
    if (guardCheck.blocked) {
      riskGuardBlockedDisplay = {
        type: customSig.direction, symbol, riskGuardBlocked: true, riskGuardReason: guardCheck.reason,
        confidence: customSig.confidence,
        strategyLabels: [customSig.label], strategyKeys: [customSig.strategy],
        detectedAt: Date.now()
      };
      addLog(quote.source, `[${customSig.label}] señal ${customSig.direction === 'long' ? 'LONG' : 'SHORT'} detectada pero bloqueada por guardia de riesgo diario: ${guardCheck.reason}`, symbol);
    }
  }
  // NUEVO (18/9, Motor de Rentabilidad V1): mismo patrón que los dos gates de arriba —
  // corre después del riesgo diario (más barato, corta primero lo obvio) y antes de
  // crear la señal. Nunca evalúa una combinación ya desactivada por CIRCUIT_BREAKER
  // (esas ni siquiera llegan acá, se filtran antes en evaluateAll) — es una capa
  // adicional, no un reemplazo.
  let profitabilityBlockedDisplay = null;
  let profitabilityDecision = null;
  if (isNewDirection && !inCooldown && meetsConfidenceThreshold && !riskGuardBlockedDisplay) {
    profitabilityDecision = evaluateProfitability(symbol, customSig.strategy, customSig.confidence);
    addLog(quote.source, `[${customSig.label}] Motor Rentabilidad: ${profitabilityDecision.decision}/${profitabilityDecision.mode} — ${profitabilityDecision.reason}`, symbol);
    if (profitabilityDecision.decision === 'NO_TRADE') {
      profitabilityBlockedDisplay = {
        type: customSig.direction, symbol, profitabilityBlocked: true,
        profitabilityMode: profitabilityDecision.mode, profitabilityReason: profitabilityDecision.reason,
        sample: profitabilityDecision.sample, expectancyR: profitabilityDecision.expectancyR,
        winRate: profitabilityDecision.winRate, recentLosses: profitabilityDecision.recentLosses,
        confidence: customSig.confidence,
        strategyLabels: [customSig.label], strategyKeys: [customSig.strategy],
        detectedAt: Date.now()
      };
    }
  }
  // NUEVO v4.8.21 (13/10): tope de exposición por lado del dólar — ver CONFIG.USD_EXPOSURE_CAP.
  // Mismo patrón que los gates de arriba: la señal bloqueada no se cuenta como operación (no
  // entra a activeCustomSignals/signalHistory, no dispara push, no marca cooldown) pero se manda
  // a renderCustomSignal como informativa. Las señales en modo sombra (tamaño 0) no pasan por acá.
  let usdCapBlockedDisplay = null;
  if (isNewDirection && !inCooldown && meetsConfidenceThreshold && !riskGuardBlockedDisplay && !profitabilityBlockedDisplay &&
      !(profitabilityDecision && profitabilityDecision.decision === 'SHADOW')) {
    const capCheck = checkUsdExposureCap(symbol, customSig.direction, key);
    if (capCheck.blocked) {
      state.diagnostics = state.diagnostics || { candleAge: {}, quote: {}, costGate: {} };
      state.diagnostics.usdCap = state.diagnostics.usdCap || {};
      state.diagnostics.usdCap[symbol] = { strategy: customSig.strategy, direction: customSig.direction, kind: capCheck.kind, openSignals: capCheck.open, at: Date.now() };
      usdCapBlockedDisplay = {
        type: customSig.direction, symbol, usdCapBlocked: true, usdCapReason: capCheck.reason,
        confidence: customSig.confidence,
        strategyLabels: [customSig.label], strategyKeys: [customSig.strategy],
        detectedAt: Date.now()
      };
      addLog(quote.source, `[${customSig.label}] señal ${customSig.direction === 'long' ? 'LONG' : 'SHORT'} detectada pero bloqueada por tope de exposición al dólar: ${capCheck.reason}`, symbol);
    }
  }
  // NUEVO (auditoría 20/9 v2): compuerta de costo — ver CONFIG.QUALITY_GATES. A
  // diferencia de los tres gates de arriba, no puede evaluarse antes de este punto:
  // depende de slPips, que solo existe una vez calculados entry/sl (y, en XAUUSD,
  // después del ensanche de holgura del SL) más abajo. Se declara acá para que
  // quede disponible en el return final, mismo patrón que los demás.
  let costGateBlockedDisplay = null;
  if (isNewDirection && !inCooldown && meetsConfidenceThreshold && !riskGuardBlockedDisplay && !profitabilityBlockedDisplay && !usdCapBlockedDisplay) {
    let entry = customSig.entry || quote.last;
    let sl = customSig.sl;
    let tp1 = customSig.tp1;
    let tp2 = (customSig.tp2 !== undefined && customSig.tp2 !== null) ? customSig.tp2 : null;
    // --- NUEVO v4.6.2: Ajuste de holgura para XAUUSD (Oro) ---
    // El oro sufre muchas mechas que barren stops fijos. Ampliamos el SL un 50% 
    // y recalculamos los TPs para mantener el mismo ratio Riesgo:Beneficio (RR) original.
        if (symbol === 'XAUUSD' && sl !== null && tp1 !== null) {
      const risk = Math.abs(entry - sl);
      const reward1 = Math.abs(tp1 - entry);
      const originalRR1 = risk > 0 ? (reward1 / risk) : 2; 
      
      const slBufferFactor = 1.5; // 50% más de holgura para el SL
      const newRisk = risk * slBufferFactor;
      
      const isLong = customSig.direction === 'long';
      if (isLong) {
        sl = entry - newRisk;
        tp1 = entry + (newRisk * originalRR1);
        if (tp2 !== null) {
          const originalRR2 = Math.abs(tp2 - entry) / risk;
          tp2 = entry + (newRisk * originalRR2);
        }
      } else {
        sl = entry + newRisk;
        tp1 = entry - (newRisk * originalRR1);
        if (tp2 !== null) {
          const originalRR2 = Math.abs(tp2 - entry) / risk;
          tp2 = entry - (newRisk * originalRR2);
        }
      }
    }
    const slPips = toPips(sl, entry, asset);
    const tp1Pips = toPips(tp1, entry, asset);
    const tp2Pips = toPips(tp2, entry, asset);

    // GATE 2b — compuerta de costo (ver CONFIG.QUALITY_GATES): descarta la señal si
    // el spread (real si el proveedor lo trae, estimado si no) supera maxSpreadPctOfStop
    // del stop en pips. Mismo patrón que riskGuardBlockedDisplay/profitabilityBlockedDisplay:
    // no se cuenta como operación real (no entra a activeCustomSignals/signalHistory, no
    // dispara push), pero sí se manda a renderCustomSignal como informativa. En XAUUSD corre
    // ya con slPips post-ensanche (arriba), así que mide el riesgo real de la operación.
    // FIX (24/9, punto G del respaldo 23/9): usa getEffectiveSpreadPips() en vez de
    // quote.spread directo — antes, con un spread estimado (Twelve Data no trae bid/ask real),
    // quote.spread daba 0 pips siempre y esta compuerta nunca bloqueaba nada. Ver comentario
    // completo junto a la función, cerca de calculateSpread().
    const qGates = CONFIG.QUALITY_GATES;
    const effectiveSpreadPips = getEffectiveSpreadPips(quote, symbol);
    if (qGates && qGates.enabled && effectiveSpreadPips != null && slPips) {
      const spreadPctOfStop = effectiveSpreadPips / slPips;
      state.diagnostics = state.diagnostics || { candleAge: {}, quote: {}, costGate: {} }; // E0 (solo lectura)
      state.diagnostics.costGate[symbol] = { strategy: customSig.strategy, spreadUsedPips: +Number(effectiveSpreadPips).toFixed(2), stopPips: +Number(slPips).toFixed(1), spreadPctOfStop: +(spreadPctOfStop * 100).toFixed(0), wouldBlock: spreadPctOfStop > qGates.maxSpreadPctOfStop, provider: quote.source || null, at: Date.now() };
      console.log(`[E0-costo] ${symbol} ${customSig.strategy}: spread ${Number(effectiveSpreadPips).toFixed(2)} pips / stop ${Number(slPips).toFixed(1)} pips = ${(spreadPctOfStop * 100).toFixed(0)}% (limite ${(qGates.maxSpreadPctOfStop * 100).toFixed(0)}%, via ${quote.source})`);
      if (spreadPctOfStop > qGates.maxSpreadPctOfStop) {
        costGateBlockedDisplay = {
          type: customSig.direction, symbol, costGateBlocked: true,
          costGateReason: `spread ${effectiveSpreadPips.toFixed(1)} pips = ${(spreadPctOfStop * 100).toFixed(0)}% del stop (${slPips.toFixed(1)} pips) — supera el ${(qGates.maxSpreadPctOfStop * 100).toFixed(0)}% permitido`,
          confidence: customSig.confidence,
          strategyLabels: [customSig.label], strategyKeys: [customSig.strategy],
          detectedAt: Date.now()
        };
        addLog(quote.source, `[${customSig.label}] señal ${customSig.direction === 'long' ? 'LONG' : 'SHORT'} detectada pero descartada por compuerta de costo: ${costGateBlockedDisplay.costGateReason}`, symbol);
      }
    }

    if (!costGateBlockedDisplay) {
    const currentRisk = Math.abs(entry - sl);
    const formatRR = tp => {
      if (tp === null || !currentRisk) return null;
      const reward = Math.abs(tp - entry);
      const ratio = reward / currentRisk;
      return `1:${ratio % 1 === 0 ? ratio.toFixed(0) : ratio.toFixed(1)}`;
    };
    
    const frozen = {
      type: customSig.direction, symbol, asset, entry, sl, tp1, tp2, slPips, tp1Pips, tp2Pips,
      // v4.7.3: antes hardcodeado en null — las señales de las 8 estrategias nunca
      // traían confidence. Ahora viene calculado por computeContextualScore() dentro
      // de evaluateAll() (custom-strategies.js). Puramente informativo, ver nota ahí.
      rr1: formatRR(tp1), rr2: formatRR(tp2), confidence: (customSig.confidence != null ? customSig.confidence : null),
      // NUEVO v4.8.21 (13/10): factores que armaron el puntaje (texto sin el prefijo "Score:"),
      // solo medición. Desde el 17/9 todas las señales reales salen con 65 (50 base + 15 por ir a
      // favor de la tendencia H1, los demás factores casi nunca se activan), así que el puntaje no
      // distingue nada. Guardar los factores en el historial y en los cierres permite revisar con
      // 50+ reales qué factor se relaciona con ganar, en vez de mirar un número que no varía.
      scoreFactors: (customSig.details || []).filter(d => typeof d === 'string' && d.startsWith('Score:')).map(d => d.slice(6).trim()),
      strategyLabels: [customSig.label], strategyKeys: [customSig.strategy],
      // NUEVO (18/9, Motor de Rentabilidad V1): si la decisión fue PROBATION, el
      // multiplicador de riesgo original (STRATEGY_RISK_WEIGHT) se reduce además por
      // probationRiskMultiplier — no lo reemplaza, se combinan (ej. 1.5x * 0.5 = 0.75x).
      // (20/9) en modo sombra el tamaño sugerido es 0 (no operar con dinero real).
      // NUEVO (27/9, reactivación inteligente): si esta combinación está en
      // state.reactivationTesting (cooldown del circuit breaker cumplido, juntando
      // muestra nueva), el multiplicador se combina con los ya existentes — mismo
      // patrón que probationRiskMultiplier.
      riskWeight: (profitabilityDecision && profitabilityDecision.decision === 'SHADOW') ? 0 :
        ((CONFIG.STRATEGY_RISK_WEIGHT && CONFIG.STRATEGY_RISK_WEIGHT[customSig.strategy]) || 1) *
        ((profitabilityDecision && profitabilityDecision.decision === 'PROBATION') ? profitabilityDecision.riskMultiplier : 1) *
        (state.reactivationTesting[key] ? CONFIG.CIRCUIT_BREAKER_REACTIVATION.testRiskMultiplier : 1),
      shadow: !!(profitabilityDecision && profitabilityDecision.decision === 'SHADOW'),
      reactivationTesting: !!state.reactivationTesting[key],
      profitabilityMode: (profitabilityDecision && profitabilityDecision.decision === 'SHADOW') ? 'shadow' :
        ((profitabilityDecision && profitabilityDecision.decision === 'PROBATION') ? 'probation' : 'ok'),
      profitabilityReason: profitabilityDecision ? profitabilityDecision.reason : null,
      profitabilitySample: profitabilityDecision ? profitabilityDecision.sample : null,
      profitabilityExpectancyR: profitabilityDecision ? profitabilityDecision.expectancyR : null,
      details: customSig.details, source: customSig.strategy, regime: 'n/a',
      timestamp: Date.now(), decimals: asset.decimals, detectedAt: Date.now(),
      // FIX (9/10, auditoría de rentabilidad): apertura de la vela cerrada que disparó la
      // señal. La entrada se asume al CIERRE de esa vela, así que checkHistoryOutcomes
      // controla SL/TP desde la vela siguiente (ver ahí). Solo informativo para el resto.
      entryCandleTime: entryCandleTime,
      tp1HitAt: null,
      // NUEVO (auditoría 18/9 v2, plan de rentabilidad — punto A1): etiqueta la señal
      // con el proveedor y si su spread era real o sintético en el momento en que se
      // generó. Viaja a pushSignalHistory/appendClosedSignal para poder segmentar
      // "estadísticas reales" de "contaminadas" antes de confiar en ellas para circuit
      // breaker/auto-tune/riskWeight — hoy ninguna decisión distingue esto.
      provider: quote.source || 'unknown', estimatedSpread: !!quote.estimatedSpread
    };
    state.activeCustomSignals[key] = frozen;
    state.lastCustomSignalAt[key] = frozen.detectedAt;
    try { localStorage.setItem('pt_active_custom_signals', JSON.stringify(state.activeCustomSignals)); } catch (e) {}
    try { localStorage.setItem('pt_last_custom_signal_at', JSON.stringify(state.lastCustomSignalAt)); } catch (e) {}
    pushSignalHistory(frozen);
    // NUEVO (16/9, plan de rentabilidad, punto 5): estrategias en CONFIG.PROBATION_STRATEGIES
    // sin graduar corren igual (se guardan en history/activeCustomSignals, cuentan para
    // stats y circuit breaker) pero no mandan push — ver checkProbationGraduation().
    const inProbation = CONFIG.PROBATION_STRATEGIES.includes(customSig.strategy) && !state.probationGraduated[customSig.strategy];
    if (frozen.shadow) {
      addLog(quote.source, `[${customSig.label}] señal ${customSig.direction === 'long' ? 'LONG' : 'SHORT'} registrada en MODO SOMBRA (sin push, tamaño 0) — ${symbol} juntando muestra LIVE`, symbol);
    } else if (inProbation) {
      addLog(quote.source, `[${customSig.label}] señal ${customSig.direction === 'long' ? 'LONG' : 'SHORT'} registrada en modo probation (sin push) — estrategia nueva, esperando muestra mínima`, symbol);
    } else if (frozen.reactivationTesting) {
      addLog(quote.source, `[${customSig.label}] señal ${customSig.direction === 'long' ? 'LONG' : 'SHORT'} registrada en fase de prueba de reactivación (sin push, riesgo x${CONFIG.CIRCUIT_BREAKER_REACTIVATION.testRiskMultiplier}) — ${symbol}`, symbol);
    } else {
      notifyNewSignal(frozen);
    }
    } // cierre if (!costGateBlockedDisplay)
  }
  const frozen = state.activeCustomSignals[key];
  if (!frozen) return belowThresholdDisplay || riskGuardBlockedDisplay || profitabilityBlockedDisplay || usdCapBlockedDisplay || costGateBlockedDisplay;
  return evaluateCustomSignalOutcome(symbol, key, quote, frozen);
}
function evaluateCustomSignalOutcome(symbol, key, quote, frozen) {
  const isLong = frozen.type === 'long';
  const hitSL = isLong ? quote.last <= frozen.sl : quote.last >= frozen.sl;
  const hitTP1Now = isLong ? quote.last >= frozen.tp1 : quote.last <= frozen.tp1;
  const hitTP2 = frozen.tp2 != null && (isLong ? quote.last >= frozen.tp2 : quote.last <= frozen.tp2);
  if (hitTP1Now && !frozen.tp1HitAt) frozen.tp1HitAt = Date.now();
  const hitTP1 = hitTP1Now || !!frozen.tp1HitAt;
  const expirationMs = (CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY && CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY[frozen.source]) || CONFIG.SIGNAL_EXPIRATION_MS;
  const ageMs = Date.now() - frozen.timestamp;
  // v4.7 (Etapa 3 — auditoría de cierre de operaciones): antes esta función cerraba
  // la señal apenas tocaba TP1, sin importar si la estrategia definía tp2. hitTP2
  // se calculaba pero nunca se usaba para nada. Para las estrategias con TP2 real
  // (ny_open_kill_zone, bollinger_squeeze), el "cierre" que determina si la señal
  // sigue activa ahora es hasTp2 ? hitTP2 : hitTP1 — TP1 solo actualiza el badge
  // (frozen.tp1HitAt, sin cambios) pero ya no da de baja la señal por sí solo.
  const hasTp2 = frozen.tp2 != null;
  const hitFinalTarget = hasTp2 ? hitTP2 : hitTP1;
  const isExpired = !hitSL && !hitFinalTarget && ageMs > expirationMs;
  const shouldClose = hitSL || hitFinalTarget || isExpired;
  if (shouldClose) {
    delete state.activeCustomSignals[key];
    try { localStorage.setItem('pt_active_custom_signals', JSON.stringify(state.activeCustomSignals)); } catch (e) {}
    state.pendingCustomDisplayReset = state.pendingCustomDisplayReset || {};
    state.pendingCustomDisplayReset[key] = true;
  }
  // FIX (11/9): antes era "{ ...frozen, ... }", que desparramaba los campos de la
  // señal (type, entry, sl, tp1...) sueltos en el objeto de nivel superior. index.html
  // (renderStrategySlot, renderAllStrategyCards) espera esos datos anidados en una
  // propiedad "frozen" (const s = d.frozen; filter(s.d.frozen)) — como esa propiedad
  // nunca existía, la tarjeta nunca mostraba ninguna señal activa (activeSlots siempre
  // vacío), aunque la señal sí se guardara en activeCustomSignals/signalHistory (por
  // eso aparecía en el historial "en curso") y sí disparara el push (notifyNewSignal
  // usa el frozen original, no este valor de retorno).
  return { frozen, currentPrice: quote.last, hitTP: hitTP1, hitTP1, hitTP2, hitSL };
}
function refreshActiveCustomSignalsDisplay(symbol, quote, skipStrategies = new Set()) {
  if (state.pendingCustomDisplayReset) {
    Object.keys(state.pendingCustomDisplayReset).forEach(pendingKey => {
      if (!pendingKey.startsWith(symbol + '_')) return;
      const stratKey = pendingKey.slice(symbol.length + 1);
      if (state.lastCustomDisplay[symbol]) state.lastCustomDisplay[symbol][stratKey] = { type: 'no-signal' };
      delete state.pendingCustomDisplayReset[pendingKey];
    });
  }
  Object.keys(state.activeCustomSignals).forEach(key => {
    if (!key.startsWith(symbol + '_')) return;
    const frozen = state.activeCustomSignals[key];
    if (!frozen) return;
    if (skipStrategies.has(frozen.strategyKeys[0])) return;
    const display = evaluateCustomSignalOutcome(symbol, key, quote, frozen);
    renderCustomSignal(symbol, frozen.strategyKeys[0], display);
  });
}
// ETAPA 0 (v4.8.1): instrumentación de diagnóstico. Solo LEE y guarda contadores en
// state.diagnostics; no toca señales ni decisiones.
function recordCandleAgeDiagnostic(symbol, candles, tf) {
  try {
    state.diagnostics = state.diagnostics || { candleAge: {}, quote: {}, costGate: {} };
    const tfMin = ({ '5m': 5, '15m': 15, '1h': 60 })[tf] || 15;
    const last = candles && candles.length ? candles[candles.length - 1] : null;
    if (!last) return;
    const ageMin = +(((Date.now() - last.time) / 60000)).toFixed(1);
    const inProgress = ageMin >= 0 && ageMin < tfMin;
    const prev = state.diagnostics.candleAge[symbol] || { cycles: 0, inProgressCycles: 0 };
    const rec = {
      tf, lastCandleOpenUtc: new Date(last.time).toISOString(), ageMin, inProgress,
      cycles: prev.cycles + 1, inProgressCycles: prev.inProgressCycles + (inProgress ? 1 : 0),
      at: Date.now()
    };
    rec.inProgressPct = +((rec.inProgressCycles / rec.cycles) * 100).toFixed(0);
    state.diagnostics.candleAge[symbol] = rec;
    console.log(`[E0-vela] ${symbol} ${tf}: ultima vela abierta ${rec.lastCandleOpenUtc}, edad ${ageMin} min, ${inProgress ? 'EN FORMACION' : 'cerrada'} (${rec.inProgressCycles}/${rec.cycles} ciclos en formacion)`);
  } catch (e) {}
}
function recordQuoteDiagnostic(symbol, quote) {
  try {
    state.diagnostics = state.diagnostics || { candleAge: {}, quote: {}, costGate: {} };
    const asset = ASSETS[symbol];
    const bidEqAsk = quote.bid != null && quote.ask != null && quote.bid === quote.ask;
    // FIX (24/9, punto G del respaldo 23/9): "spreadPips" (crudo del proveedor) se conserva
    // tal cual para transparencia, pero se agrega "effectiveSpreadPips" — el valor que la
    // compuerta de costo REALMENTE usa desde este fix (cae a la tabla Exness cuando el spread
    // es estimado). Antes el log decía "spread usado por la compuerta" mostrando en realidad
    // el crudo (casi siempre 0 con Twelve Data), no el que se usaba de verdad.
    const rawSpreadPips = quote.spread != null ? +Number(quote.spread).toFixed(2) : null;
    const effectiveSpreadPips = getEffectiveSpreadPips(quote, symbol);
    state.diagnostics.quote[symbol] = {
      source: quote.source || null, last: quote.last, bid: quote.bid, ask: quote.ask,
      spreadPips: rawSpreadPips,
      effectiveSpreadPips: effectiveSpreadPips != null ? +Number(effectiveSpreadPips).toFixed(2) : null,
      estimatedSpread: !!quote.estimatedSpread, bidEqualsAsk: bidEqAsk,
      estimatedTablePips: (CONFIG.ESTIMATED_SPREAD_PIPS_BY_SYMBOL && CONFIG.ESTIMATED_SPREAD_PIPS_BY_SYMBOL[symbol]) || null,
      pipSize: asset ? asset.pipSize : null, at: Date.now()
    };
    console.log(`[E0-quote] ${symbol} via ${quote.source}: spread crudo = ${rawSpreadPips} pips, spread usado por la compuerta = ${state.diagnostics.quote[symbol].effectiveSpreadPips} pips (bid==ask: ${bidEqAsk}, estimado: ${!!quote.estimatedSpread}, tabla Exness: ${state.diagnostics.quote[symbol].estimatedTablePips})`);
  } catch (e) {}
}
function getDiagnostics() {
  const usage = {};
  Object.keys(PROVIDER_DAILY_LIMITS).forEach(p => { const u = RequestTracker.getUsage(p); usage[p] = { used: u.used, limit: u.limit }; });
  return {
    ...(state.diagnostics || { candleAge: {}, quote: {}, costGate: {} }),
    providerUsage: usage,
    twelveDataDetalle: RequestTracker.getDetail(), // v4.8.44d: pedidos a Twelve Data de hoy (UTC) desde el ultimo arranque, por simbolo/intervalo/tamano
    env: { TWELVEDATA_DAILY_LIMIT: process.env.TWELVEDATA_DAILY_LIMIT === undefined ? '(sin definir -> 800 por defecto)' : process.env.TWELVEDATA_DAILY_LIMIT, twelveDataKeyPresent: !!(state.apiKeys && state.apiKeys.twelveData) },
    engineVersion: ENGINE_VERSION,
    disabledBySymbol: CONFIG.DISABLED_STRATEGIES_BY_SYMBOL,
    tpComparison: getTPComparison(),
    exitAssist: ExitAssist.summarize(state.signalHistory),
    backtestReport: state.backtestReport || null,
    backtestReportStatus: state.backtestReportStatus || 'pendiente',
    trendBacktest: state.trendBacktest || null,
    trendBacktestStatus: state.trendBacktestStatus || 'pendiente',
    trendBoard: state.trendBoard || null,
    trendBoardStatus: state.trendBoardStatus || 'pendiente',
    generatedAt: Date.now()
  };
}
// v4.8.20 (11/10): resumen para ver las dos cuentas lado a lado. Solo cuenta operaciones cerradas
// con esta versión o posterior (las anteriores no guardaron rIfTP1). "live" = las que sí se operan,
// "shadow" = las que solo se registran. recordedR = como las registra la app (paga TP2);
// ifTP1R = lo mismo si se hubiera cerrado todo en TP1. expired = vencidas valuadas a mercado.
function getTPComparison() {
  const bucket = () => ({ n: 0, recordedR: 0, ifTP1R: 0, halfTP1R: 0, if1R: 0, reached1R: 0 });
  const out = { since: '4.8.20', live: bucket(), shadow: bucket(), halfExact: 0, halfEstimated: 0, byStrategy: {}, expired: { n: 0, markedToMarketR: 0 } };
  (state.signalHistory || []).forEach(h => {
    if (h.rIfTP1 == null || h.rMultiple == null) return;
    if (h.result === 'win' || h.result === 'loss') {
      const b = h.shadow ? out.shadow : out.live;
      const half = getHalfTP1R(h);
      const one = getIf1R(h);
      b.n++; b.recordedR += h.rMultiple; b.ifTP1R += h.rIfTP1; b.halfTP1R += half.r; b.if1R += one.r; if (one.reached) b.reached1R++;
      if (half.exact) out.halfExact++; else out.halfEstimated++;
      if (!h.shadow) {
        const key = h.source || (h.strategyKeys && h.strategyKeys[0]) || 'desconocida';
        const s = out.byStrategy[key] || (out.byStrategy[key] = { n: 0, recordedR: 0, ifTP1R: 0, if1R: 0, reached1R: 0 });
        s.n++; s.recordedR += h.rMultiple; s.ifTP1R += h.rIfTP1; s.if1R += one.r; if (one.reached) s.reached1R++;
      }
    } else if (h.result === 'expired' && !h.shadow) {
      out.expired.n++; out.expired.markedToMarketR += h.rMultiple;
    }
  });
  const r2 = o => { ['recordedR', 'ifTP1R', 'halfTP1R', 'if1R'].forEach(k => { if (o[k] != null) o[k] = +o[k].toFixed(2); }); };
  r2(out.live); r2(out.shadow); Object.values(out.byStrategy).forEach(r2);
  out.expired.markedToMarketR = +out.expired.markedToMarketR.toFixed(2);
  return out;
}
// v4.8.25 (24/10): R neto de "todo en +1R". Exacto si la operacion se cerro con esta version (h.rIf1R);
// para las anteriores se calcula igual desde mfeR (guardado desde 4.8.17) y el spread ya descontado.
// Si no hay mfeR (no deberia pasar con rIfTP1 presente) vale lo registrado.
function getIf1R(h) {
  const spreadCostR = (h.grossRMultiple != null && h.rMultiple != null) ? (h.grossRMultiple - h.rMultiple) : 0;
  if (h.mfeR == null) return { r: h.rMultiple, reached: false };
  const reached = h.mfeR >= 1;
  if (h.rIf1R != null) return { r: h.rIf1R, reached };
  const gross = reached ? 1 : (h.grossRMultiple != null ? h.grossRMultiple : h.rMultiple);
  return { r: +(gross - spreadCostR).toFixed(2), reached };
}
// v4.8.24 (23/10): R neto de "mitad en TP1 + SL a entrada". Exacto si la operacion se cerro con esta
// version (h.rHalfTP1). Para las cerradas en 4.8.20-4.8.23 se estima con lo ya guardado: perdida con
// TP1 tocado = 0.5*rTP1; ganada en TP2 = 0.5*rTP1+0.5*rTP2 (puede ser optimista: no hay velas para
// saber si piso la entrada entre TP1 y TP2); ganada en TP1 = rTP1; sin TP1 tocado = lo registrado.
function getHalfTP1R(h) {
  if (h.rHalfTP1 != null) return { r: h.rHalfTP1, exact: true };
  const spreadCostR = (h.grossRMultiple != null && h.rMultiple != null) ? (h.grossRMultiple - h.rMultiple) : 0;
  let gross;
  if (!h.tp1Touched || h.rTP1 == null) gross = h.grossRMultiple != null ? h.grossRMultiple : h.rMultiple;
  else if (h.result === 'loss') gross = 0.5 * h.rTP1;
  else if (h.rTP2 != null && h.grossRMultiple === h.rTP2 && h.rTP2 !== h.rTP1) gross = 0.5 * h.rTP1 + 0.5 * h.rTP2;
  else gross = h.rTP1;
  return { r: +(gross - spreadCostR).toFixed(2), exact: false };
}
async function refreshAsset(symbol, forceRefresh = false) {
  const asset = ASSETS[symbol];
  renderMarketBanner(symbol); renderAssetHoursPill(symbol); renderApiError(symbol, null);
  // NUEVO (20/9): horarios reales por instrumento (ver getMarketStatus). Cerrado => no se
  // piden datos. Abierto pero en tramo de bloqueo (previo/posterior a pausa, rollover) o con
  // feed sin velas nuevas => se sigue trackeando SL/TP pero NO se generan señales nuevas.
  const mkt = getMarketStatus(symbol);
  state.marketStatus = state.marketStatus || {};
  state.marketStatus[symbol] = mkt;
  if (!mkt.open) {
    markMarketClosedDisplays(symbol, mkt.reason);
    renderSignal(symbol, { type: 'market-closed', reason: mkt.reason });
    return;
  }
  // NUEVO v4.8.3: fuera de Londres+NY, no se pide dato al proveedor (ahorro de cupo).
  // Aplica solo a forex/oro; US500 no lo necesita (ver isLondonNYSession arriba).
  if (ACTIVE_SESSION_PROFILES.includes(asset.scheduleProfile) && !isLondonNYSession()) {
    markMarketClosedDisplays(symbol, 'fuera de sesión Londres+NY (3:00-17:00 NY) — sin consultas para ahorrar cupo');
    renderSignal(symbol, { type: 'market-closed', reason: 'fuera de sesión Londres+NY (3:00-17:00 NY) — sin consultas para ahorrar cupo' });
    return;
  }
  clearMarketClosedDisplays(symbol);
  // FIX (24/9): renderSignal() antes solo se llamaba en las ramas de cierre/error
  // (mercado cerrado, fuera de sesión Londres+NY, MERCADO_CERRADO, fallo de proveedores).
  // En el camino exitoso nunca se reseteaba state.lastDisplay[symbol], así que el bloque
  // "signals" de /api/state quedaba congelado con el último mensaje de cierre (ej. de la
  // madrugada, antes de las 3am NY) aunque el mercado siguiera abierto y el ciclo corriera
  // normal durante horas. clearMarketClosedDisplays() solo limpia lastCustomDisplay
  // (customSignals), nunca lastDisplay (signals) — por eso no alcanzaba.
  renderSignal(symbol, { type: 'no-signal' });
  try {
    // FIX (09/9): getQuote ahora también cae a un fallback (último quote exitoso
    // cacheado en state.lastQuote) en vez de rechazar el Promise.all entero y
    // pisar el signal con 'no-data' cuando el fallo es puntual/transitorio. Si no
    // hay quote cacheado todavía para el símbolo, se re-lanza el error original
    // y el ciclo cae al catch de abajo como antes (comportamiento sin cambios
    // para el primer fallo en frío).
    const [quote, ohlcv] = await Promise.all([
      MarketDataProvider.getQuote(symbol, forceRefresh).catch(error => {
        const cached = state.lastQuote && state.lastQuote[symbol];
        const age = cached ? Date.now() - cached.timestamp : Infinity;
        if (cached && age <= CONFIG.QUOTE_CACHE_MAX_AGE_MS) { addLog('cache', `quote en vivo falló (${error.message}), usando último quote cacheado (${Math.round(age / 1000)}s)`, symbol); return cached; }
        throw error;
      }),
      MarketDataProvider.getOHLCV(symbol, state.currentTF, 100, forceRefresh).catch(() => (state.klineHistory[symbol] && state.klineHistory[symbol][state.currentTF]) || new OHLCVData([]))
    ]);
    updatePriceUI(symbol, quote, asset);
    recordQuoteDiagnostic(symbol, quote); // E0 (solo lectura)
    recordCandleAgeDiagnostic(symbol, ohlcv.candles, state.currentTF); // E0 (solo lectura)
    const htfTF = CONFIG.HTF_MAP[state.currentTF] || null;
    let htfCandles = null;
    const symbolPaused = isSymbolPaused(symbol); // v4.8.35
    if (htfTF && !symbolPaused) { // v4.8.35: un activo pausado no necesita velas H1 (solo trackea SL/TP de lo abierto)
      try { // v4.8.8 (S2, auditoría punto E): se piden 100 velas H1 en vez de 60. La EMA50 del filtro de tendencia
      // apenas converge con 60 y con T1 se descarta la vela abierta (quedan 59). Twelve Data cobra por pedido,
      // no por cantidad de velas. Efecto secundario: supply_demand arma sus zonas sobre estas velas H1, así que
      // ahora ve ~100 h de historia en vez de ~60 h.
      const htfOhlcv = await MarketDataProvider.getOHLCV(symbol, htfTF, 100, forceRefresh); htfCandles = htfOhlcv.candles; }
      catch (e) { htfCandles = null; }
    }
    // FIX (7.2, sesión 25/8): antes la única forma de saber cuántas velas HTF llegan
    // realmente en producción era buscar a mano en los logs de Render — y en más de un
    // intento no se encontró nada (Punto D, sesiones previas). Ahora queda guardado en
    // state, expuesto por /api/state (campo htfDiagnostics), consultable en cualquier
    // momento sin depender de que el log siga vivo en la ventana de retención de Render.
    state.htfDiagnostics = state.htfDiagnostics || {};
    state.htfDiagnostics[symbol] = { tf: htfTF, count: htfCandles ? htfCandles.length : 0, at: Date.now() };
    checkHistoryOutcomes(symbol, quote.last, ohlcv.candles);
    if (symbolPaused) { // v4.8.35: pausado => solo trackeo de lo abierto, sin evaluar estrategias ni generar señales
      addLog('schedule', 'activo pausado: se trackea la operacion abierta, sin señales nuevas', symbol);
      refreshActiveCustomSignalsDisplay(symbol, quote, new Set());
      return;
    }
    // v4.8.7 (T1): las estrategias se evalúan solo sobre velas CERRADAS. Las velas completas
    // (con la abierta) siguen alimentando SL/TP, quote, feed stale y diagnósticos.
    const closedCandles = getClosedCandles(ohlcv.candles, state.currentTF);
    const closedHtfCandles = htfCandles ? getClosedCandles(htfCandles, htfTF) : null;
    try {
      state.diagnostics = state.diagnostics || { candleAge: {}, quote: {}, costGate: {} };
      state.diagnostics.closedCandle = state.diagnostics.closedCandle || {};
      const lastClosed = closedCandles.length ? closedCandles[closedCandles.length - 1] : null;
      state.diagnostics.closedCandle[symbol] = {
        tf: state.currentTF,
        lastClosedOpenUtc: lastClosed ? new Date(lastClosed.time).toISOString() : null,
        droppedOpenCandle: closedCandles.length < ohlcv.candles.length,
        candlesEvaluated: closedCandles.length,
        htfCandlesEvaluated: closedHtfCandles ? closedHtfCandles.length : 0,
        at: Date.now()
      };
    } catch (e) {}

    const feed = getFeedStatus(ohlcv.candles, state.currentTF);
    const signalBlockReason = !mkt.signalsAllowed ? mkt.reason
      : (feed.stale ? `feed sin velas nuevas hace ${feed.ageMin} min (posible pausa/feriado no listado o proveedor caído)` : null);
    state.marketStatus[symbol] = { ...mkt, feedStale: feed.stale, feedAgeMin: feed.ageMin, signalBlockReason };
    if (signalBlockReason) {
      addLog('schedule', `sin señales nuevas: ${signalBlockReason}`, symbol);
      refreshActiveCustomSignalsDisplay(symbol, quote, new Set());
      return;
    }

    try {
      // v4.7.3 (Etapa 3 — scoring contextual): se pasa el historial reciente
      // símbolo+estrategia como symbolStats, 5º parámetro nuevo de evaluateAll().
      // Cierra el pendiente ya anotado en el changelog de custom-strategies.js
      // (punto 8): la función es pura, no tiene acceso directo a Supabase/state.
      // v4.8: se agrega newsContext (6º parámetro) — evento de alto impacto en USD
      // dentro de ±60min, si lo hay. Uso exclusivo de computeContextualScore(): ajusta
      // el mismo score informativo que ya existe, no agrega campos nuevos a la señal
      // ni se muestra en la UI (decisión explícita de Soy).
      // FIX (26/9): antes se pasaba state.strategyStatsBySymbol[symbol], que mezcla
      // seed histórico/backtest con lo real en vivo — mismo problema ya corregido en
      // getCircuitBreakerThreshold() (25/9). El factor de historial de
      // computeContextualScore() podía sumar/restar puntos de confianza (+10/-15) según
      // un winrate viejo que ya no representa el desempeño real reciente. Ahora usa
      // state.liveStrategyStatsBySymbol[symbol] (solo operaciones reales cerradas; incluye
      // las de modo sombra, que cuentan como muestra LIVE por diseño), igual que el
      // circuit breaker.
       const newsContext = await NewsCalendar.getNearbyHighImpact(NEWS_CURRENCIES_BY_SYMBOL[symbol] || ['USD'], 60);
      const rawSignals = CustomStrategies.evaluateAll(closedCandles, symbol, asset, closedHtfCandles, getStatsForConfidenceScore(symbol), newsContext, CONFIG.MIN_CONFIDENCE_SCORE);
      const disabledForSymbol = CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[symbol] || [];
      const filteredSignals = rawSignals.filter(sig => {
        if (!CONFIG.ENABLED_STRATEGIES.includes(sig.strategy)) {
          console.log(`[v4.6] ${symbol}: Estrategia '${sig.strategy}' ignorada (no está en ENABLED_STRATEGIES)`);
          return false;
        }
        if (disabledForSymbol.includes(sig.strategy)) {
          console.log(`[v4.6] ${symbol}: Estrategia '${sig.strategy}' ignorada (desactivada para este activo)`);
          return false;
        }
        return true;
      });
      const firedThisCycle = new Set();
      const orderedSignals = rankSignalsByEdge(symbol, filteredSignals);
      if (orderedSignals.length > 1) addLog(quote.source, `Prioridad por rentabilidad real: ${orderedSignals.map(x => x.strategy).join(' > ')}`, symbol);
      orderedSignals.forEach(sig => {
        const entryCandleTime = closedCandles.length ? closedCandles[closedCandles.length - 1].time : null;
        const customDisplay = resolveCustomSignal(symbol, quote, sig, asset, entryCandleTime);
        renderCustomSignal(symbol, sig.strategy, customDisplay);
        firedThisCycle.add(sig.strategy);
        if (customDisplay && !customDisplay.belowConfidenceThreshold) {
          addLog(quote.source, `[${sig.label}] señal ${sig.direction === 'long' ? 'LONG' : 'SHORT'} independiente`, symbol);
        }
      });
      refreshActiveCustomSignalsDisplay(symbol, quote, firedThisCycle);
    } catch (e) {
      console.warn(`Estrategias independientes fallaron para ${symbol}:`, e.message);
    }
  } catch (error) {
    if (error.message === 'MERCADO_CERRADO') renderSignal(symbol, { type: 'market-closed' });
    else {
      renderApiError(symbol, error.message || 'No se pudo obtener información de ningún proveedor. Revisa tu conexión o las claves de API en Ajustes.');
      renderSignal(symbol, { type: 'no-data', reason: 'Todos los proveedores de datos fallaron para este activo.' });
    }
  }
}
// v4.8.35: activos pausados del ciclo en vivo.
function isSymbolPaused(symbol) {
  return !!(CONFIG.PAUSED_SYMBOLS && CONFIG.PAUSED_SYMBOLS.includes(symbol));
}
// v4.8.35: ¿el activo tiene una operacion abierta que todavia hay que trackear hasta SL/TP/vencimiento?
function hasOpenSignals(symbol) {
  const pending = (state.signalHistory || []).some(h => h && h.symbol === symbol && h.result === 'pending');
  if (pending) return true;
  return Object.keys(state.activeCustomSignals || {}).some(k => k.slice(0, k.indexOf('_')) === symbol);
}
async function refreshAllData(forceRefresh = false) {
  renderTradingHoursBar();
  checkReactivationEligibility(); // 27/9: 1 vez por ciclo completo, antes de evaluar cualquier símbolo
  if (forceRefresh) setLoading(true, 'Consultando proveedores de datos...');
  try {
    for (const symbol of Object.keys(ASSETS)) {
      // v4.8.35: activo pausado sin operaciones abiertas => no se consulta (ahorra cupo). Con operacion abierta
      // se sigue consultando solo para cerrarla bien (refreshAsset no genera señales nuevas para pausados).
      if (isSymbolPaused(symbol) && !hasOpenSignals(symbol)) {
        const reason = 'activo pausado (sin consultas ni señales nuevas)';
        state.marketStatus = state.marketStatus || {};
        state.marketStatus[symbol] = { symbol, open: false, signalsAllowed: false, phase: 'paused', reason, resumesAtUtc: null, estimated: false, feedStale: false, feedAgeMin: null, signalBlockReason: reason };
        markMarketClosedDisplays(symbol, reason);
        renderSignal(symbol, { type: 'market-closed', reason });
        continue;
      }
      await refreshAsset(symbol, forceRefresh);
      await sleep(8000);
    }
  } finally {
    if (forceRefresh) setLoading(false);
  }
}
async function requestWakeLock() {}
// (20/9) Retirado el chequeo liviano de precio para BTC/ETH (quickPriceCheck / cryptoQuickCheck*):
// era solo para crypto, que salió de la app.
let autoRefreshTimer = null;
async function autoRefreshTick() {
  const cycleStartedAt = Date.now(); // v4.8.7: para detectar ciclos que cruzaron un cierre de vela
  try {
    await refreshAllData(false);
  } catch (e) {
    console.warn('autoRefreshTick: error en refreshAllData', e.message);
  } finally {
    const delay = getAlignedRefreshDelayMs(Date.now(), cycleStartedAt); // v4.8.7: alineado al cierre de vela
    addLog('scheduler', `Próximo refresco en ${Math.round(delay / 1000)}s (${isKillZoneWindow() ? 'Kill Zone NY activa' : 'horario normal'}, alineado al cierre de vela)`, 'ALL');
    autoRefreshTimer = setTimeout(autoRefreshTick, delay);
  }
}
// v4.8.33 (6/11): backtest en R corrido dentro de la app (ver backtest-report.js y el changelog 4.8.33).
// v4.8.34 (6/11): guardas del backtest en R. Ver changelog.
const BACKTEST_MIN_FREE_CREDITS = 150;
let backtestRetryTimer = null;
function scheduleBacktestRetry() {
  if (backtestRetryTimer) return;
  backtestRetryTimer = setTimeout(() => {
    backtestRetryTimer = null;
    runBacktestReport(false).catch(e => console.warn('[backtest-report] error:', e.message));
  }, 30 * 60 * 1000);
}
// Ventanas donde el motor genera las señales de apertura (hora de Nueva York, lun-vie): Londres 3:00-5:30 y NY 9:30-12:30.
function isBacktestBlockedWindow(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false
  }).formatToParts(new Date(nowMs));
  const weekday = parts.find(p => p.type === 'weekday').value;
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  const m = (parseInt(parts.find(p => p.type === 'hour').value, 10) % 24) * 60 + parseInt(parts.find(p => p.type === 'minute').value, 10);
  return (m >= 3 * 60 && m < 5 * 60 + 30) || (m >= 9 * 60 + 30 && m < 12 * 60 + 30);
}
// v4.8.40: lista de apagadas que ve el backtest: las de CONFIG menos las que se apagaron por decision y se siguen midiendo.
function backtestDisabledBySymbol() {
  const keep = CONFIG.BACKTEST_MEASURE_DISABLED || {};
  const out = {};
  Object.keys(CONFIG.DISABLED_STRATEGIES_BY_SYMBOL).forEach(sym => {
    out[sym] = (CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[sym] || []).filter(k => (keep[sym] || []).indexOf(k) === -1);
  });
  return out;
}
async function runBacktestReport(force = false) {
  if (!BacktestReport || state.backtestReportRunning) return;
  const prev = state.backtestReport;
  if (!force && prev && prev.status === 'ok' && prev.engineVersion === ENGINE_VERSION && Date.now() - (prev.generatedAt || 0) < 24 * 60 * 60 * 1000) return;
  if (!state.apiKeys || !state.apiKeys.twelveData) { state.backtestReportStatus = 'sin clave de Twelve Data'; return; }
  if (!force) {
    const u = RequestTracker.getUsage('twelveData');
    const remaining = (u.limit || TD_REFERENCE_DAILY_CREDITS) - u.used; // v4.8.44d: antes 'Infinity' si no habia tope interno
    if (remaining < BACKTEST_MIN_FREE_CREDITS) {
      state.backtestReportStatus = `esperando cupo de Twelve Data (quedan ${remaining} pedidos hoy)`;
      scheduleBacktestRetry(); return;
    }
    if (isBacktestBlockedWindow()) {
      state.backtestReportStatus = 'esperando: ventana de apertura de Londres/NY (no compite con las señales en vivo)';
      scheduleBacktestRetry(); return;
    }
  }
  state.backtestReportRunning = true;
  state.backtestReportStatus = 'iniciando';
  try {
    const deps = {
      engineVersion: ENGINE_VERSION,
      symbols: CONFIG.BACKTEST.SYMBOLS.filter(s => ASSETS[s]),
      assets: ASSETS,
      enabled: CONFIG.ENABLED_STRATEGIES,
      disabledBySymbol: backtestDisabledBySymbol(),
      evaluateAll: (...a) => CustomStrategies.evaluateAll(...a),
      withFlags: (flags, fn) => CustomStrategies.withBacktestFlags(flags, fn),
      yieldFn: () => sleep(4),
      progress: msg => { state.backtestReportStatus = msg; },
      shouldAbort: () => isProviderInCooldown('twelveData'),
      // v4.8.44c: historia mas larga SOLO para el oro (unico activo con intradia viva): 8 paginas de 15m (~20 meses) y 3 de 1h (~20 meses) en vez de 3 y 1 (~5-7 meses), para llegar a 40+ operaciones por estrategia y poder aplicar el criterio de siempre. Costo: +7 pedidos por corrida (1 por dia).
      fetchM15: sym => BacktestEngine.fetchCandlesPaged(sym, '15m', 5000, sym === 'XAUUSD' ? 8 : (sym === 'US500' ? 1 : 3)),
      fetchH1: sym => BacktestEngine.fetchCandlesPaged(sym, '1h', 5000, sym === 'XAUUSD' ? 3 : 1),
      variants: [
        { name: 'actual', flags: {}, description: 'Codigo tal como esta en vivo (kill_zone_ny con retesteo, session_breakout_vwap con salida unica en +1R, london_open_retest).' },
        { name: 'previo', flags: { kzRetest: false, sbvExitR: null }, description: 'kill_zone_ny con entrada a mercado en la vela de ruptura y session_breakout_vwap con TP1 1.5R / TP2 2R (london_open_retest igual).' }
      ],
      config: {
        spreadPips: CONFIG.ESTIMATED_SPREAD_PIPS_BY_SYMBOL,
        tpBufferPips: CONFIG.TP_CONFIRMATION_BUFFER_PIPS_BY_SYMBOL,
        costGateMax: (CONFIG.QUALITY_GATES && CONFIG.QUALITY_GATES.enabled) ? CONFIG.QUALITY_GATES.maxSpreadPctOfStop : null,
        minConfidence: 55,
        confThreshold: CONFIG.CONFIDENCE_THRESHOLD,
        expirationMs: CONFIG.SIGNAL_EXPIRATION_MS_BY_STRATEGY,
        defaultExpirationMs: CONFIG.SIGNAL_EXPIRATION_MS
      }
    };
    const report = await BacktestReport.run(deps);
    state.backtestReport = report;
    state.backtestReportStatus = report.status;
    try { localStorage.setItem('pt_backtest_report_v1', JSON.stringify(report)); } catch (e) {}
    console.log(`[backtest-report] terminado: ${report.status}`);
  } catch (e) {
    state.backtestReportStatus = 'error: ' + e.message;
    console.warn('[backtest-report] error:', e.message);
  } finally {
    state.backtestReportRunning = false;
  }
}

// v4.8.36: backtest de tendencia en velas diarias (solo medicion; ver trend-backtest.js).
let trendBacktestRetryTimer = null;
function scheduleTrendBacktestRetry() {
  if (trendBacktestRetryTimer) return;
  trendBacktestRetryTimer = setTimeout(() => {
    trendBacktestRetryTimer = null;
    runTrendBacktest(false).catch(e => console.warn('[trend-backtest] error:', e.message));
  }, 30 * 60 * 1000);
}
async function runTrendBacktest(force = false) {
  if (!TrendBacktest || state.trendBacktestRunning) return;
  const prev = state.trendBacktest;
  if (!force && prev && prev.status === 'ok' && prev.engineVersion === ENGINE_VERSION && Date.now() - (prev.generatedAt || 0) < 24 * 60 * 60 * 1000) return;
  if (!state.apiKeys || !state.apiKeys.twelveData) { state.trendBacktestStatus = 'sin clave de Twelve Data'; return; }
  if (!force) {
    const u = RequestTracker.getUsage('twelveData');
    const remaining = (u.limit || TD_REFERENCE_DAILY_CREDITS) - u.used; // v4.8.44d: antes 'Infinity' si no habia tope interno
    if (remaining < 50) { state.trendBacktestStatus = `esperando cupo de Twelve Data (quedan ${remaining} pedidos hoy)`; scheduleTrendBacktestRetry(); return; }
    if (isBacktestBlockedWindow()) { state.trendBacktestStatus = 'esperando: ventana de apertura de Londres/NY (no compite con las señales en vivo)'; scheduleTrendBacktestRetry(); return; }
    if (state.backtestReportRunning || state.trendBoardRunning) { state.trendBacktestStatus = 'esperando: corre el backtest en R'; scheduleTrendBacktestRetry(); return; }
  }
  state.trendBacktestRunning = true;
  state.trendBacktestStatus = 'iniciando';
  try {
    const report = await TrendBacktest.run({
      engineVersion: ENGINE_VERSION,
      symbols: CONFIG.BACKTEST.SYMBOLS.filter(s => ASSETS[s]).concat(Object.keys(TREND_EXTRA_ASSETS)),
      assets: Object.assign({}, ASSETS, TREND_EXTRA_ASSETS),
      spreadPips: Object.assign({}, CONFIG.ESTIMATED_SPREAD_PIPS_BY_SYMBOL, TREND_EXTRA_SPREAD_PIPS),
      fetchD1: sym => BacktestEngine.fetchCandlesPaged(sym, '1d', 5000, 1),
      sleep,
      yieldFn: () => sleep(4),
      progress: msg => { state.trendBacktestStatus = msg; },
      shouldAbort: () => isProviderInCooldown('twelveData')
    });
    state.trendBacktest = report;
    state.trendBacktestStatus = report.status;
    try { localStorage.setItem('pt_trend_backtest_v1', JSON.stringify(report)); } catch (e) {}
    console.log(`[trend-backtest] terminado: ${report.status}`);
  } catch (e) {
    state.trendBacktestStatus = 'error: ' + e.message;
    console.warn('[trend-backtest] error:', e.message);
  } finally {
    state.trendBacktestRunning = false;
  }
}

// v4.8.37: tablero diario de tendencia + aviso al celular (ver trend-backtest.js y el changelog 4.8.37 / 4.8.38).
// v4.8.38: avisa tambien el canal rapido 20/10 (XAUUSD y US500), respeta el filtro de swap y calcula el riesgo a usar.
const TREND_RISK_BASE_PCT = 1; // riesgo base por operacion (% de la cuenta); el real es base x riesgoRelativo del activo
const TREND_RISK_CAP_PCT = 2;  // tope de riesgo abierto total (% de la cuenta)
function notifyTrendEvents(board) {
  state.trendAlertsSent = state.trendAlertsSent || {};
  const pct = v => String(+v.toFixed(2)).replace('.', ',');
  const sendOne = (sym, sys, e, parent) => {
    if (!e || !e.evento) return;
    if (Date.now() - e.barTime > 40 * 60 * 60 * 1000) return; // solo eventos de la ultima vela diaria
    // La clave del 55/20 conserva el formato de v4.8.37 (no se repite ningun aviso ya enviado); el 20/10 lleva su propia marca.
    const key = sys === '55/20' ? `${sym}:${e.evento}:${e.barTime}` : `${sym}:${sys}:${e.evento}:${e.barTime}`;
    if (state.trendAlertsSent[key]) return;
    const a = ASSETS[sym] || TREND_EXTRA_ASSETS[sym] || {};
    const name = a.name || sym;
    const d = a.decimals != null ? a.decimals : 2;
    const entryN = sys === '55/20' ? 55 : 20;
    const exitN = sys === '55/20' ? 20 : 10;
    const rel = parent && parent.riesgoRelativo != null ? parent.riesgoRelativo : 1;
    const riesgo = TREND_RISK_BASE_PCT * rel;
    const cupo = TREND_EXTRA_ASSETS[sym] ? ' BTC y ETH comparten un solo cupo de riesgo.' : '';
    const swapTxt = e.swapR50 != null ? ` Swap de ~50 dias: ${fmt(e.swapR50, 2)} R.` : '';
    let title, body;
    if (e.evento === 'ENTRADA') {
      const base = `Cierre ${fmt(e.cierre, d)} · Stop sugerido ${fmt(e.stopSugerido, d)} (${e.stopDistanciaPct}% abajo) · Salida si cierra bajo ${fmt(e.salidaSiCierraBajo, d)}.`;
      if (e.filtroSwap === 'bloquea') {
        title = `⚠️ Tendencia ${name} (${sys}): ruptura, pero el swap no pasa el filtro`;
        body = `El sistema pide COMPRAR mañana a la apertura, pero sostener la posicion cuesta ~${fmt(e.swapR50, 2)} R de swap (maximo 0,15 R) y se come la ventaja. Recomendado: no entrar, salvo que el swap real en MT5 sea menor. ${base}`;
      } else {
        title = `📈 Tendencia ${name} (${sys}): ruptura de ${entryN} días`;
        body = `El sistema pide COMPRAR mañana a la apertura. ${base}${swapTxt} Arriesgá como máximo ${pct(riesgo)}% de la cuenta (tope de riesgo abierto total ${TREND_RISK_CAP_PCT}%).${cupo}`;
      }
    } else if (e.evento === 'SALIDA') {
      title = `📉 Tendencia ${name} (${sys}): salida`;
      body = `Cerró bajo el mínimo de ${exitN} días (cierre ${fmt(e.cierre, d)}). Si estás comprado, salí mañana a la apertura.`;
    } else {
      title = `⛔ Tendencia ${name} (${sys}): stop del sistema tocado`;
      body = `El precio tocó el stop del sistema. Sin posición hasta una nueva ruptura de ${entryN} días.`;
    }
    state.trendAlertsSent[key] = Date.now();
    const keys = Object.keys(state.trendAlertsSent);
    if (keys.length > 200) keys.sort((x, y) => state.trendAlertsSent[x] - state.trendAlertsSent[y]).slice(0, keys.length - 200).forEach(k => delete state.trendAlertsSent[k]);
    try { localStorage.setItem('pt_trend_alerts_v1', JSON.stringify(state.trendAlertsSent)); } catch (err) {}
    console.log(`[push] tendencia ${sym} ${sys} ${e.evento}`);
    sendPushToAll({ title, body, symbol: sym }).catch(err => console.error('Error enviando push de tendencia:', err.message));
  };
  Object.keys(board.symbols || {}).forEach(sym => {
    const b = board.symbols[sym];
    if (!b) return;
    sendOne(sym, '55/20', b, b);
    if (b.rapido20_10) sendOne(sym, '20/10', b.rapido20_10, b);
  });
}
async function runTrendBoard(force = false) {
  if (!TrendBacktest || state.trendBoardRunning) return;
  if (!state.apiKeys || !state.apiKeys.twelveData) { state.trendBoardStatus = 'sin clave de Twelve Data'; return; }
  const now = new Date();
  const todayUtc = now.toISOString().slice(0, 10);
  if (!force) {
    if (state.trendBoard && state.trendBoard.dayRun === todayUtc && state.trendBoard.engineVersion === ENGINE_VERSION) return; // una vez por dia (UTC); v4.8.38: un tablero guardado de otra version se recalcula una vez
    if (now.getUTCHours() * 60 + now.getUTCMinutes() < 35) return;        // esperar a las 00:35 UTC: vela diaria cerrada
    const u = RequestTracker.getUsage('twelveData');
    const remaining = (u.limit || TD_REFERENCE_DAILY_CREDITS) - u.used; // v4.8.44d: antes 'Infinity' si no habia tope interno
    if (remaining < 20) { state.trendBoardStatus = `esperando cupo de Twelve Data (quedan ${remaining} pedidos hoy)`; return; }
    if (isBacktestBlockedWindow()) { state.trendBoardStatus = 'esperando: ventana de apertura de Londres/NY'; return; }
    if (state.backtestReportRunning || state.trendBacktestRunning) { state.trendBoardStatus = 'esperando: corre un backtest'; return; }
  }
  state.trendBoardRunning = true;
  state.trendBoardStatus = 'iniciando';
  try {
    const board = await TrendBacktest.runBoard({
      engineVersion: ENGINE_VERSION,
      symbols: TREND_BOARD_SYMBOLS,
      assets: Object.assign({}, ASSETS, TREND_EXTRA_ASSETS),
      spreadPips: Object.assign({}, CONFIG.ESTIMATED_SPREAD_PIPS_BY_SYMBOL, TREND_EXTRA_SPREAD_PIPS),
      fetchD1: sym => BacktestEngine.fetchCandlesPaged(sym, '1d', 500, 1),
      sleep,
      shouldAbort: () => isProviderInCooldown('twelveData')
    });
    board.dayRun = todayUtc;
    state.trendBoard = board;
    state.trendBoardStatus = 'ok';
    try { localStorage.setItem('pt_trend_board_v1', JSON.stringify(board)); } catch (e) {}
    notifyTrendEvents(board);
    console.log(`[trend-board] listo: ${Object.keys(board.symbols).length} activos`);
  } catch (e) {
    state.trendBoardStatus = 'error: ' + e.message;
    console.warn('[trend-board] error:', e.message);
  } finally {
    state.trendBoardRunning = false;
  }
}

// ---------------------------------------------------------
// v4.8.43: CANALES DE RUPTURA EN BTCUSD / ETHUSD (ver crypto-channels.js y el changelog 4.8.43).
// Corre aparte del ciclo de 15 min: pide solo velas de 1h a Twelve Data cuando cerro una vela nueva o hay una posicion abierta.
// ---------------------------------------------------------
const CRYPTO_CHANNEL_SYMBOLS = ['BTCUSD']; // v4.8.44c (5/12): ETHUSD sale de los canales (ver changelog); la tendencia diaria sigue en BTC y ETH
const CRYPTO_CHANNEL_RISK_CUPO_PCT = 0.5; // cupo unico de riesgo cripto (% de la cuenta): base 1% x 0,5; se reparte entre las posiciones cripto abiertas
let cryptoChannelsRunning = false;
function saveCryptoChannels() {
  try { localStorage.setItem('pt_crypto_channels_v1', JSON.stringify(state.cryptoChannels)); } catch (e) { console.warn('[crypto-channels] no se pudo guardar:', e.message); }
}
// Cantidad de posiciones cripto abiertas (canales + tendencia diaria), para repartir el cupo de riesgo.
function cryptoOpenCount(extra) {
  const cs = state.cryptoChannels;
  let n = extra || 0;
  CRYPTO_CHANNEL_SYMBOLS.forEach(sym => {
    if (cs.symbols[sym] && cs.symbols[sym].pos) n++;
  });
  // v4.8.44c: la tendencia diaria sigue en BTC y ETH y comparte el mismo cupo de riesgo cripto.
  ['BTCUSD', 'ETHUSD'].forEach(sym => {
    if (trendOpenForSymbol(sym)) n++;
  });
  return n;
}
function notifyCryptoChannelEvent(sym, ev, st) {
  const cs = state.cryptoChannels;
  const cfg = CryptoChannels.SYSTEMS[sym];
  const key = `${sym}:${ev.type}:${ev.barTime}`;
  if (cs.alertsSent[key]) return;
  cs.alertsSent[key] = Date.now();
  const ks = Object.keys(cs.alertsSent);
  if (ks.length > 200) ks.sort((a, b) => cs.alertsSent[a] - cs.alertsSent[b]).slice(0, ks.length - 200).forEach(k => delete cs.alertsSent[k]);
  const d = cfg.decimals;
  const pct = v => String(+v.toFixed(2)).replace('.', ',');
  const isLong = ev.side === 'long';
  const dir = isLong ? 'COMPRAR' : 'VENDER';
  const nIn = cfg.nIn, nOut = cfg.nOut, tf = cfg.hours === 1 ? 'horas' : 'velas de 4h';
  let title, body;
  if (ev.type === 'ENTRADA') {
    const dist = ev.risk;
    title = `${isLong ? '🟢' : '🔴'} ${cfg.name} (${cfg.label}): ${dir}`;
    body = `Cerró ${isLong ? 'sobre el máximo' : 'bajo el mínimo'} de ${nIn} ${tf}. Entrada ≈ ${fmt(ev.price, d)} · Stop ${fmt(ev.stop, d)} (${fmt(dist, d)} de distancia, 2 ATR) · Salí si cierra ${isLong ? 'bajo' : 'sobre'} ${fmt(ev.exitLevel, d)}. ` +
      `Arriesgá como máximo ${pct(ev.riskPct)}% de la cuenta (cupo cripto compartido con BTC/ETH y la tendencia diaria; tope total ${TREND_RISK_CAP_PCT}%). Ganan pocas operaciones pero las ganadoras son grandes: respetá el stop.`;
  } else if (ev.type === 'SALIDA') {
    title = `↩️ ${cfg.name} (${cfg.label}): salir del ${isLong ? 'LONG' : 'SHORT'}`;
    body = `Cerró ${isLong ? 'bajo el mínimo' : 'sobre el máximo'} de ${nOut} ${tf} (cierre ${fmt(ev.price, d)}). Cerrá la posición ahora. Resultado del sistema: ${ev.trade.r > 0 ? '+' : ''}${fmt(ev.trade.r, 2)} R.`;
  } else {
    title = `⛔ ${cfg.name} (${cfg.label}): stop tocado`;
    body = `El precio tocó el stop (${fmt(ev.price, d)}) del ${isLong ? 'LONG' : 'SHORT'}. Si no se cerró solo en MT5, cerrala. Resultado del sistema: ${fmt(ev.trade.r, 2)} R. Sin posición hasta una nueva ruptura de ${nIn}.`;
  }
  console.log(`[push] canal cripto ${sym} ${ev.type} ${ev.side}`);
  sendPushToAll({ title, body, symbol: sym }).catch(err => console.error('Error enviando push de canal cripto:', err.message));
}
async function runCryptoChannels() {
  if (!CryptoChannels || cryptoChannelsRunning || process.env.CRYPTO_CHANNELS_DISABLED) return;
  if (!state.apiKeys || !state.apiKeys.twelveData) return;
  cryptoChannelsRunning = true;
  try {
    const cs = state.cryptoChannels;
    let dirty = false;
    for (const sym of CRYPTO_CHANNEL_SYMBOLS) {
      const cfg = CryptoChannels.SYSTEMS[sym];
      const st = cs.symbols[sym] = cs.symbols[sym] || {};
      const tfMs = cfg.hours * 3600000;
      const now = Date.now();
      // La proxima vela cerrada es la que abre en lastBarTime + tfMs y cierra en lastBarTime + 2 x tfMs (+15 s de margen para que el proveedor la publique).
      const newBarDue = st.lastBarTime == null || now >= st.lastBarTime + 2 * tfMs + 15000;
      const hasPos = !!st.pos;
      if (!newBarDue && !hasPos) continue;
      const minGap = hasPos && !newBarDue ? 10 * 60 * 1000 : 45 * 1000; // v4.8.44c: con posicion abierta: control de stop cada 10 min (antes 4; el stop real esta en MT5)
      if (st.lastFetchAt && now - st.lastFetchAt < minGap) continue;
      if (isProviderInCooldown('twelveData')) { st.status = 'Twelve Data en cooldown, se reintenta'; continue; }
      st.lastFetchAt = now;
      try {
        const hourly = await BacktestEngine.fetchCandlesPaged(sym, '1h', 500, 1);
        if (!hourly || hourly.length < 100) throw new Error('pocas velas recibidas (' + (hourly ? hourly.length : 0) + ')');
        if (Date.now() - hourly[hourly.length - 1].time > 3 * 3600000) throw new Error('las velas de 1h no estan al dia');
        const res = CryptoChannels.processSymbol(sym, st, hourly, Date.now(), {
          // Misma proteccion de v4.8.41: una VENTA se descarta si la tendencia diaria (solo compras) tiene ese activo comprado.
          allowSide: side => !(side === 'short' && trendOpenForSymbol(sym))
        });
        res.trades.forEach(t => cs.closed.push(t));
        if (cs.closed.length > CryptoChannels.MAX_TRADES_KEPT) cs.closed.splice(0, cs.closed.length - CryptoChannels.MAX_TRADES_KEPT);
        for (const ev of res.events) {
          if (ev.type === 'ENTRADA') {
            // cupo unico: BTC + ETH + tendencia diaria comparten el 0,5% (si la posicion ya se cerro en esta misma pasada, se suma aparte)
            ev.riskPct = +(CRYPTO_CHANNEL_RISK_CUPO_PCT / Math.max(1, cryptoOpenCount(st.pos ? 0 : 1))).toFixed(2);
            if (st.pos) st.pos.riskPct = ev.riskPct;
          }
          if (ev.type === 'DESCARTADA') { console.log(`[crypto-channels] ${sym}: entrada descartada (${ev.reason})`); continue; }
          if (ev.fresh) { try { notifyCryptoChannelEvent(sym, ev, st); } catch (err) { console.warn('[crypto-channels] aviso fallo:', err.message); } }
        }
        st.lastCheckAt = Date.now();
        dirty = true;
      } catch (e) {
        st.status = 'error: ' + e.message;
        console.warn(`[crypto-channels] ${sym}:`, e.message);
      }
      await sleep(1500);
    }
    if (dirty) saveCryptoChannels();
  } finally {
    cryptoChannelsRunning = false;
  }
}
// Vista para /api/state y el panel: por activo, el sistema, la posicion abierta, los niveles de la proxima vela, el estado de salud y los resultados reales.
function getCryptoChannelsView() {
  const cs = state.cryptoChannels;
  if (!CryptoChannels || !cs) return null;
  const now = Date.now();
  const symbols = {};
  let problem = null;
  CRYPTO_CHANNEL_SYMBOLS.forEach(sym => {
    const cfg = CryptoChannels.SYSTEMS[sym];
    const st = cs.symbols[sym] || {};
    const tfMs = cfg.hours * 3600000;
    const closedTrades = cs.closed.filter(t => t.symbol === sym);
    // atraso: cuanto paso desde que DEBERIA estar procesada la ultima vela cerrada
    const lagMin = st.lastBarTime != null ? Math.round((now - (st.lastBarTime + 2 * tfMs)) / 60000) : null;
    const disabled = !!process.env.CRYPTO_CHANNELS_DISABLED;
    const healthy = !disabled && st.lastBarTime != null && lagMin <= 20 && !(st.status || '').startsWith('error');
    if (!disabled && !healthy && !problem) problem = st.lastBarTime == null ? `${sym}: todavía sin datos (${st.status || 'iniciando'})` : `${sym}: atrasado ${lagMin} min (${st.status || 'sin estado'})`;
    symbols[sym] = {
      name: cfg.name, system: cfg.label, tfHours: cfg.hours, nIn: cfg.nIn, nOut: cfg.nOut, stopAtr: cfg.stopAtr, spread: cfg.spread, decimals: cfg.decimals,
      pos: st.pos || null, levels: st.levels || null, lastPrice: st.lastPrice != null ? st.lastPrice : null, lastPriceAt: st.lastPriceAt || null,
      lastBarTime: st.lastBarTime != null ? st.lastBarTime : null, lastCheckAt: st.lastCheckAt || null, status: disabled ? 'apagado por CRYPTO_CHANNELS_DISABLED' : (st.status || 'pendiente'),
      lagMin, healthy, stats: CryptoChannels.summarize(closedTrades), recent: closedTrades.slice(-5).reverse(), reviewAt: 60
    };
  });
  return { version: 1, updatedAt: now, problem, symbols };
}

// ---------------------------------------------------------
// v4.8.44: PULLBACK DIARIO COMPRANDO EN US500 / XAUUSD (ver pullback-daily.js y el changelog 4.8.44).
// Corre aparte del ciclo de 15 min: pide velas diarias a Twelve Data solo cuando cerro una vela nueva (normalmente 1 pedido por activo y por dia).
// ---------------------------------------------------------
const PULLBACK_SYMBOLS = ['US500', 'XAUUSD'];
let pullbackRunning = false;
function savePullbackDaily() {
  try { localStorage.setItem('pt_pullback_daily_v1', JSON.stringify(state.pullbackDaily)); } catch (e) { console.warn('[pullback-daily] no se pudo guardar:', e.message); }
}
// Riesgo abierto (% de la cuenta) de los pullback (posicion abierta o entrada pendiente), sin contar `exceptSym`.
function pullbackOpenRiskPct(exceptSym) {
  const ps = state.pullbackDaily;
  let total = 0;
  PULLBACK_SYMBOLS.forEach(sym => {
    if (sym === exceptSym) return;
    const st = ps.symbols[sym];
    if (!st) return;
    if (st.pos) total += st.pos.riskPct != null ? st.pos.riskPct : 0;
    else if (st.pending) total += st.pending.riskPct != null ? st.pending.riskPct : 0;
  });
  return total;
}
// Riesgo de las posiciones de los canales cripto abiertas cuyo activo NO tiene la tendencia diaria abierta (ese cupo ya esta contado en trendOpenRiskPct()).
function cryptoChannelsOpenRiskPct() {
  const cs = state.cryptoChannels;
  let total = 0;
  if (!cs || !cs.symbols) return 0;
  Object.keys(cs.symbols).forEach(sym => {
    const st = cs.symbols[sym];
    if (st && st.pos && !trendOpenForSymbol(sym)) total += st.pos.riskPct != null ? st.pos.riskPct : 0;
  });
  return total;
}
function pullbackRiskHeadroomPct(sym) {
  return TREND_RISK_CAP_PCT - (trendOpenRiskPct() + cryptoChannelsOpenRiskPct() + pullbackOpenRiskPct(sym));
}
function notifyPullbackEvent(sym, ev) {
  const ps = state.pullbackDaily;
  const cfg = PullbackDaily.SYSTEMS[sym];
  const key = `${sym}:${ev.type}:${ev.barTime}`;
  if (ps.alertsSent[key]) return;
  ps.alertsSent[key] = Date.now();
  const ks = Object.keys(ps.alertsSent);
  if (ks.length > 200) ks.sort((a, b) => ps.alertsSent[a] - ps.alertsSent[b]).slice(0, ks.length - 200).forEach(k => delete ps.alertsSent[k]);
  const d = cfg.decimals;
  const n1 = v => String(+Number(v).toFixed(1)).replace('.', ',');
  const n2 = v => String(+Number(v).toFixed(2)).replace('.', ',');
  const exitDesc = cfg.exitKind === 'ibs' ? 'cuando un día cierre en el tercio alto de su rango (IBS mayor a 0,8)' : 'cuando un día cierre sobre su media de 5 días';
  let title, body;
  if (ev.type === 'ENTRADA') {
    const why = ev.by === 'ibs'
      ? `Cerró débil (IBS ${n2(ev.ibs)}: terminó en el tramo más bajo de su rango del día)`
      : `RSI(2) en ${n1(ev.rsi2)} (sobrevendido a corto plazo)`;
    title = `🟢 ${cfg.name} (${cfg.label}): COMPRAR`;
    body = `${why}, con el precio sobre su media de 200 días (${fmt(ev.sma, d)}). Comprá ${cfg.entryText}. ` +
      `Stop: ${fmt(ev.risk, d)} de distancia bajo tu precio de entrada (2 ATR; si entrás en ${fmt(ev.price, d)}, stop ${fmt(ev.stop, d)}). Salida: ${exitDesc}, o a los 10 días. ` +
      `Arriesgá como máximo ${n2(ev.riskPct).replace(/,00$/, '')}% de la cuenta (tope de riesgo abierto total ${TREND_RISK_CAP_PCT}%). Operación corta (1 a 5 días): gana la mayoría pero chicas, y la perdedora es el stop entero. Respetá el stop.`;
  } else if (ev.type === 'SALIDA') {
    const reasonTxt = ev.reason === 'ibs' ? `El día cerró en la parte alta de su rango (IBS ${n2(ev.ibs)})`
      : (ev.reason === 'sma5' ? `El día cerró sobre su media de 5 días (${fmt(ev.sma5, d)})` : `Pasaron ${ev.bars} días sin salida`);
    title = `↩️ ${cfg.name} (${cfg.label}): salir del LONG`;
    body = `${reasonTxt}. Cerrá la posición ${cfg.exitText}.`;
  } else {
    title = `⛔ ${cfg.name} (${cfg.label}): stop tocado`;
    body = `El mínimo del día tocó el stop (${fmt(ev.price, d)}). Si no se cerró solo en MT5, cerrala. Resultado del sistema: ${fmt(ev.trade.r, 2)} R. Sin posición hasta una nueva señal.`;
  }
  console.log(`[push] pullback diario ${sym} ${ev.type}`);
  sendPushToAll({ title, body, symbol: sym }).catch(err => console.error('Error enviando push de pullback diario:', err.message));
}
async function runPullbackDaily() {
  if (!PullbackDaily || pullbackRunning || process.env.PULLBACK_DAILY_DISABLED) return;
  if (!state.apiKeys || !state.apiKeys.twelveData) return;
  pullbackRunning = true;
  try {
    const ps = state.pullbackDaily;
    let dirty = false;
    for (const sym of PULLBACK_SYMBOLS) {
      const st = ps.symbols[sym] = ps.symbols[sym] || {};
      const now = Date.now();
      // La proxima vela diaria cerrada es la que cierra en lastBarTime + 2 dias (+20 min de margen para que el proveedor la publique). Como maximo 1 pedido cada 3 h.
      const newBarDue = st.lastBarTime == null || now >= st.lastBarTime + 2 * 86400000 + 20 * 60000;
      if (!newBarDue) continue;
      if (st.lastFetchAt && now - st.lastFetchAt < 3 * 3600000) continue;
      if (isProviderInCooldown('twelveData')) { st.status = 'Twelve Data en cooldown, se reintenta'; continue; }
      st.lastFetchAt = now;
      try {
        const daily = await BacktestEngine.fetchCandlesPaged(sym, '1d', 450, 1);
        if (!daily || daily.length < 250) throw new Error('pocas velas diarias recibidas (' + (daily ? daily.length : 0) + ')');
        if (Date.now() - daily[daily.length - 1].time > 6 * 86400000) throw new Error('las velas diarias no estan al dia');
        const res = PullbackDaily.processSymbol(sym, st, daily, Date.now(), { riskHeadroomPct: () => pullbackRiskHeadroomPct(sym) });
        res.trades.forEach(t => ps.closed.push(t));
        if (ps.closed.length > PullbackDaily.MAX_TRADES_KEPT) ps.closed.splice(0, ps.closed.length - PullbackDaily.MAX_TRADES_KEPT);
        for (const ev of res.events) {
          if (ev.type === 'DESCARTADA') { console.log(`[pullback-daily] ${sym}: entrada descartada (${ev.reason})`); continue; }
          if (ev.fresh) { try { notifyPullbackEvent(sym, ev); } catch (err) { console.warn('[pullback-daily] aviso fallo:', err.message); } }
        }
        st.lastCheckAt = Date.now();
        dirty = true;
      } catch (e) {
        st.status = 'error: ' + e.message;
        console.warn(`[pullback-daily] ${sym}:`, e.message);
      }
      await sleep(1500);
    }
    if (dirty) savePullbackDaily();
  } finally {
    pullbackRunning = false;
  }
}
// Vista para /api/state, /api/diag y el panel.
function getPullbackDailyView() {
  const ps = state.pullbackDaily;
  if (!PullbackDaily || !ps) return null;
  const now = Date.now();
  const symbols = {};
  let problem = null;
  PULLBACK_SYMBOLS.forEach(sym => {
    const cfg = PullbackDaily.SYSTEMS[sym];
    const st = ps.symbols[sym] || {};
    const closedTrades = ps.closed.filter(t => t.symbol === sym);
    const disabled = !!process.env.PULLBACK_DAILY_DISABLED;
    const healthy = !disabled && st.lastCheckAt != null && (now - st.lastCheckAt) <= 72 * 3600000 && !(st.status || '').startsWith('error');
    // Entre el cierre de una vela y las 00:20 UTC del dia siguiente es normal que la ultima revision tenga hasta ~26 h: solo se marca problema si hay error o pasaron mas de 3 dias.
    const stale = st.lastCheckAt != null && (now - st.lastCheckAt) > 3 * 86400000;
    if (!disabled && ((st.status || '').startsWith('error') || stale) && !problem) problem = `${sym}: ${st.status && st.status.startsWith('error') ? st.status : 'sin revisar hace más de 3 días'}`;
    symbols[sym] = {
      name: cfg.name, system: cfg.label, stopAtr: cfg.stopAtr, maxHold: cfg.maxHold, riskPct: cfg.riskPct, spread: cfg.spread, decimals: cfg.decimals,
      entryText: cfg.entryText, exitText: cfg.exitText, exitKind: cfg.exitKind,
      pos: st.pos || null, pending: st.pending || null, exitPending: st.exitPending || null, indicators: st.indicators || null,
      lastClose: st.lastClose != null ? st.lastClose : null, lastBarTime: st.lastBarTime != null ? st.lastBarTime : null, lastCheckAt: st.lastCheckAt || null,
      status: disabled ? 'apagado por PULLBACK_DAILY_DISABLED' : (st.status || 'pendiente'), healthy,
      stats: PullbackDaily.summarize(closedTrades), recent: closedTrades.slice(-5).reverse(), reviewAt: 60
    };
  });
  return { version: 1, updatedAt: now, problem, symbols };
}

// v4.8.44d: linea de log con el desglose de pedidos a Twelve Data (para leerlo en Render sin pegar nada).
function logTwelveDataBreakdown() {
  try {
    const u = RequestTracker.getUsage('twelveData');
    const d = RequestTracker.getDetail();
    console.log(`[twelvedata] pedidos hoy ${u.used}${u.limit ? '/' + u.limit : ''}; contados desde el arranque (${d.since || 'sin datos'}): ${d.total} ${JSON.stringify(d.counts)}`);
  } catch (e) {}
}
function startAutoRefreshLoop() {
  if (autoRefreshTimer) return;
  autoRefreshTick();
  setTimeout(logTwelveDataBreakdown, 5 * 60 * 1000); // v4.8.44d
  setInterval(logTwelveDataBreakdown, 30 * 60 * 1000);
  // v4.8.43: canales de ruptura BTC/ETH. Primer intento a los 90 s del arranque y revision cada minuto (solo pide datos cuando cerro una vela nueva o hay una posicion abierta).
  if (CryptoChannels && !process.env.CRYPTO_CHANNELS_DISABLED) {
    const goC = () => runCryptoChannels().catch(e => console.warn('[crypto-channels] error:', e.message));
    setTimeout(goC, 90 * 1000);
    setInterval(goC, 60 * 1000);
  }
  // v4.8.44: pullback diario US500/XAUUSD. Primer intento a los 120 s del arranque y revision cada 10 min (solo pide datos cuando cerro una vela diaria nueva).
  if (PullbackDaily && !process.env.PULLBACK_DAILY_DISABLED) {
    const goP = () => runPullbackDaily().catch(e => console.warn('[pullback-daily] error:', e.message));
    setTimeout(goP, 120 * 1000);
    setInterval(goP, 10 * 60 * 1000);
  }
  // v4.8.33: el backtest arranca a los 4 min (despues del primer ciclo en vivo) y se revisa cada 6 h.
  if (BacktestReport && !process.env.BACKTEST_REPORT_DISABLED) {
    const go = force => runBacktestReport(force).catch(e => console.warn('[backtest-report] error:', e.message));
    setTimeout(() => go(!!process.env.BACKTEST_REPORT_FORCE), 4 * 60 * 1000);
    setInterval(() => go(false), 6 * 60 * 60 * 1000);
  }
  // v4.8.36: el backtest de tendencia arranca a los 9 min (despues del backtest en R) y se revisa cada 6 h.
  if (TrendBacktest && !process.env.TREND_BACKTEST_DISABLED) {
    const goT = force => runTrendBacktest(force).catch(e => console.warn('[trend-backtest] error:', e.message));
    setTimeout(() => goT(!!process.env.TREND_BACKTEST_FORCE), 9 * 60 * 1000);
    setInterval(() => goT(false), 6 * 60 * 60 * 1000);
  }
  // v4.8.37: tablero diario de tendencia. Primer intento a los 11 min del arranque (si no hay uno del dia) y revision cada 30 min.
  if (TrendBacktest && !process.env.TREND_BOARD_DISABLED) {
    const goB = force => runTrendBoard(force).catch(e => console.warn('[trend-board] error:', e.message));
    setTimeout(() => goB(false), 11 * 60 * 1000);
    setInterval(() => goB(false), 30 * 60 * 1000);
  }
}

function stopAutoRefreshLoop() {
  if (autoRefreshTimer) { clearTimeout(autoRefreshTimer); autoRefreshTimer = null; }
}

// FIX (15/9, auditoría): checkCircuitBreaker() solo corre cuando llega un resultado
// nuevo (push de una operación cerrada) — si se baja CONFIG.CIRCUIT_BREAKER.
// consecutiveLossThreshold (como pasó el 14/9, de 5 a 3), una racha que ya estaba en
// curso ANTES del cambio y ya iguala o supera el nuevo umbral queda "viva" hasta la
// próxima pérdida de esa misma combinación, en vez de cortarse apenas arranca el
// proceso con el umbral nuevo. Este chequeo corre una sola vez al cargar el módulo
// (require de engine.js) y aplica la regla vigente contra el estado ya guardado.
// FIX (16/9): threshold pasó a ser por combinación (getCircuitBreakerThreshold), ya
// no un único valor fijo para todas — se evalúa por ckey en vez de calcularlo una
// sola vez afuera del loop.
function applyRetroactiveCircuitBreaker() {
  if (!CONFIG.CIRCUIT_BREAKER || !CONFIG.CIRCUIT_BREAKER.enabled) return;

  // FIX (auditoría 18/9, bug confirmado con datos reales de /api/state: session_breakout_vwap
  // en XAUUSD, 0 wins/5 losses en strategyStatsBySymbol pero consecutiveLosses quedó en 1).
  // seedStrategyStatsFromBacktest() solo corrige consecutiveLosses para combos que NO existían
  // todavía en state.strategyStatsBySymbol al momento del seed (ver guard de la línea ~1709).
  // Una combinación que ya existía de antes del fix del 16/9 queda con el contador viejo para
  // siempre, y este chequeo retroactivo confiaba ciegamente en ese contador. Antes de leer
  // state.consecutiveLosses, lo recalculamos acá para cualquier combo con wins===0 && losses>0
  // que no esté ya desactivada — misma certeza que en el seed: sin ninguna ganada en el medio,
  // la racha es exactamente losses.
  Object.entries(state.strategyStatsBySymbol || {}).forEach(([symbol, stratsForSymbol]) => {
    Object.entries(stratsForSymbol || {}).forEach(([key, s]) => {
      const ckey = `${symbol}_${key}`;
      if (state.autoDisabledStrategies[ckey]) return; // ya estaba apagada, no repetir
      if (!s || s.wins !== 0 || !(s.losses > 0)) return;
      if (state.consecutiveLosses[ckey] === s.losses) return; // ya estaba correcto, no tocar
      state.consecutiveLosses[ckey] = s.losses;
    });
  });

  Object.keys(state.consecutiveLosses || {}).forEach(ckey => {
    const streak = state.consecutiveLosses[ckey];
    if (state.autoDisabledStrategies[ckey]) return; // ya estaba apagada, no repetir
    const sepIdx = ckey.indexOf('_');
    if (sepIdx < 0) return;
    const symbol = ckey.slice(0, sepIdx), key = ckey.slice(sepIdx + 1);
    const threshold = getCircuitBreakerThreshold(symbol, key);
    if (streak < threshold) return;
    disableCombinationByCircuitBreaker(symbol, key, streak, { retroactive: true });
  });

  localStorage.setItem('pt_consecutive_losses', JSON.stringify(state.consecutiveLosses));

  // FIX (18/9, auditoría completa): mismo chequeo retroactivo que arriba, pero para el
  // breaker AGREGADO — cubre el caso de una racha que ya cruzaba
  // consecutiveLossThresholdAggregate antes de que corriera este código (ej. estado
  // cargado de Supabase) y todavía no estaba registrada en
  // autoDisabledStrategiesAggregate. disableAggregateByCircuitBreaker ya filtra
  // internamente las combinaciones que ya estaban apagadas, así que no repite aviso.
  if (CONFIG.CIRCUIT_BREAKER && CONFIG.CIRCUIT_BREAKER.enabled) {
    const aggThreshold = CONFIG.CIRCUIT_BREAKER.consecutiveLossThresholdAggregate || (CONFIG.CIRCUIT_BREAKER.consecutiveLossThreshold * 2);
    Object.keys(state.consecutiveLossesAggregate || {}).forEach(key => {
      const streak = state.consecutiveLossesAggregate[key];
      if (streak < aggThreshold) return;
      disableAggregateByCircuitBreaker(key, streak, { retroactive: true });
    });
  }
}

// FIX (auditoría 18/9, riesgo estructural): ETH_VWAP_SCALP_ENABLED y
// ETH_MOMENTUM_BREAKOUT_ENABLED en custom-strategies.js se sincronizaban a mano contra
// CONFIG.ENABLED_STRATEGIES, sin lectura cruzada entre archivos (lo decía el propio
// comentario del código). Es la misma clase de error humano que ya causó el bug de
// STRATEGY_RISK_WEIGHT con la key vieja 'ny_open_kill_zone'. Esto lo corta al arrancar
// el proceso en vez de depender de que alguien se acuerde de tocar los dos lados.
function assertStrategyFlagsSync() {
  const checks = [
    { flag: 'ETH_VWAP_SCALP_ENABLED', key: 'eth_vwap_scalp', value: CustomStrategies.ETH_VWAP_SCALP_ENABLED },
    { flag: 'ETH_MOMENTUM_BREAKOUT_ENABLED', key: 'eth_momentum_breakout', value: CustomStrategies.ETH_MOMENTUM_BREAKOUT_ENABLED },
    // NUEVO (20/9): mismos flags para las demás estrategias apagadas, para no gastar cómputo
    // ni ensuciar logs con señales que la whitelist descarta igual.
    { flag: 'SESSION_FALSE_BREAKOUT_ENABLED', key: 'session_false_breakout', value: CustomStrategies.SESSION_FALSE_BREAKOUT_ENABLED },
    { flag: 'PRICE_ACTION_RSI_EMA_ENABLED', key: 'price_action_rsi_ema', value: CustomStrategies.PRICE_ACTION_RSI_EMA_ENABLED },
    { flag: 'RSI_DIVERGENCE_ENABLED', key: 'rsi_divergence', value: CustomStrategies.RSI_DIVERGENCE_ENABLED },
    // NUEVO (26/9, punto 2 del respaldo del 25/9): faltaba cubrir la única estrategia
    // ACTIVA que depende de un flag booleano en custom-strategies.js. Sin este check,
    // apagar SESSION_BREAKOUT_VWAP_ENABLED de un lado sin sacar 'session_breakout_vwap'
    // de ENABLED_STRATEGIES (o viceversa) quedaba desincronizado en silencio.
    { flag: 'SESSION_BREAKOUT_VWAP_ENABLED', key: 'session_breakout_vwap', value: CustomStrategies.SESSION_BREAKOUT_VWAP_ENABLED },
    // NUEVO v4.8.32 (5/11): london_open_retest.
    { flag: 'LONDON_OPEN_RETEST_ENABLED', key: 'london_open_retest', value: CustomStrategies.LONDON_OPEN_RETEST_ENABLED }
  ];
  checks.forEach(({ flag, key, value }) => {
    const inWhitelist = CONFIG.ENABLED_STRATEGIES.includes(key);
    if (value !== inWhitelist) {
      throw new Error(
        `[SYNC CHECK] custom-strategies.js:${flag}=${value} no coincide con ` +
        `engine.js:CONFIG.ENABLED_STRATEGIES.includes('${key}')=${inWhitelist}. ` +
        `Corregí los dos lados antes de arrancar.`
      );
    }
  });
}
// NUEVO (20/9): BTCUSD/ETHUSD salieron de ASSETS, así que checkHistoryOutcomes() ya no corre
// para ellos. Las operaciones que hubieran quedado 'pending' (y sus entradas en
// activeCustomSignals) se quedarían "en curso" para siempre. Se retiran una sola vez, al
// arrancar: result 'expired' con 0R — 'expired' NO cuenta para winrate/expectancy/circuit
// breaker (solo cuentan 'win'/'loss'), así que no toca ninguna estadística. El historial
// ya cerrado (ganadas/perdidas de BTC/ETH) se conserva intacto.
function retireRemovedSymbols() {
  let retired = 0;
  (state.signalHistory || []).forEach(h => {
    if (h && h.result === 'pending' && h.symbol && !ASSETS[h.symbol]) {
      h.result = 'expired'; h.rMultiple = 0; h.retiredReason = 'activo retirado de la app'; retired++;
    }
  });
  let activeRemoved = 0;
  Object.keys(state.activeCustomSignals || {}).forEach(k => {
    const sym = k.slice(0, k.indexOf('_'));
    if (sym && !ASSETS[sym]) { delete state.activeCustomSignals[k]; activeRemoved++; }
  });
  if (retired || activeRemoved) {
    try { localStorage.setItem('pt_v4_signals', JSON.stringify(state.signalHistory)); } catch (e) {}
    try { localStorage.setItem('pt_active_custom_signals', JSON.stringify(state.activeCustomSignals)); } catch (e) {}
    console.log(`[retiro de activos] ${retired} operaciones 'pending' y ${activeRemoved} señales activas de símbolos retirados marcadas como expiradas (0R, sin impacto en estadísticas)`);
  }
}
// NUEVO v4.8.3 (22/9, "el motor de aprendizaje es una mierda" — bug real confirmado):
// runAutoTune() se corrigió el 11/9 para aprender por symbol+estrategia
// ('XAUUSD_kill_zone_ny') en vez de por symbol solo ('XAUUSD'), pero las keys viejas
// (una por cada símbolo, sin estrategia) nunca se borraron de
// state.autoTuneStats/autoConfidenceThreshold. Quedaron congeladas con datos de antes
// del fix y siguen expuestas en /api/state mezcladas con las nuevas, mostrando
// expectancy/threshold que no se actualizan hace 11 días en vez del aprendizaje real
// y vigente (que sí funciona, bajo la key con estrategia). Se borran una sola vez al
// arrancar. Idempotente: deja la marca 'pt_autotune_legacy_cleanup_v1'.
function cleanupLegacyAutoTuneKeys() {
  const FLAG = 'pt_autotune_legacy_cleanup_v1';
  if (localStorage.getItem(FLAG)) return;
  let removed = 0;
  [state.autoTuneStats, state.autoConfidenceThreshold].forEach(obj => {
    Object.keys(obj || {}).forEach(key => {
      if (ASSETS[key]) { delete obj[key]; removed++; } // key = symbol puro, sin '_estrategia' -> legacy
    });
  });
  if (removed) {
    try { localStorage.setItem('pt_auto_stats_v2', JSON.stringify(state.autoTuneStats)); } catch (e) {}
    try { localStorage.setItem('pt_auto_threshold_v2', JSON.stringify(state.autoConfidenceThreshold)); } catch (e) {}
    console.log(`[cleanup] ${removed} keys legacy de auto-tune (por símbolo, sin estrategia) borradas`);
  }
  try { localStorage.setItem(FLAG, '1'); } catch (e) {}
}

// NUEVO v4.8.6 (23/9, punto B): ver cabecera. Complementa cleanupLegacyAutoTuneKeys(), que solo
// detecta keys legacy de símbolos que siguen en ASSETS.
const RETIRED_SYMBOLS = ['BTCUSD', 'ETHUSD']; // retirados de la app el 20/9
function cleanupRetiredSymbolAutoTuneKeys() {
  const FLAG = 'pt_autotune_retired_cleanup_v1';
  if (localStorage.getItem(FLAG)) return;
  let removed = 0;
  [state.autoTuneStats, state.autoConfidenceThreshold].forEach(obj => {
    Object.keys(obj || {}).forEach(key => {
      if (RETIRED_SYMBOLS.includes(key)) { delete obj[key]; removed++; } // symbol puro, sin '_estrategia'
    });
  });
  if (removed) {
    try { localStorage.setItem('pt_auto_stats_v2', JSON.stringify(state.autoTuneStats)); } catch (e) {}
    try { localStorage.setItem('pt_auto_threshold_v2', JSON.stringify(state.autoConfidenceThreshold)); } catch (e) {}
    console.log(`[cleanup] ${removed} keys legacy de auto-tune de símbolos retirados (${RETIRED_SYMBOLS.join('/')}) borradas`);
  }
  try { localStorage.setItem(FLAG, '1'); } catch (e) {}
}

// NUEVO (30/9): al arrancar, (a) alinea state.consecutiveLosses con el orden cronológico real
// (liveStrategyStatsBySymbol[..].recentResults) cuando la ventana contiene alguna ganada, y
// (b) UNA SOLA VEZ ('pt_false_disable_fix_v1') vuelve a habilitar las combinaciones que el
// breaker apagó por una racha EN VIVO que el historial real no respalda (caso real:
// EURUSD_session_breakout_vwap, apagada con racha 2 teniendo una ganada en el medio).
// No toca las apagadas por seed, retroactivo ni reactivación fallida, ni las que no tienen
// historial en vivo, ni las que sí se sostienen con recentResults.
function reconcileLossStreaksFromLiveStats() {
  let fixed = 0;
  Object.entries(state.liveStrategyStatsBySymbol || {}).forEach(([symbol, byKey]) => {
    Object.keys(byKey || {}).forEach(key => {
      const live = getLiveLossStreak(symbol, key);
      if (!live || live.saturated) return;
      const ckey = `${symbol}_${key}`;
      if (state.reactivationTesting[ckey]) return; // en prueba, la racha se maneja aparte (abajo)
      if ((state.consecutiveLosses[ckey] || 0) !== live.streak) { state.consecutiveLosses[ckey] = live.streak; fixed++; }
    });
  });
  // Las que ya estaban en prueba antes de este fix (desde el 27/9) conservaban la racha que las
  // apagó: la primera pérdida de la prueba las volvería a cortar. Si todavía no sumaron
  // ninguna operación de prueba, arrancan limpias.
  Object.entries(state.reactivationTesting || {}).forEach(([ckey, t]) => {
    if (t && (t.wins || 0) + (t.losses || 0) === 0 && state.consecutiveLosses[ckey]) { state.consecutiveLosses[ckey] = 0; fixed++; }
  });
  if (fixed) {
    localStorage.setItem('pt_consecutive_losses', JSON.stringify(state.consecutiveLosses));
    console.log(`[streak-fix] ${fixed} contadores de racha alineados con el historial real`);
  }
  const FLAG = 'pt_false_disable_fix_v1';
  if (localStorage.getItem(FLAG)) return;
  let reenabled = 0;
  Object.entries(state.autoDisabledStrategies || {}).forEach(([ckey, info]) => {
    if (!info || info.seeded || info.retroactive || info.reactivationFailed) return;
    if (state.reactivationTesting[ckey]) return;
    if (!isCombinationOperable(info.symbol, info.key)) return;
    const live = getLiveLossStreak(info.symbol, info.key);
    if (!live || live.saturated) return;
    if (live.streak >= getCircuitBreakerThreshold(info.symbol, info.key)) return; // sí se sostiene
    delete state.autoDisabledStrategies[ckey];
    const dl = CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[info.symbol] || [];
    const di = dl.indexOf(info.key);
    if (di !== -1) dl.splice(di, 1);
    reenabled++;
    console.log(`[streak-fix] ${ckey}: apagado indebido (racha registrada ${info.lossStreak}, historial real ${live.streak}) — se vuelve a habilitar`);
  });
  if (reenabled) localStorage.setItem('pt_auto_disabled_strategies', JSON.stringify(state.autoDisabledStrategies));
  try { localStorage.setItem(FLAG, JSON.stringify({ at: Date.now(), reenabled })); } catch (e) {}
}

// NUEVO (2/10): alinea el contador AGREGADO de pérdidas seguidas (cruza símbolos) con el historial
// real. Usa signalHistory (sin sombra, resultado win/loss, de la más nueva a la más vieja, por
// timestamp de la señal). Solo se corrige si hay al menos una ganada en el historial que acote la
// racha; si todo son pérdidas no se puede saber cuánto vale de verdad y no se toca. Solo para
// estrategias habilitadas (las eliminadas conservan su contador histórico).
function reconcileAggregateLossStreaks() {
  let fixed = 0;
  (CONFIG.ENABLED_STRATEGIES || []).forEach(key => {
    if (state.autoDisabledStrategiesAggregate && state.autoDisabledStrategiesAggregate[key]) return;
    const rows = (state.signalHistory || [])
      .filter(h => h && !h.shadow && (h.result === 'win' || h.result === 'loss') &&
        (h.source === key || (Array.isArray(h.strategyKeys) && h.strategyKeys.includes(key))))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    if (!rows.length) return;
    let streak = 0, bounded = false;
    for (const r of rows) { if (r.result === 'loss') streak++; else { bounded = true; break; } }
    if (!bounded) return;
    if ((state.consecutiveLossesAggregate[key] || 0) !== streak) {
      console.log(`[streak-fix] racha agregada de ${key}: contador ${state.consecutiveLossesAggregate[key] || 0}, historial real ${streak} — se corrige`);
      state.consecutiveLossesAggregate[key] = streak; fixed++;
    }
  });
  if (fixed) localStorage.setItem('pt_consecutive_losses_aggregate', JSON.stringify(state.consecutiveLossesAggregate));
}

retireRemovedSymbols();
assertStrategyFlagsSync();
migrateRenamedStrategyKeys();
seedLiveStatsFromClosedHistory(); // v4.8.2
cleanupLegacyAutoTuneKeys(); // v4.8.3
cleanupRetiredSymbolAutoTuneKeys(); // v4.8.6
// v4.8.19 (11/10): una sola vez, rehabilita las combinaciones que el breaker apagó con el umbral viejo (2)
// y cuya racha real NO llega al umbral nuevo. No toca las apagadas por seed, retroactivo ni reactivación
// fallida, ni las que están en fase de prueba, ni las que sí se sostienen con el historial real.
function reenableAfterThresholdChange() {
  const FLAG = 'pt_cb_threshold5_reenable_v1';
  try { if (localStorage.getItem(FLAG)) return; } catch (e) {}
  let reenabled = 0;
  Object.entries(state.autoDisabledStrategies || {}).forEach(([ckey, info]) => {
    if (!info || info.seeded || info.retroactive || info.reactivationFailed) return;
    if (state.reactivationTesting[ckey]) return;
    if (!isCombinationOperable(info.symbol, info.key)) return;
    const live = getLiveLossStreak(info.symbol, info.key);
    if (!live || live.saturated) return;
    if (live.streak >= getCircuitBreakerThreshold(info.symbol, info.key)) return; // sí se sostiene con el umbral nuevo
    delete state.autoDisabledStrategies[ckey];
    const dl = CONFIG.DISABLED_STRATEGIES_BY_SYMBOL[info.symbol] || [];
    const di = dl.indexOf(info.key);
    if (di !== -1) dl.splice(di, 1);
    reenabled++;
    console.log(`[streak-fix] ${ckey}: apagada con el umbral viejo (racha ${info.lossStreak}, historial real ${live.streak}) — se rehabilita con el umbral nuevo`);
  });
  if (reenabled) localStorage.setItem('pt_auto_disabled_strategies', JSON.stringify(state.autoDisabledStrategies));
  try { localStorage.setItem(FLAG, JSON.stringify({ at: Date.now(), reenabled })); } catch (e) {}
}
reconcileLossStreaksFromLiveStats(); // v4.8.11
reenableAfterThresholdChange(); // v4.8.19
reconcileAggregateLossStreaks(); // v4.8.12
applyRetroactiveCircuitBreaker();

module.exports = {
  state, CONFIG, ASSETS, refreshAllData, refreshAsset, BacktestEngine,
  startAutoRefreshLoop, stopAutoRefreshLoop, getDynamicRefreshIntervalMs, isKillZoneWindow,
  getDiagnostics,
  getMarketStatus,
  runBacktestReport, // v4.8.33: para pruebas y para dispararlo desde afuera si hace falta
  runTrendBacktest, // v4.8.36
  runTrendBoard, // v4.8.37
  getCryptoChannelsView, // v4.8.43
  getPullbackDailyView, // v4.8.44
  runPullbackDaily // v4.8.44: para pruebas
};
