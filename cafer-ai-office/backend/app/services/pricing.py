"""Claude API fiyat tablosu (USD / 1 milyon token) ve maliyet hesabı.

Fiyatlar 2026-11 itibarıyla Anthropic'in yayımladığı liste fiyatlarıdır ve değişebilir;
güncel değerler: https://www.anthropic.com/pricing . Hesaplanan tutarlar TAHMİNDİR —
kesin fatura Anthropic Console'dadır.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Price:
    input: float
    output: float
    cache_read: float | None = None  # None → girdinin %10'u

    def cache_read_rate(self) -> float:
        return self.cache_read if self.cache_read is not None else self.input * 0.1

    def cache_write_rate(self) -> float:
        return self.input * 1.25  # 5 dakikalık önbellek yazımı


PRICES: dict[str, Price] = {
    "claude-opus-5-5": Price(4.0, 20.0, 0.20),
    "claude-sonnet-5-5": Price(2.0, 10.0, 0.10),
    "claude-haiku-5-5": Price(0.10, 0.50),
    "claude-fable-5-2": Price(8.0, 40.0, 0.20),
    # yedek (fallback) modeller yanıtı devralabilir
    "claude-opus-5": Price(5.0, 25.0),
    "claude-opus-4-8": Price(5.0, 25.0),
    "claude-sonnet-5": Price(2.0, 10.0),
}

# Sunucu tarafı web araması: arama başına ek ücret (tahmini; güncel tutar fiyat sayfasındadır)
WEB_SEARCH_USD_PER_REQUEST = 0.01


def price_for(model: str | None, fallback_model: str) -> tuple[Price, bool]:
    """(fiyat, tam_eşleşme_mi). Bilinmeyen model için yapılandırılmış modelin fiyatı kullanılır."""
    if model:
        for key, p in PRICES.items():
            if model == key or model.startswith(key):
                return p, True
    return PRICES.get(fallback_model, PRICES["claude-opus-5-5"]), False


def cost_usd(model: str | None, fallback_model: str, *, input_tokens: int = 0, output_tokens: int = 0,
             cache_read_tokens: int = 0, cache_write_tokens: int = 0, web_search_requests: int = 0) -> float:
    p, _ = price_for(model, fallback_model)
    total = (
        input_tokens * p.input
        + output_tokens * p.output
        + cache_read_tokens * p.cache_read_rate()
        + cache_write_tokens * p.cache_write_rate()
    ) / 1_000_000
    total += web_search_requests * WEB_SEARCH_USD_PER_REQUEST
    return round(total, 6)
