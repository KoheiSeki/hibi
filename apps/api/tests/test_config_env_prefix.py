import pytest

from misura.core.config import Settings

DEFAULT_URL = "https://example.supabase.co"


def test_settings_read_the_misura_prefix(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MISURA_SUPABASE_URL", "https://new.example.supabase.co")

    assert Settings(_env_file=None).supabase_url == "https://new.example.supabase.co"


def test_settings_do_not_read_the_old_prefix(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("MISURA_SUPABASE_URL", raising=False)
    monkeypatch.setenv("HIBI_SUPABASE_URL", "https://old.example.supabase.co")

    assert Settings(_env_file=None).supabase_url == DEFAULT_URL
