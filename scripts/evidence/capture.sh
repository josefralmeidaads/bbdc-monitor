#!/usr/bin/env bash
# Captura e mede páginas estáticas em larguras exatas (Git Bash no Windows; requer Chrome e ffmpeg).
#   capture.sh shot <arquivo.png> <largura> <altura> <url-da-pagina>
#   capture.sh measure <largura> <url-da-pagina-com-?measure=1>   -> imprime vw=..;sw=.. (sw<=vw = sem overflow)
# A página precisa enviar parent.postMessage("vw=..;sw=..") quando ?measure=1 (o protótipo já faz).
set -euo pipefail
CHROME="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
HERE="$(cd "$(dirname "$0")" && pwd)"
HARNESS="file:///$(cygpath -m "$HERE/harness.html")"
PROFILE="${TMPDIR:-/tmp}/bbdc-chrome-profile"
enc() { python -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1],safe=''))" "$1"; }

case "${1:?use shot|measure}" in
  shot)
    out="${2:?arquivo}"; w="${3:?largura}"; h="${4:?altura}"; url="${5:?url}"
    tmp="$(mktemp --suffix=.png)"
    "$CHROME" --headless=new --disable-gpu --no-first-run --hide-scrollbars --allow-file-access-from-files \
      --user-data-dir="$PROFILE" --virtual-time-budget="${VTB:-4000}" --window-size=$((w > 500 ? w : 500)),"$h" \
      --screenshot="$(cygpath -w "$tmp")" "$HARNESS?w=$w&h=$h&src=$(enc "$url")" >/dev/null 2>&1
    ffmpeg -loglevel error -y -i "$tmp" -vf "crop=$w:$h:0:0" "$out" && rm -f "$tmp" && echo "ok $out" ;;
  measure)
    w="${2:?largura}"; url="${3:?url}"
    "$CHROME" --headless=new --disable-gpu --no-first-run --allow-file-access-from-files --user-data-dir="$PROFILE" \
      --virtual-time-budget="${VTB:-4000}" --window-size=$((w > 500 ? w : 500)),900 --dump-dom "$HARNESS?w=$w&src=$(enc "$url")" 2>/dev/null \
      | grep -o 'data-measure="[^"]*"' || echo "SEM MEDIDA (página não respondeu)" ;;
esac
