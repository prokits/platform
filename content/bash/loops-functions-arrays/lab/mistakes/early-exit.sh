# fails at: Every file, even after a fault
give "$HOME_L/bin/check-readings" 755 <<'SCRIPT'
#!/bin/bash
for f in "$@"; do
  if [[ ! -s $f ]]; then
    echo "bad $f: empty"
    exit 1
  fi
  echo "ok $f"
done
SCRIPT
