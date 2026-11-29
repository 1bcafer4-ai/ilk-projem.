"""Türkçe metin yardımcıları."""
from __future__ import annotations

import re

_TR = str.maketrans({"ı": "i", "İ": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g", "ü": "u", "Ü": "u",
                     "ö": "o", "Ö": "o", "ç": "c", "Ç": "c", "â": "a", "î": "i", "û": "u"})


def normalize(text: str) -> str:
    """Küçük harfe çevirir ve Türkçe karakterleri ASCII karşılıklarına indirger."""
    text = (text or "").translate(_TR).lower()
    return re.sub(r"[^a-z0-9%.,+\-*/ ]+", " ", text)
