as "$L" bash <<'SOLUTION'
set -e
cat > ~/bin/station-maint <<'SCRIPT'
#!/bin/bash
set -euo pipefail
die() { echo "$*" >&2; exit 1; }
usage() { echo "usage: $0 [-n] [-k DAYS] DIR" >&2; exit 2; }

matches() {
  zcat -- "$1" | cmp -s - "$2"
}

# Each call owns its temporary name and its exit trap.
archive_one() (
  local file=$1 dest=archive/$1.gz tmp
  [[ ! -L archive && ! -L $dest ]] || return 1
  mkdir -p archive || return 1
  if [[ -e $dest ]]; then
    # A previous run may have stopped between mv and rm.
    [[ -f $dest ]] || return 1
    matches "$dest" "$file" || return 1
  else
    tmp=$(mktemp archive/.part.XXXXXX) || return 1
    trap 'rm -f -- "$tmp"' EXIT
    trap 'exit 1' TERM INT
    gzip -c -- "$file" > "$tmp" || return 1
    matches "$tmp" "$file" || return 1
    mv -T -- "$tmp" "$dest" || return 1
  fi
  rm -- "$file"
)

main() {
  local opt keep=30 dry=0 cutoff file day result
  local total=0 failed=0
  while getopts ':nk:' opt; do
    case $opt in
      n) dry=1 ;;
      k) keep=$OPTARG ;;
      *) usage ;;
    esac
  done
  shift "$((OPTIND-1))"
  (( $# == 1 )) || usage
  [[ $keep =~ ^[0-9]+$ ]] || usage
  [[ -d $1 ]] || die "not a directory: $1"
  cd -- "$1" || die "cannot enter $1"
  exec 9< .
  flock -n 9 || die 'already running'
  cutoff=$(date -u -d "$keep days ago" +%F) || die 'bad cutoff'

  for file in ????-??-??.csv; do
    [[ -f $file && ! -L $file ]] || continue
    day=${file%.csv}
    [[ $day =~ ^[0-9]{4}(-[0-9]{2}){2}$ ]] || continue
    [[ $day < $cutoff ]] || continue
    date -u -d "$day" +%F >/dev/null 2>&1 || continue
    ((++total))
    if (( dry )); then
      result=would
    elif archive_one "$file"; then
      result=archived
    else
      echo "cannot archive $file" >&2
      result=failed
      ((++failed))
    fi
    printf '%s %s\n' "$result" "$file"
  done
  printf 'total %d failed %d\n' "$total" "$failed"
  (( failed == 0 ))
}
main "$@"
SCRIPT
chmod u+x ~/bin/station-maint
cat > ~/maint-note.txt <<'NOTE'
I compare the decompressed bytes before removing a daily file.
After TERM I can repeat the run, even if both names survived.
Next I would test a restore on another disk.
NOTE
SOLUTION
