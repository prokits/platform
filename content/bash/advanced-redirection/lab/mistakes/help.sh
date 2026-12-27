# fails at: Help on standard output
give "$HOME_L/bin/compare-days" 755 <<'SCRIPT'
#!/bin/bash
if (( $# != 2 )); then
  echo 'Usage: compare-days DAY1 DAY2' >&2
  exit 2
fi
SCRIPT
