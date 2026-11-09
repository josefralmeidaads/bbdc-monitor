"""Testes da ponte MT5 (ADR-0010) com um terminal falso: rodam sem MetaTrader instalado.

Uso: python -m unittest discover -s apps/mt5-bridge -v
"""

import unittest
from types import SimpleNamespace

from bridge import TerminalLink, tick_payload


class FakeMt5:
    """Imita só o que a ponte usa do pacote oficial MetaTrader5."""

    def __init__(self, connected=True, ticks=None, selectable=("BBDC3", "BBDC3F")):
        self.connected = connected
        self.ticks = ticks or {}
        self.selectable = set(selectable)
        self.selected = []

    def terminal_info(self):
        return SimpleNamespace(connected=self.connected) if self.connected is not None else None

    def symbol_select(self, symbol, enable):
        self.selected.append((symbol, enable))
        return symbol in self.selectable

    def symbol_info_tick(self, symbol):
        return self.ticks.get(symbol)


def tick(last, time_msc, bid=0.0, ask=0.0):
    return SimpleNamespace(last=last, bid=bid, ask=ask, time_msc=time_msc, time=time_msc // 1000)


class TickPayloadTest(unittest.TestCase):
    def test_devolve_ultimo_negocio_com_horario_cru_do_servidor(self):
        mt5 = FakeMt5(ticks={"BBDC3": tick(13.4, 1794244779123, bid=13.39, ask=13.4)})

        status, body = tick_payload(mt5, "BBDC3")

        self.assertEqual(status, 200)
        self.assertEqual(body, {"symbol": "BBDC3", "last": 13.4, "bid": 13.39, "ask": 13.4, "timeMsc": 1794244779123})
        self.assertEqual(mt5.selected, [("BBDC3", True)])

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
        mt5 = FakeMt5(ticks={"BBDC3F": tick(0.0, 1794244779123, bid=13.4, ask=13.45)})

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
