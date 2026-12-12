import importlib

import pytest


def test_the_package_is_named_misura() -> None:
    assert importlib.import_module("misura.api.main")


def test_the_old_package_is_gone() -> None:
    with pytest.raises(ModuleNotFoundError):
        importlib.import_module("hibi")
