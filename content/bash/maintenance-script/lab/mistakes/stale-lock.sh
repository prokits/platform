# fails at: A second run
# check: runs
give "$HOME_L/bin/station-maint" 755 <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit 1
if [ -e .lock ]; then
  echo busy >&2
  exit 1
fi
touch .lock
mkdir -p archive
cutoff=$(date -u -d '30 days ago' +%F)
n=0
for f in *.csv; do
  [[ ${f%.csv} < $cutoff ]] || continue
  gzip -c -- "$f" > "archive/$f.gz" || exit 1
  rm -- "$f"
  echo "archived $f"
  ((n++))
done
echo "total $n failed 0"
SCRIPT
