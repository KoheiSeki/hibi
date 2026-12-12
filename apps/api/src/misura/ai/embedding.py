"""Capture の embedding の型と、次元と版の定数。

provider、fake、DB の列(`app.capture_embeddings.embedding`)、評価の既定の次元が、
同じ定数を読む。
"""

from dataclasses import dataclass
from typing import Protocol

# DB の列の次元と、check 制約の値と合わせる。変えるときは、migration と版を一緒に変える
CAPTURE_EMBED_DIMENSIONS = 256
# 次元かモデルを変えたら上げる。検索は、版の違う embedding を比べない
CAPTURE_EMBED_VERSION = "capture-embed-v2"


@dataclass(frozen=True, slots=True)
class Embedding:
    """本文から作った embedding と、その作り方。

    Attributes:
        vector: ベクトル。長さは `dimensions` と同じ。
        model: 作ったモデルの名前。fake は `capture-embed-fake-v1`。
        dimensions: 次元数。
        version: 次元やモデルを変えたときに上げる版。版の違う embedding は比べない。
    """

    vector: tuple[float, ...]
    model: str
    dimensions: int
    version: str


@dataclass
class EmbeddingProviderError(Exception):
    """embedding を作れなかったことを表す。

    provider の一時的な障害(timeout、接続失敗、429、5xx)と、求めた次元と違うベクトルが
    返ってきたときに使う。再試行するかは、呼び出し側(job の retry)が決める。
    """

    pass


class TextEmbedder(Protocol):
    async def embed_text(self, text: str) -> Embedding:
        """本文を embedding にする。

        Args:
            text: embedding にする本文。

        Returns:
            ベクトルと、モデル名、次元数、版。

        Raises:
            EmbeddingProviderError: embedding を作れなかったとき。
        """
        ...
