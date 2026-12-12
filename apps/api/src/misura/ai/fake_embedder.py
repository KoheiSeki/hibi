"""ネットワークを使わない、`TextEmbedder` の fake。

API キーが無いときと、テストで使う。意味検索の順位を、計算せずに分かるようにするのが
目的で、本物の意味は持たない。
"""

import hashlib

from misura.ai.embedding import (
    CAPTURE_EMBED_DIMENSIONS,
    CAPTURE_EMBED_VERSION,
    Embedding,
)
from misura.ai.tokens import tokenize_text

CAPTURE_EMBED_FAKE_MODEL = "capture-embed-fake-v1"


class FakeTextEmbedder:
    """決まった文には固定のベクトルを、それ以外には語の hash のベクトルを返す。

    固定のベクトルは one-hot にする。同じ位置のベクトルどうしの cosine 類似度は 1、違う
    位置のものは 0 になるので、順位を計算せずに分かる。「牛乳を買う」と「ミルク」、
    「あとで読む記事」と「読みもの」は、語が重ならないのに同じベクトルにして、意味検索
    だけが見つけられる例にする。固定のベクトルは、本文が完全に一致したときだけ使う。
    """

    async def embed_text(self, text: str) -> Embedding:
        """本文を、固定のベクトルか、語の hash のベクトルにする。

        Args:
            text: embedding にする本文。

        Returns:
            本番と同じ次元と版の embedding。モデル名は fake のもの。
        """

        if text in ["牛乳を買う", "ミルク"]:
            vector = _one_hot(0)
        elif text in ["あとで読む記事", "読みもの"]:
            vector = _one_hot(1)
        elif text in ["ランチ 1200 円"]:
            vector = _one_hot(2)
        else:
            vector = _hash_vector(text)
        return Embedding(
            vector=vector,
            model=CAPTURE_EMBED_FAKE_MODEL,
            dimensions=CAPTURE_EMBED_DIMENSIONS,
            version=CAPTURE_EMBED_VERSION,
        )


def _one_hot(index: int) -> tuple[float, ...]:
    """`index` の位置だけが 1 で、残りが 0 のベクトルを、本番の次元で作る。

    次元を直書きすると、本番の次元を変えるたびに、固定のベクトルを書き直すことになる。
    """

    return tuple(1.0 if i == index else 0.0 for i in range(CAPTURE_EMBED_DIMENSIONS))


def _hash_vector(text: str) -> tuple[float, ...]:
    """本文の語を hash で箱に振り分け、箱ごとの出現数を数えたベクトルを返す。

    意味は持たない。語が同じ本文は近く、違う本文は遠くなるだけ。次元が小さいと、別の
    語が同じ箱に入って、無関係な本文が近くなる。256 次元では起きにくい。
    """

    counts = [0.0] * CAPTURE_EMBED_DIMENSIONS
    for token in tokenize_text(text):
        counts[_token_index(token)] += 1
    return tuple(counts)


def _token_index(token: str) -> int:
    """語を、0 以上、次元数未満の整数(箱の番号)にする。

    Python の `hash()` は、実行のたびに値が変わる。sha256 の先頭 4 バイトを使い、同じ語が
    いつも同じ箱に入るようにする。結果が、実行のたびに変わらないテストにするため。
    """

    digest = hashlib.sha256(token.encode("utf-8")).digest()
    return int.from_bytes(digest[:4], "big") % CAPTURE_EMBED_DIMENSIONS
