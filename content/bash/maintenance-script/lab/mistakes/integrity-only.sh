# fails at: A valid stream with the wrong bytes
# check: faults
give "$HOME_L/bin/station-maint" 755 <<'SCRIPT'
#!/bin/bash
set -o pipefail
cd -- "$1" || exit 1
mkdir -p archive
copy() {
  if [[ -f $dest ]]; then
    zcat "$dest" | cmp -s - "$f" || return 1
  else
    gzip -c -- "$f" > archive/part || return 1
    gzip -t archive/part || return 1
    mv archive/part "$dest" || return 1
  fi
  rm -- "$f"
}
n=0; failed=0
for f in *.csv; do
  dest=archive/$f.gz
  ((n++))
  if copy; then
    echo "archived $f"
  else
    rm -f archive/part
    echo "failed $f"
    echo "error on $f" >&2
    ((failed++))
  fi
done
echo "total $n failed $failed"
(( failed == 0 ))
SCRIPT
