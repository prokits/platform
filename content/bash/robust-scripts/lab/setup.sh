as "$L" mkdir -p "$HOME_L/bin"

give "$HOME_L/failures/draft" <<'SCRIPT'
#!/bin/bash
report() {
  cd "$1"
  local day=$(date +%F)
  echo "$day"
  for file in *.csv; do
    wc -l $file
  done
}

label='daily report'
report "$@"
SCRIPT

give "$HOME_L/failures/frame" 755 <<'SCRIPT'
#!/bin/bash
set -euo pipefail
die() { echo "$*" >&2; exit 1; }
usage() { echo "usage: $0 LABEL" >&2; exit 2; }
main() {
  (( $# == 1 )) || usage
  cd "$HOME/failures" || die 'no directory'
  exec 9> lock
  flock -n 9 || die 'already running'
  tmp=$(mktemp part.XXXXXX)
  trap 'rm -f -- "$tmp"' EXIT
  IFS= read -r text || die 'no input'
  printf '%s: %s\n' "$1" "$text" > "$tmp"
  mv -- "$tmp" report
}
main "$@"
SCRIPT
