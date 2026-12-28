"""Códigos de clase: formato ABC-1234, generación y normalización.

Vive aparte para que share_service y activity_service compartan la misma regla
sin importarse entre sí.
"""

from __future__ import annotations

import secrets

# Sin I ni O: se confunden con 1 y 0 al dictarlo en clase.
LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"
DIGITS = "0123456789"


def generate_code() -> str:
    """Código ABC-1234: tres letras, guion y cuatro cifras, igual que el frontend."""
    letters = "".join(secrets.choice(LETTERS) for _ in range(3))
    digits = "".join(secrets.choice(DIGITS) for _ in range(4))
    return f"{letters}-{digits}"


def normalize_code(raw: str) -> str:
    """Mayúsculas, sin espacios y con el guion repuesto si el alumno lo omitió."""
    code = "".join(raw.split()).upper()
    if "-" not in code and len(code) == 7:
        code = f"{code[:3]}-{code[3:]}"
    return code
