# fails at: With -n, nothing changes
# check: normal
# Creates the archive even if it should only show the files.
as learner tee "$HOME_L/bin/archive-old" >/dev/null <<'SCRIPT'
#!/bin/bash
# Compresses old daily files into the directory "archive".
set -euo pipefail

usage() {
  echo "Usage: archive-old [-n] [-k DAYS] DIR" >&2
  exit 2
}

# Archives one file. Deletes it when the copy is safe.
archive_one() {
  local file=$1
  local copy=archive/$file.gz
  mkdir -p archive || return 1
  if [[ -e $copy ]]; then
    zcat "$copy" | cmp -s - "$file" || return 1
  else
    gzip -c "$file" > archive/unfinished || return 1
    zcat archive/unfinished | cmp -s - "$file" || return 1
    mv archive/unfinished "$copy" || return 1
  fi
  rm "$file"
}

only_show=no
keep=30
while getopts nk: option; do
  case $option in
    n) only_show=yes ;;
    k) keep=$OPTARG ;;
    *) usage ;;
  esac
done
shift $((OPTIND - 1))
if (( $# != 1 )) || [[ ! $keep =~ ^[0-9]+$ ]]; then
  usage
fi
cd "$1" || exit 1

exec 9< .
if ! flock -n 9; then
  echo "Another run is working in this directory." >&2
  exit 1
fi
trap 'rm -f archive/unfinished' EXIT

first_kept=$(date -u -d "$keep days ago" +%F)
mkdir -p archive
total=0
failed=0
for file in ????-??-??.csv; do
  [[ -f $file ]] || continue
  [[ ${file%.csv} < $first_kept ]] || continue
  total=$((total + 1))
  if [[ $only_show = yes ]]; then
    echo "would archive $file"
  elif archive_one "$file"; then
    echo "archived $file"
  else
    echo "failed $file"
    failed=$((failed + 1))
  fi
done
echo "total $total, failed $failed"
if (( failed > 0 )); then
  exit 1
fi
SCRIPT
as learner chmod u+x "$HOME_L/bin/archive-old"
