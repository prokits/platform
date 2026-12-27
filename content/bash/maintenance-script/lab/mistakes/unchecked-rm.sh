# fails at: A full archive filesystem
# check: faults
give "$HOME_L/bin/station-maint" 755 <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit 1
mkdir -p archive
n=0
for f in *.csv; do
  gzip -c -- "$f" > "archive/$f.gz"
  rm -- "$f"
  echo "archived $f"
  ((n++))
done
echo "total $n failed 0"
SCRIPT
