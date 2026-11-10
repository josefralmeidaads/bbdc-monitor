"""Testes da ponte MT5 (ADR-0010) com um terminal falso: rodam sem MetaTrader instalado.

Uso: python -m unittest discover -s apps/mt5-bridge -v
"""

import calendar
import unittest
from types import SimpleNamespace

from bridge import TerminalLink, tick_payload

COPY_TICKS_TRADE = 2  # valor do pacote oficial; o fake só precisa expor a constante


def srv(day, hh, mm, ss, ms=0):
    """Horário do servidor da corretora (Brasília) gravado "como se fosse UTC", em ms — como o MT5 devolve."""
    return calendar.timegm((2026, 11, day, hh, mm, ss)) * 1000 + ms


class FakeMt5:
    """Imita só o que a ponte usa do pacote oficial MetaTrader5."""

    COPY_TICKS_TRADE = COPY_TICKS_TRADE

    def __init__(self, connected=True, ticks=None, trades=None, selectable=("BBDC3", "BBDC3F"), ticks_fail=False):
        self.connected = connected
        self.ticks = ticks or {}
        self.trades = trades or {}
        self.selectable = set(selectable)
        self.selected = []
        self.range_calls = []
        self.ticks_fail = ticks_fail

    def terminal_info(self):
        return SimpleNamespace(connected=self.connected) if self.connected is not None else None

    def symbol_select(self, symbol, enable):
        self.selected.append((symbol, enable))
        return symbol in self.selectable

    def symbol_info_tick(self, symbol):
        return self.ticks.get(symbol)

    def copy_ticks_range(self, symbol, date_from, date_to, flags):
        """Como o oficial: ticks com `date_from <= time <= date_to` (segundos), em ordem cronológica."""
        self.range_calls.append((symbol, date_from, date_to, flags))
        if self.ticks_fail:
            return None
        rows = self.trades.get(symbol, []) if flags == COPY_TICKS_TRADE else []
        return [r for r in rows if date_from <= r["time"] <= date_to]


def tick(last, time_msc, bid=0.0, ask=0.0):
    return SimpleNamespace(last=last, bid=bid, ask=ask, time_msc=time_msc, time=time_msc // 1000)


def trade(last, time_msc):
    return {"time": time_msc // 1000, "time_msc": time_msc, "last": last, "bid": 0.0, "ask": 0.0}


class TickPayloadTest(unittest.TestCase):
    def test_devolve_ultimo_negocio_com_horario_cru_do_servidor(self):
        at = srv(10, 14, 32, 59, 123)
        mt5 = FakeMt5(ticks={"BBDC3": tick(13.4, at, bid=13.39, ask=13.4)}, trades={"BBDC3": [trade(13.4, at)]})

        status, body = tick_payload(mt5, "BBDC3")

        self.assertEqual(status, 200)
        self.assertEqual(body, {"symbol": "BBDC3", "last": 13.4, "bid": 13.39, "ask": 13.4, "timeMsc": at})
        self.assertEqual(mt5.selected, [("BBDC3", True)])

    def test_horario_e_do_ultimo_negocio_nao_da_mudanca_de_bid_ask(self):
        # Visto em 09/11/2026: tick às 18:25:10 (só bid/ask mudou) com último negócio às 18:06:14.
        mt5 = FakeMt5(
            ticks={"BBDC3": tick(13.42, srv(9, 18, 25, 10), bid=13.41, ask=13.43)},
            trades={"BBDC3": [trade(13.40, srv(9, 18, 5, 59, 500)), trade(13.42, srv(9, 18, 6, 14, 250))]},
        )

        status, body = tick_payload(mt5, "BBDC3")

        self.assertEqual(status, 200)
        self.assertEqual(body["timeMsc"], srv(9, 18, 6, 14, 250))
        self.assertEqual(body["last"], 13.42)
        self.assertEqual((body["bid"], body["ask"]), (13.41, 13.43))
        self.assertTrue(all(call[3] == COPY_TICKS_TRADE for call in mt5.range_calls))

    def test_negocio_raro_no_fracionario_ainda_e_encontrado_horas_depois(self):
        mt5 = FakeMt5(
            ticks={"BBDC3F": tick(13.45, srv(10, 15, 0, 0), bid=13.4, ask=13.45)},
            trades={"BBDC3F": [trade(13.38, srv(10, 11, 20, 5))]},
        )

        status, body = tick_payload(mt5, "BBDC3F")

        self.assertEqual((status, body["last"], body["timeMsc"]), (200, 13.38, srv(10, 11, 20, 5)))

    def test_negocio_de_outro_pregao_nao_vale_como_cotacao_de_hoje(self):
        # Pré-abertura de 10/11: o último negócio é de 06/11 (mais de 24 h antes) ⇒ sem negócio.
        mt5 = FakeMt5(
            ticks={"BBDC3": tick(13.42, srv(10, 9, 45, 0), bid=13.4, ask=13.44)},
            trades={"BBDC3": [trade(13.42, srv(6, 17, 59, 0))]},
        )

        self.assertEqual(tick_payload(mt5, "BBDC3"), (404, {"error": "NO_TRADES"}))

    def test_falha_ao_ler_ticks_e_503_nao_sem_negocio(self):
        mt5 = FakeMt5(ticks={"BBDC3": tick(13.42, srv(10, 14, 0, 0))}, ticks_fail=True)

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
        mt5 = FakeMt5(ticks={"BBDC3F": tick(0.0, srv(10, 10, 5, 0), bid=13.4, ask=13.45)})

        self.assertEqual(tick_payload(mt5, "BBDC3F"), (404, {"error": "NO_TRADES"}))

    def test_sem_tick_e_404(self):
        self.assertEqual(tick_payload(FakeMt5(ticks={}), "BBDC3"), (404, {"error": "NO_TRADES"}))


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


if __name__ == "__main__":
    unittest.main()
