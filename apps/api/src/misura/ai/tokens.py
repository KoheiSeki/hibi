"""検索のために、本文と検索語を語に分ける。

keyword 検索(`misura.modules.captures.search`)と、fake の embedder が、同じ分け方を使う。
"""

import re
import unicodedata

_TOKEN_PATTERN = re.compile(r"[ぁ-ん]+|[ァ-ヶー]+|[一-龯]+|[a-z]+|\d+")


def tokenize_text(text: str) -> list[str]:
    """本文か検索語を、検索に使う語に分ける。

    分ける前に、表記をそろえる(NFKC 正規化と casefold)。半角カナ(`ﾗﾝﾁ`)、全角の数字と
    英字、英字の大文字と小文字は、見た目が違っても同じ語にしたいため。そろえないと、
    「ランチ」で `ﾗﾝﾁ` が、「suica」で `Suica` が見つからない。
    本文と検索語の両方を、この関数で分けるので、両方に同じそろえ方がかかる。

    語は、ひらがな、カタカナ(長音を含む)、漢字、英字(a から z)、数字の、それぞれの
    連なり。形態素解析はしないので、「牛乳を買う」は「牛乳」「を」「買」「う」になる。
    記号と空白は、語にならない。

    次のものは、そろえても一致しない。semantic 検索が受け持つ。
    読みと漢字(`ぎゅうにゅう` と `牛乳`)、ひらがなとカタカナ(`こーひー` と
    `コーヒー`)、別の言葉(`スイカ` と `Suica`、`珈琲` と `コーヒー`)。ハイフンで分かれる語
    (`Wi-Fi` は `wi` と `fi` になり、`wifi` とは一致しない)。漢字の連なりが 1 語に
    なること(`医者` と `歯医者` は別の語)。

    Args:
        text: 本文か検索語。

    Returns:
        語の列。出た順。語が 1 つも無ければ空のリスト。
    """

    return _TOKEN_PATTERN.findall(unicodedata.normalize("NFKC", text).casefold())
