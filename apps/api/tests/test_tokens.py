import pytest

from misura.ai.tokens import tokenize_text


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("牛乳を買う", ["牛乳", "を", "買", "う"]),
        ("ランチ 1200 円", ["ランチ", "1200", "円"]),
        ("コーヒーを飲む", ["コーヒー", "を", "飲", "む"]),
        ("", []),
        ("!?、。", []),
    ],
    ids=["hiragana_and_kanji", "katakana_and_digits", "long_vowel_mark", "empty", "symbols_only"],
)
def test_tokenize_text_keeps_the_existing_splits(text: str, expected: list[str]) -> None:
    # 正規化を足しても、日本語の語の分け方は変えない。保存済みの結果と順位が変わらないように
    assert tokenize_text(text) == expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("ﾗﾝﾁ", ["ランチ"]),
        ("ﾊﾞｽ", ["バス"]),
    ],
    ids=["plain", "voiced_mark"],
)
def test_tokenize_text_folds_half_width_katakana(text: str, expected: list[str]) -> None:
    # 濁点つきの半角カナは、2 文字が 1 文字の全角カナにまとまる
    assert tokenize_text(text) == expected


# 全角の文字は、ruff の RUF001 に引っかかるので、コードポイントで書く
@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("\uff11\uff12\uff10\uff10円", ["1200", "円"]),
        ("\uff33\uff35\uff29\uff23\uff21", ["suica"]),
    ],
    ids=["digits", "letters"],
)
def test_tokenize_text_folds_full_width_digits_and_letters(text: str, expected: list[str]) -> None:
    assert tokenize_text(text) == expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Suicaに3000円チャージ", ["suica", "に", "3000", "円", "チャージ"]),
        ("SUICA", ["suica"]),
        ("suica", ["suica"]),
    ],
    ids=["mixed_with_japanese", "upper_case", "lower_case"],
)
def test_tokenize_text_makes_latin_words_searchable(text: str, expected: list[str]) -> None:
    # 大文字と小文字は同じ語にする。英字を語にしないと、英字だけの検索語は何にも一致しない
    assert tokenize_text(text) == expected


def test_tokenize_text_splits_a_hyphenated_word() -> None:
    # 既知の限界: ハイフンで 2 語に分かれるので、「wifi」とは一致しない
    assert tokenize_text("Wi-Fi のパスワード") == ["wi", "fi", "の", "パスワード"]
