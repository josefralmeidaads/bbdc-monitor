"""Testes da ponte MT5 (ADR-0010) com um terminal falso: rodam sem MetaTrader instalado.

Uso: python -m unittest discover -s apps/mt5-bridge -v
"""

import calendar
import socket
import threading
import time
import unittest
import urllib.request
from types import SimpleNamespace

from bridge import TerminalLink, make_server, rates_payload, tick_payload

COPY_TICKS_TRADE = 2  # valores do pacote oficial; o fake só precisa expor as constantes
SYMBOL_CHART_MODE_BID = 0
SYMBOL_CHART_MODE_LAST = 1


def server_msc(day, hh, mm, ss, ms=0):
    """Horário do servidor da corretora (Brasília) gravado "como se fosse UTC", em ms — como o MT5 devolve."""
    return calendar.timegm((2026, 11, day, hh, mm, ss)) * 1000 + ms


class FakeMt5:
    """Imita só o que a ponte usa do pacote oficial MetaTrader5."""

    COPY_TICKS_TRADE = COPY_TICKS_TRADE
    SYMBOL_CHART_MODE_LAST = SYMBOL_CHART_MODE_LAST
    TIMEFRAME_M1 = 1

    def __init__(self, connected=True, ticks=None, trades=None, selectable=("BBDC3", "BBDC3F"), ticks_fail=False, bars=None,
                 rates_fail=False, chart_mode=SYMBOL_CHART_MODE_LAST, session_deals=None):
        self.connected = connected
        self.ticks = ticks or {}
        self.trades = trades or {}
        self.selectable = set(selectable)
        self.selected = []
        self.range_calls = []
        self.ticks_fail = ticks_fail
        self.bars = bars or {}
        self.rates_fail = rates_fail
        self.session_deals = session_deals or {}
        self.chart_mode = chart_mode
        self.rates_calls = []

    def terminal_info(self):
        return SimpleNamespace(connected=self.connected) if self.connected is not None else None

    def symbol_select(self, symbol, enable):
        self.selected.append((symbol, enable))
        return symbol in self.selectable

    def symbol_info(self, symbol):
        return SimpleNamespace(chart_mode=self.chart_mode, session_deals=self.session_deals.get(symbol)) if symbol in self.selectable else None

    def symbol_info_tick(self, symbol):
        return self.ticks.get(symbol)

    def copy_ticks_range(self, symbol, date_from, date_to, flags):
        """Como o oficial: ticks com `date_from <= time <= date_to` (segundos), em ordem cronológica."""
        self.range_calls.append((symbol, date_from, date_to, flags))
        if self.ticks_fail:
            return None
        rows = self.trades.get(symbol, []) if flags == COPY_TICKS_TRADE else []
        return [r for r in rows if date_from <= r["time"] <= date_to]

    def copy_rates_range(self, symbol, timeframe, date_from, date_to):
        """Como o oficial: barras com `date_from <= time <= date_to` (segundos do servidor), em ordem."""
        self.rates_calls.append((symbol, timeframe, date_from, date_to))
        if self.rates_fail:
            return None
        return [b for b in self.bars.get(symbol, []) if date_from <= b["time"] <= date_to]

    def copy_rates_from_pos(self, symbol, timeframe, start, count):
        """Barra M1 do ultimo negocio, como o terminal com chart_mode LAST; `bars` sobrepoe (ex.: leilao somado)."""
        if self.rates_fail:
            return None
        if symbol in self.bars:
            return self.bars[symbol][-count:]
        rows = self.trades.get(symbol, [])
        if not rows:
            return []
        last = rows[-1]
        minute = last["time"] - last["time"] % 60
        return [{"time": minute, "close": last["last"]}]


def tick(last, time_msc, bid=0.0, ask=0.0):
    return SimpleNamespace(last=last, bid=bid, ask=ask, time_msc=time_msc, time=time_msc // 1000)


def trade(last, time_msc):
    return {"time": time_msc // 1000, "time_msc": time_msc, "last": last, "bid": 0.0, "ask": 0.0}


class TickPayloadTest(unittest.TestCase):
    def test_devolve_ultimo_negocio_com_horario_cru_do_servidor(self):
        at = server_msc(10, 14, 32, 59, 123)
        mt5 = FakeMt5(ticks={"BBDC3": tick(13.4, at, bid=13.39, ask=13.4)}, trades={"BBDC3": [trade(13.4, at)]})

        status, body = tick_payload(mt5, "BBDC3")

        self.assertEqual(status, 200)
        self.assertEqual(body, {"symbol": "BBDC3", "last": 13.4, "bid": 13.39, "ask": 13.4, "timeMsc": at})
        self.assertEqual(mt5.selected, [("BBDC3", True)])

    def test_horario_e_do_ultimo_negocio_nao_da_mudanca_de_bid_ask(self):
        # Visto em 09/11/2026: tick às 18:25:10 (só bid/ask mudou) com último negócio às 18:06:14.
        mt5 = FakeMt5(
            ticks={"BBDC3": tick(13.42, server_msc(9, 18, 25, 10), bid=13.41, ask=13.43)},
            trades={"BBDC3": [trade(13.40, server_msc(9, 18, 5, 59, 500)), trade(13.42, server_msc(9, 18, 6, 14, 250))]},
        )

        status, body = tick_payload(mt5, "BBDC3")

        self.assertEqual(status, 200)
        self.assertEqual(body["timeMsc"], server_msc(9, 18, 6, 14, 250))
        self.assertEqual(body["last"], 13.42)
        self.assertEqual((body["bid"], body["ask"]), (13.41, 13.43))
        self.assertTrue(all(call[3] == COPY_TICKS_TRADE for call in mt5.range_calls))

    def test_negocio_raro_no_fracionario_ainda_e_encontrado_horas_depois(self):
        mt5 = FakeMt5(
            ticks={"BBDC3F": tick(13.45, server_msc(10, 15, 0, 0), bid=13.4, ask=13.45)},
            trades={"BBDC3F": [trade(13.38, server_msc(10, 11, 20, 5))]},
        )

        status, body = tick_payload(mt5, "BBDC3F")

        self.assertEqual((status, body["last"], body["timeMsc"]), (200, 13.38, server_msc(10, 11, 20, 5)))

    def test_leilao_de_fechamento_e_achado_mesmo_com_relogio_do_tick_parado(self):
        # Visto em 10/11/2026 07h50: tick com horario 17:54:00, mas o ultimo negocio foi o leilao das 18:05:31.
        mt5 = FakeMt5(
            ticks={"BBDC3": tick(13.42, server_msc(9, 17, 54, 0), bid=13.38, ask=13.51)},
            trades={"BBDC3": [trade(13.40, server_msc(9, 17, 53, 52, 539)), trade(13.39, server_msc(9, 17, 54, 52, 957)),
                              trade(13.42, server_msc(9, 18, 5, 31, 588))]},
            # O terminal poe o leilao (fora do horario da sessao, que acaba 17:55) dentro da barra das 17:54.
            bars={"BBDC3": [{"time": server_msc(9, 17, 54, 0) // 1000, "close": 13.42}]},
        )

        status, body = tick_payload(mt5, "BBDC3")

        self.assertEqual((status, body["last"], body["timeMsc"]), (200, 13.42, server_msc(9, 18, 5, 31, 588)))

    def test_negocio_de_pregao_anterior_volta_com_o_horario_real_dele(self):
        # Pre-abertura: o worker classifica a idade (ULTIMO_FECHAMENTO); a ponte so nao pode mentir o horario.
        mt5 = FakeMt5(
            ticks={"BBDC3F": tick(13.38, server_msc(10, 9, 45, 0), bid=13.38, ask=13.49)},
            trades={"BBDC3F": [trade(13.38, server_msc(9, 18, 5, 37, 745))]},
        )

        self.assertEqual(tick_payload(mt5, "BBDC3F")[1]["timeMsc"], server_msc(9, 18, 5, 37, 745))

    def test_barra_sem_ticks_ainda_usa_fechamento_da_barra_com_inicio_do_minuto(self):
        # Barra ja existe mas os ticks dela ainda nao vieram (lacuna ou 1a barra do dia): idade conservadora.
        mt5 = FakeMt5(
            ticks={"BBDC3": tick(13.42, server_msc(9, 17, 54, 0))},
            trades={"BBDC3": []},
            bars={"BBDC3": [{"time": server_msc(9, 18, 5, 0) // 1000, "close": 13.42}]},
        )

        self.assertEqual(tick_payload(mt5, "BBDC3")[1], {"symbol": "BBDC3", "last": 13.42, "bid": 0.0, "ask": 0.0, "timeMsc": server_msc(9, 18, 5, 0)})

    def test_barras_feitas_de_bid_nunca_viram_preco(self):
        # Corretora com grafico por BID: a barra nao marca negocio e o fallback devolveria bid como preco.
        mt5 = FakeMt5(
            ticks={"BBDC3": tick(13.42, server_msc(10, 14, 0, 0), bid=13.41, ask=13.43)},
            bars={"BBDC3": [{"time": server_msc(10, 14, 0, 0) // 1000, "close": 13.41}]},
            chart_mode=SYMBOL_CHART_MODE_BID,
        )

        self.assertEqual(tick_payload(mt5, "BBDC3"), (503, {"error": "CHART_MODE_NOT_LAST"}))

    def test_last_zerado_no_tick_nao_esconde_o_negocio_do_historico(self):
        # Virada de sessao: o tick pode vir com last 0, mas o ultimo negocio continua no historico.
        mt5 = FakeMt5(
            ticks={"BBDC3": tick(0.0, server_msc(10, 9, 50, 0), bid=13.38, ask=13.51)},
            trades={"BBDC3": [trade(13.42, server_msc(9, 18, 5, 31, 588))]},
        )

        status, body = tick_payload(mt5, "BBDC3")

        self.assertEqual((status, body["last"], body["timeMsc"]), (200, 13.42, server_msc(9, 18, 5, 31, 588)))

    def test_falha_ao_ler_barras_e_503(self):
        mt5 = FakeMt5(ticks={"BBDC3": tick(13.42, server_msc(10, 14, 0, 0))}, rates_fail=True)

        self.assertEqual(tick_payload(mt5, "BBDC3"), (503, {"error": "TICKS_UNAVAILABLE"}))

    def test_falha_ao_ler_ticks_e_503_nao_sem_negocio(self):
        mt5 = FakeMt5(ticks={"BBDC3": tick(13.42, server_msc(10, 14, 0, 0))}, trades={"BBDC3": [trade(13.42, server_msc(10, 13, 59, 58))]}, ticks_fail=True)

        self.assertEqual(tick_payload(mt5, "BBDC3"), (503, {"error": "TICKS_UNAVAILABLE"}))

    def test_so_aceita_os_simbolos_do_plano(self):
        status, body = tick_payload(FakeMt5(), "PETR4")

        self.assertEqual((status, body), (400, {"error": "SYMBOL_NOT_ALLOWED"}))

    def test_terminal_desconectado_e_503(self):
        self.assertEqual(tick_payload(FakeMt5(connected=False), "BBDC3"), (503, {"error": "TERMINAL_NOT_CONNECTED"}))
        self.assertEqual(tick_payload(FakeMt5(connected=None), "BBDC3"), (503, {"error": "TERMINAL_NOT_CONNECTED"}))

    def test_simbolo_ausente_na_corretora_e_404(self):
        status, body = tick_payload(FakeMt5(selectable=()), "BBDC3")

        self.assertEqual((status, body), (404, {"error": "SYMBOL_NOT_FOUND"}))

    def test_sem_negocio_no_dia_nao_inventa_preco(self):
        mt5 = FakeMt5(ticks={"BBDC3F": tick(0.0, server_msc(10, 10, 5, 0), bid=13.4, ask=13.45)})

        self.assertEqual(tick_payload(mt5, "BBDC3F"), (404, {"error": "NO_TRADES"}))
        self.assertEqual(mt5.range_calls, [])  # sem barra, nem procura ticks

    def test_sem_tick_e_404(self):
        self.assertEqual(tick_payload(FakeMt5(ticks={}), "BBDC3"), (404, {"error": "NO_TRADES"}))


def bar(minute_msc, o, h, l, c, real_volume, tick_volume=10):
    return {"time": minute_msc // 1000, "open": o, "high": h, "low": l, "close": c, "real_volume": real_volume, "tick_volume": tick_volume}


class RatesPayloadTest(unittest.TestCase):
    def test_devolve_barras_m1_com_horario_cru_e_volume_negociado(self):
        mt5 = FakeMt5(bars={"BBDC3": [bar(server_msc(10, 10, 3, 0), 13.48, 13.52, 13.48, 13.52, 485700), bar(server_msc(10, 10, 4, 0), 13.52, 13.54, 13.51, 13.54, 58800)]})
        start, end = server_msc(10, 10, 0, 0) // 1000, server_msc(10, 10, 5, 0) // 1000

        status, body = rates_payload(mt5, "BBDC3", str(start), str(end))

        self.assertEqual(status, 200)
        self.assertEqual(body["symbol"], "BBDC3")
        self.assertEqual(body["bars"], [
            {"time": server_msc(10, 10, 3, 0) // 1000, "open": 13.48, "high": 13.52, "low": 13.48, "close": 13.52, "volume": 485700},
            {"time": server_msc(10, 10, 4, 0) // 1000, "open": 13.52, "high": 13.54, "low": 13.51, "close": 13.54, "volume": 58800},
        ])
        self.assertEqual(mt5.rates_calls, [("BBDC3", mt5.TIMEFRAME_M1, start, end)])

    def test_sem_barras_no_intervalo_e_lista_vazia(self):
        self.assertEqual(rates_payload(FakeMt5(), "BBDC3", "100", "200"), (200, {"symbol": "BBDC3", "bars": [], "session": None}))

    # 10/11/2026: o MT5 informa 8.151 negocios no pregao (`session_deals`), a "Qtd. Negociada 8.151K" da corretora.
    # A soma do tick_volume das barras (4.323) NAO e esse numero, por isso o campo do simbolo.
    def test_traz_os_negocios_do_pregao_com_o_horario_da_ultima_barra(self):
        last = bar(server_msc(10, 18, 5, 0), 13.31, 13.31, 13.31, 13.31, 964700)
        mt5 = FakeMt5(bars={"BBDC3": [last]}, session_deals={"BBDC3": 8151})

        status, body = rates_payload(mt5, "BBDC3", str(server_msc(10, 18, 0, 0) // 1000), str(server_msc(10, 18, 6, 0) // 1000))

        self.assertEqual(status, 200)
        self.assertEqual(body["session"], {"deals": 8151, "lastBarTime": last["time"]})

    def test_parametros_invalidos_sao_400(self):
        mt5 = FakeMt5()
        self.assertEqual(rates_payload(mt5, "BBDC3", "abc", "200"), (400, {"error": "INVALID_RANGE"}))
        self.assertEqual(rates_payload(mt5, "BBDC3", "300", "200"), (400, {"error": "INVALID_RANGE"}))
        self.assertEqual(rates_payload(mt5, "BBDC3", "0", str(32 * 86400)), (400, {"error": "INVALID_RANGE"}))  # no maximo 31 dias
        self.assertEqual(mt5.rates_calls, [])

    def test_mesmas_travas_do_tick(self):
        self.assertEqual(rates_payload(FakeMt5(), "PETR4", "100", "200"), (400, {"error": "SYMBOL_NOT_ALLOWED"}))
        self.assertEqual(rates_payload(FakeMt5(connected=False), "BBDC3", "100", "200"), (503, {"error": "TERMINAL_NOT_CONNECTED"}))
        self.assertEqual(rates_payload(FakeMt5(chart_mode=SYMBOL_CHART_MODE_BID), "BBDC3", "100", "200"), (503, {"error": "CHART_MODE_NOT_LAST"}))
        self.assertEqual(rates_payload(FakeMt5(rates_fail=True), "BBDC3", "100", "200"), (503, {"error": "RATES_UNAVAILABLE"}))


class InitCounter(FakeMt5):
    def __init__(self, connected):
        super().__init__(connected=connected)
        self.init_calls = []

    def initialize(self, **kwargs):
        self.init_calls.append(kwargs)
        return False


class TerminalLinkTest(unittest.TestCase):
    def test_terminal_conectado_nunca_reinicializa(self):
        mt5 = InitCounter(connected=True)
        link = TerminalLink(mt5, clock=lambda: 0.0)

        link.ensure()

        self.assertEqual(mt5.init_calls, [])

    def test_sem_terminal_tenta_no_maximo_a_cada_30_s_com_limite_de_5_s(self):
        mt5 = InitCounter(connected=None)
        now = [100.0]
        link = TerminalLink(mt5, path="C:/MT5/terminal64.exe", clock=lambda: now[0])

        link.ensure()
        now[0] = 129.0
        link.ensure()
        now[0] = 130.0
        link.ensure()

        self.assertEqual(mt5.init_calls, [{"timeout": 5000, "path": "C:/MT5/terminal64.exe"}] * 2)


class SlowRatesMt5(FakeMt5):
    """Terminal lento (recem-aberto, sincronizando historico): `copy_rates_range` demora."""

    def __init__(self, delay, **kwargs):
        super().__init__(**kwargs)
        self.delay = delay

    def copy_rates_range(self, *args):
        time.sleep(self.delay)
        return super().copy_rates_range(*args)


class BridgeServerTest(unittest.TestCase):
    """Sessao 17 (12/11/2026): o pacote MetaTrader5 segura o GIL durante a chamada (medido: outra thread parada pelos
    0,045 s de uma leitura de 5 dias de ticks). Com o terminal lento, o laco que aceita conexoes para junto; a fila do
    socket (5 no ThreadingHTTPServer) enchia e o Windows respondia "connection refused" ao worker."""

    def test_ponte_ocupada_nao_recusa_conexoes_simultaneas_do_worker(self):
        server = make_server(FakeMt5(), TerminalLink(FakeMt5(), clock=lambda: 0.0), port=0)
        port = server.server_address[1]
        clients, refused = [], 0
        try:
            # Sem serve_forever: o laco de aceite esta parado, como durante uma chamada lenta que segura o GIL.
            for _ in range(20):
                try:
                    clients.append(socket.create_connection(("127.0.0.1", port), timeout=1))
                except OSError:
                    refused += 1
        finally:
            for c in clients:
                c.close()
            server.server_close()
        self.assertEqual(refused, 0)

    def test_chamada_lenta_ao_terminal_fica_registrada_com_rota_ativo_e_duracao(self):
        lines = []
        server = make_server(SlowRatesMt5(0.12, bars=[]), TerminalLink(FakeMt5(), clock=lambda: 0.0), port=0, slow_seconds=0.05, log=lines.append)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            port = server.server_address[1]
            urllib.request.urlopen(f"http://127.0.0.1:{port}/rates?symbol=BBDC3&from=0&to=60", timeout=5).read()
            urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=5).read()  # rapida: nao registra
        finally:
            server.shutdown()
            server.server_close()
        self.assertEqual(len(lines), 1)
        self.assertRegex(lines[0], r"/rates BBDC3 .*\d+ ms .*200")


if __name__ == "__main__":
    unittest.main()
