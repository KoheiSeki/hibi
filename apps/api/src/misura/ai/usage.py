"""LLM の呼び出しにかかった量を数える。

評価のレポートで、モデルごとの費用と、壊れた出力の多さを比べるのに使う。
"""

from dataclasses import dataclass


@dataclass
class LlmUsage:
    """LLM の呼び出し回数と、トークン数の合計を数える入れ物。

    評価の集計で、予測のトークン数を 1件ずつ足していく。そのため frozenにしない。
    トークン数は、1 回でも数が分からない呼び出しがあれば、以後ずっと None にする。
    分からない回を 0 として足すと、実際より少ない合計を、正しい値のように見せてしまうため。

    Attributes:
        calls: LLM を呼んで、応答を受け取った回数。
        input_tokens: 入力のトークン数の合計。数が分からない呼び出しが 1 回でもあれば None。
        output_tokens: 出力のトークン数の合計。数が分からない呼び出しが 1 回でもあれば None。
    """

    calls: int = 0
    input_tokens: int | None = 0
    output_tokens: int | None = 0

    def add(self, *, input_tokens: int | None, output_tokens: int | None) -> None:
        """1 回の呼び出しの量を足す。

        Args:
            input_tokens: この呼び出しの入力のトークン数。サーバーが usage を返さなければ None。
            output_tokens: この呼び出しの出力のトークン数。サーバーが usage を返さなければ None。
        """

        self.calls += 1
        self.input_tokens = _add_known(self.input_tokens, input_tokens)
        self.output_tokens = _add_known(self.output_tokens, output_tokens)


def _add_known(total: int | None, value: int | None) -> int | None:
    """どちらかが None なら None、どちらも数なら和を返す。"""

    if total is None or value is None:
        return None
    return total + value
