"""Ponte local MetaTrader 5 -> HTTP para o worker do BBDC Monitor (ADR-0010).

Le o ultimo negocio de BBDC3/BBDC3F do terminal MT5 aberto e logado na corretora do investidor,
usando o pacote oficial `MetaTrader5`. Escuta so em 127.0.0.1. Nunca le, guarda ou devolve login,
senha, numero de conta, saldo ou ordens: a senha fica so dentro do terminal MT5.

Uso (Windows, com o MT5 aberto e logado):
    apps\\mt5-bridge\\.venv\\Scripts\\python apps\\mt5-bridge\\bridge.py
Variaveis opcionais: MT5_BRIDGE_PORT (padrao 3340), MT5_TERMINAL_PATH (caminho do terminal64.exe).
"""

from __future__ import annotations

import json
import os
import threading
import time
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, NamedTuple
from urllib.parse import parse_qs, urlparse

HOST = "127.0.0.1"
ALLOWED_SYMBOLS = frozenset({"BBDC3", "BBDC3F"})
# Teto da leitura de ticks a partir do inicio da ultima barra. Nao existem ticks futuros, entao na pratica
# e "ate agora": em pregao isso e ~1 min de negocios; na pre-abertura, os negocios desde a ultima barra.
TRADE_SCAN_SECONDS = 24 * 3600

Payload = tuple[int, dict[str, Any]]


def market_guard(mt5: Any, symbol: str) -> Payload | None:
    """Travas comuns a /tick e /rates; `None` = pode ler. Barras so valem se o grafico for de negocios (LAST):
    com grafico por BID, barra viraria bid disfarcado de preco, entao recusamos em vez de adivinhar."""
    if symbol not in ALLOWED_SYMBOLS:
        return 400, {"error": "SYMBOL_NOT_ALLOWED"}
    info = mt5.terminal_info()
    if info is None or not getattr(info, "connected", False):
        return 503, {"error": "TERMINAL_NOT_CONNECTED"}
    if not mt5.symbol_select(symbol, True):
        return 404, {"error": "SYMBOL_NOT_FOUND"}
    info = mt5.symbol_info(symbol)
    if info is None:
        return 404, {"error": "SYMBOL_NOT_FOUND"}
    if info.chart_mode != mt5.SYMBOL_CHART_MODE_LAST:
        return 503, {"error": "CHART_MODE_NOT_LAST"}
    return None


# Uma chamada de /rates cobre no maximo 31 dias de M1 (~45 mil barras com 24 h; no pregao, ~16 mil).
MAX_RATES_SECONDS = 31 * 86400


def rates_payload(mt5: Any, symbol: str, from_raw: str, to_raw: str) -> Payload:
    """Resposta para GET /rates (ADR-0011): barras M1 de negocio, horario cru do servidor em segundos."""
    try:
        date_from, date_to = int(from_raw), int(to_raw)
    except ValueError:
        return 400, {"error": "INVALID_RANGE"}
    if date_from < 0 or date_to < date_from or date_to - date_from > MAX_RATES_SECONDS:
        return 400, {"error": "INVALID_RANGE"}
    blocked = market_guard(mt5, symbol)
    if blocked:
        return blocked
    rows = mt5.copy_rates_range(symbol, mt5.TIMEFRAME_M1, date_from, date_to)
    if rows is None:
        return 503, {"error": "RATES_UNAVAILABLE"}
    bars = [
        {
            "time": int(r["time"]),
            "open": float(r["open"]),
            "high": float(r["high"]),
            "low": float(r["low"]),
            "close": float(r["close"]),
            "volume": int(r["real_volume"]),  # acoes negociadas (tick_volume e contagem de ticks)
        }
        for r in rows
    ]
    return 200, {"symbol": symbol, "bars": bars, "session": session_of(mt5, symbol)}


def session_of(mt5: Any, symbol: str) -> dict[str, int] | None:
    """Negocios do pregao corrente (`session_deals`: a "Qtd. Negociada" da corretora; 8.151 em 10/11/2026) e o horario
    cru da ultima barra M1, que diz de qual pregao e o numero. A soma do tick_volume das barras nao serve (4.323)."""
    info = mt5.symbol_info(symbol)
    deals = getattr(info, "session_deals", None) if info is not None else None
    last = mt5.copy_rates_from_pos(symbol, mt5.TIMEFRAME_M1, 0, 1)
    if deals is None or last is None or len(last) == 0:
        return None
    return {"deals": int(deals), "lastBarTime": int(last[-1]["time"])}


def tick_payload(mt5: Any, symbol: str) -> Payload:
    """Resposta para GET /tick (pura e testavel). `timeMsc` e o horario cru do servidor da corretora."""
    blocked = market_guard(mt5, symbol)
    if blocked:
        return blocked
    try:
        trade = last_trade(mt5, symbol)
    except TicksUnavailable:
        return 503, {"error": "TICKS_UNAVAILABLE"}
    if trade is None:
        return 404, {"error": "NO_TRADES"}
    # `symbol_info_tick` so fornece bid/ask: o horario dele muda tambem sem negocio (ticket 34).
    tick = mt5.symbol_info_tick(symbol)
    bid, ask = (float(tick.bid), float(tick.ask)) if tick is not None else (0.0, 0.0)
    return 200, {"symbol": symbol, "last": trade.last, "bid": bid, "ask": ask, "timeMsc": trade.time_msc}


class Trade(NamedTuple):
    last: float
    time_msc: int  # horario cru do servidor da corretora, em ms


class TicksUnavailable(Exception):
    """O terminal nao devolveu barras ou ticks (`None`): falha de leitura, nao "sem negocio"."""


def last_trade(mt5: Any, symbol: str) -> Trade | None:
    """Ultimo negocio do simbolo, ou None se o terminal nao tem nenhum.

    A barra M1 mais recente comeca no minuto do ultimo negocio ou antes dele: o leilao de fechamento
    (18:05) cai fora do horario da sessao e o terminal o soma na barra das 17:54. Por isso os ticks de
    negocio sao lidos do inicio dessa barra em diante e o ultimo vence. Barra sem ticks ainda (lacuna no
    historico): fechamento da barra com o INICIO do minuto, para a idade nunca parecer menor do que e.
    """
    bars = mt5.copy_rates_from_pos(symbol, mt5.TIMEFRAME_M1, 0, 1)
    if bars is None:
        raise TicksUnavailable
    if len(bars) == 0:
        return None
    bar = bars[-1]
    bar_start = int(bar["time"])
    trade_ticks = mt5.copy_ticks_range(symbol, bar_start, bar_start + TRADE_SCAN_SECONDS, mt5.COPY_TICKS_TRADE)
    if trade_ticks is None:
        raise TicksUnavailable
    for row in reversed(trade_ticks):
        if float(row["last"]) > 0:
            return Trade(float(row["last"]), int(row["time_msc"]))
    close = float(bar["close"])
    return Trade(close, bar_start * 1000) if close > 0 else None


class TerminalLink:
    """Reconecta ao terminal sem travar a ponte: no maximo 1 tentativa a cada 30 s, cada uma limitada a 5 s.

    Sem login na corretora o `initialize` do MT5 da "IPC timeout" (medido em 09/11/2026: 10 s a 65 s por tentativa).
    """

    def __init__(self, mt5: Any, path: str | None = None, clock: Callable[[], float] = time.monotonic, retry_seconds: float = 30.0):
        self.mt5 = mt5
        self.path = path
        self.clock = clock
        self.retry_seconds = retry_seconds
        self.last_attempt: float | None = None
        self.lock = threading.Lock()

    def ensure(self) -> None:
        if self.mt5.terminal_info() is not None:
            return
        with self.lock:
            now = self.clock()
            if self.last_attempt is not None and now - self.last_attempt < self.retry_seconds:
                return
            self.last_attempt = now
            kwargs: dict[str, Any] = {"timeout": 5000}
            if self.path:
                kwargs["path"] = self.path
            self.mt5.initialize(**kwargs)  # sem credenciais: usa a conta ja logada no terminal


def make_handler(mt5: Any, link: TerminalLink, slow_seconds: float = 1.0, log: Callable[[str], None] = print) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:  # noqa: N802 (nome exigido pelo http.server)
            started = time.perf_counter()
            url = urlparse(self.path)
            if url.path == "/tick":
                symbol = parse_qs(url.query).get("symbol", [""])[0]
                link.ensure()
                status, body = tick_payload(mt5, symbol)
            elif url.path == "/rates":
                query = parse_qs(url.query)
                link.ensure()
                status, body = rates_payload(mt5, query.get("symbol", [""])[0], query.get("from", [""])[0], query.get("to", [""])[0])
            elif url.path == "/health":
                info = mt5.terminal_info()
                status, body = 200, {"terminalConnected": bool(info is not None and getattr(info, "connected", False))}
            else:
                status, body = 404, {"error": "NOT_FOUND"}
            elapsed = time.perf_counter() - started
            if elapsed >= slow_seconds:
                # Diagnostico local: rota, ativo, duracao e status; nunca a query inteira, conta ou credencial.
                symbol = parse_qs(url.query).get("symbol", [""])[0]
                shown = symbol if symbol in ALLOWED_SYMBOLS else "-"
                log(f"Ponte MT5 lenta: {url.path} {shown} levou {round(elapsed * 1000)} ms (status {status})")
            data = json.dumps(body).encode("utf-8")
            self.send_response(status)
            self.send_header("content-type", "application/json")
            self.send_header("cache-control", "no-store")
            self.send_header("content-length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return  # sem log por requisicao (2 s x 2 ativos); erros aparecem no worker

    return Handler


class BridgeServer(ThreadingHTTPServer):
    """O pacote MetaTrader5 segura o GIL durante cada chamada ao terminal (medido em 12/11/2026). Com o terminal lento
    (recem-aberto, sincronizando historico), o laco de aceite para junto e a fila padrao (5) enchia: o Windows recusava
    a conexao do worker. Fila maior = o pedido espera alguns segundos em vez de ser recusado."""

    request_queue_size = 64


def make_server(mt5: Any, link: TerminalLink, port: int, slow_seconds: float = 1.0, log: Callable[[str], None] = print) -> ThreadingHTTPServer:
    return BridgeServer((HOST, port), make_handler(mt5, link, slow_seconds, log))


def main() -> None:
    import MetaTrader5 as mt5  # importado aqui para os testes rodarem sem o pacote

    port = int(os.environ.get("MT5_BRIDGE_PORT", "3340"))
    link = TerminalLink(mt5, path=os.environ.get("MT5_TERMINAL_PATH") or None)
    server = make_server(mt5, link, port, log=lambda line: print(line, flush=True))
    print(f"Ponte MT5 em http://{HOST}:{port} (GET /tick?symbol=BBDC3, GET /rates?symbol=BBDC3&from=&to=, GET /health). Ctrl+C encerra.", flush=True)
    link.ensure()
    if mt5.terminal_info() is None:
        print(f"Aviso: MT5 nao respondeu ({mt5.last_error()}). Abra e logue o MT5 na corretora; a ponte tenta de novo a cada 30 s.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        mt5.shutdown()


if __name__ == "__main__":
    main()
