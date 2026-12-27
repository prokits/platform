# fails at: A fresh directory
# check: runs
give "$HOME_L/bin/station-maint" 755 <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit 1
mkdir -p archive
n=0
while IFS= read -r -d '' f; do
  gzip -c -- "$f" > "archive/$f.gz" || exit 1
  rm -- "$f"
  echo "archived ${f#./}"
  ((n++))
done < <(find . -maxdepth 1 -type f -name '*.csv' -mtime +30 -print0)
echo "total $n failed 0"
SCRIPT
