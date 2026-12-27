# fails at: Hostile names and a dry run
# check: runs
give "$HOME_L/bin/station-maint" 755 <<'SCRIPT'
#!/bin/bash
dry=0; keep=30; n=0
while getopts nk: opt; do
  case $opt in
    n) dry=1 ;;
    k) keep=$OPTARG ;;
  esac
done
shift "$((OPTIND-1))"
cd -- "$1" || exit 1
cutoff=$(date -u -d "$keep days ago" +%F)
for f in $(ls); do
  [[ -f $f && ! -L $f && $f == ????-??-??.csv ]] || continue
  date -d "${f%.csv}" >/dev/null 2>&1 || continue
  [[ ${f%.csv} < $cutoff ]] || continue
  if (( dry )); then
    echo "would $f"
  else
    mkdir -p archive
    gzip -c -- "$f" > "archive/$f.gz" || exit 1
    rm -- "$f"
    echo "archived $f"
  fi
  ((n++))
done
echo "total $n failed 0"
SCRIPT
