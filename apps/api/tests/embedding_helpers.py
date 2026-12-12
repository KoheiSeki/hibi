"""embedding を使うテストが共有する、ベクトルを作る補助。"""

from misura.ai.embedding import CAPTURE_EMBED_DIMENSIONS


def one_hot(index: int) -> tuple[float, ...]:
    """本番の次元で、`index` の位置だけが 1 で、残りが 0 のベクトルを返す。

    fake の embedder の固定ベクトルは、これと同じ形。次元を tuple の直書きにすると、本番の
    次元を変えるたびに、テストを書き直すことになる。
    """

    return tuple(1.0 if i == index else 0.0 for i in range(CAPTURE_EMBED_DIMENSIONS))
