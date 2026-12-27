# fails at: A space and a leading dash
give "$HOME_L/bin/check-readings" 755 <<'SCRIPT'
#!/bin/bash
for f in $@; do
  if [[ -s $f ]]; then echo "ok $f"; else echo "bad $f: empty"; fi
done
SCRIPT
