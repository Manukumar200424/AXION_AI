import pytest
from app.tools import safe_calculate

def test_safe_calculate():
    assert safe_calculate("2 + 3 * 4") == 14
    assert safe_calculate("(10 - 4) / 2") == 3

def test_rejects_code():
    with pytest.raises(ValueError):
        safe_calculate("__import__('os').system('whoami')")
