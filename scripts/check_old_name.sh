#!/usr/bin/env bash
set -euo pipefail

# 追跡している全ファイルから、古い名前を探す。許可した場所は、allowlist に、
# git の pathspec(`:(exclude)` の後ろ)で書く。macOS 標準の bash 3.2 には mapfile が
# 無いため、while read で配列を作る。
excludes=()
while IFS= read -r line; do
  case "${line}" in '' | '#'*) continue ;; esac
  excludes+=(":(exclude)${line}")
done <scripts/old-name-allowlist.txt

if git grep -n -i -I -E 'hibi' -- . "${excludes[@]}"; then
  echo "古い名前 hibi が、許可していない場所に残っている" >&2
  exit 1
fi
echo "古い名前は残っていない"
