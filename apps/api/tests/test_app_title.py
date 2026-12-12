from misura.api.main import create_app


def test_openapi_title_is_the_product_name() -> None:
    assert create_app().title == "Misura API"
