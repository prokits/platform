backup=/srv/archive/backup
source=/var/lib/station/readings

# "a", "a and b", "a, b and 3 more"
some() {
  local shown=("${@:1:2}") more=$(($# - 2))
  if ((more > 0)); then
    printf '`%s`, `%s` and %d more' "${shown[@]}" $more
  elif (($# == 2)); then
    printf '`%s` and `%s`' "$@"
  else
    printf '`%s`' "$1"
  fi
}

megabytes() { awk -v n="$1" 'BEGIN { printf "%.0f", n / 1048576 }'; }
clock() { date -d "@${1%.*}" +%H:%M:%S; }

# In which directory of the archive does this name lie? `etc/` for `fstab`, `./` or nothing if it was packed from inside.
place_of() { grep -m 1 -E "^(.*/)?$1\$" "$2" | sed "s|$1\$||"; }

# What is different in the copy, one line for each name: rsync's letters, a space, the name. It changes nothing (-n).
# Numbers of owners are compared, and contents by checksum.
differences() { rsync -aAnic --numeric-ids "$1/" "$2/" 2> /dev/null; }

# The names in a list of differences whose letters fit a pattern.
names_with() { grep -E "^$1" <<< "$2" | sed 's/^[^ ]* //; s/ -> .*//'; }

# The archives, newest first. Sets archive_etc and archive_team to the newest that holds each, and lists to a directory with
# the names in them.
look_at_archives() {
  local file list whole
  broken=() archives=()
  while IFS= read -r -d '' file; do
    file=${file#* } list=$lists/${#archives[@]}
    LC_ALL=C tar --quoting-style=literal -tf "$file" > "$list" 2> /dev/null
    whole=$?
    [[ -s $list ]] || continue
    archives+=("$file")
    ((whole == 0)) || { broken+=("$file"); continue; }
    if [[ -z $archive_etc ]] && place=$(place_of fstab "$list") && grep -qxF "${place}hosts" "$list"; then
      archive_etc=$file place_etc=$place
    fi
    if [[ -z $archive_team ]] && grep -qE '(^|/)alarm\.txt$' "$list"; then
      archive_team=$file place_team=$(place_of alarm.txt "$list")
    fi
  done < <(find $backup -path $backup/snapshots -prune -o -type f -size +0 -printf '%T@ %p\0' | sort -znr)
}

# Unpack one directory of an archive beside the real one, and compare. Whatever has been changed on the disk since the
# archive was begun does not count. Prints the differences.
unpack_and_compare() {
  local file=$1 place=$2 real=$3 out=$4 begun
  mkdir -p "$out"
  tar --acls --xattrs --numeric-owner -xpf "$file" -C "$out" ${place:+"${place%/}"} 2> /dev/null
  # With fractions, so that a change in the same second, before the archive, still counts.
  begun=$(stat -c '%.9Y %.9W' "$file" | awk '{ print ($2 > 0 && $2 < $1) ? $2 : $1 }')
  (cd "$real" && find . -newerct "@$begun" -printf '%P\n') > "$lists/changed"
  differences "$real" "$out/${place#/}" |
    awk 'FILENAME != "-" { changed[$0]; next } { name = $0; sub(/^[^ ]* /, "", name); sub(/ -> .*/, "", name); sub(/\/$/, "", name) } !(name in changed)' "$lists/changed" -
}

check_backup() (
  local archive_etc archive_team place_etc place_team file name found who dir place size before after born last count line
  local -a broken archives dirs missing
  lists=$(mktemp -d /run/course-backup.XXXXXX) || exit 1
  trap 'rm -rf -- "$lists"' EXIT

  stage "An archive that can be read to its end, with \`/etc\` and \`/srv/team\`"
  [[ -d $backup ]] || fail "There is no directory \`$backup\`. If there was one: loading the page again has put this disk back."
  look_at_archives
  ((${#archives[@]})) || fail "In \`$backup\` there is nothing that \`tar\` can read."
  if [[ -z $archive_etc || -z $archive_team ]] && ((${#broken[@]})); then
    fail "\`${broken[0]##*/}\` breaks off: \`$(tar -tf "${broken[0]}" 2>&1 > /dev/null | grep -m 1 -i 'unexpected\|error\|corrupt')\`"
  fi
  [[ -n $archive_etc ]] || fail "\`${archives[0]##*/}\` is whole, and \`/etc\` is not in it."
  [[ -n $archive_team ]] || fail "\`${archives[0]##*/}\` is whole, and \`/srv/team\` is not in it."

  found=$(unpack_and_compare "$archive_etc" "$place_etc" /etc "$lists/etc" | sed 's|^\([^ ]* \)|\1/etc/|'
    unpack_and_compare "$archive_team" "$place_team" /srv/team "$lists/team" | sed 's|^\([^ ]* \)|\1/srv/team/|')

  stage "Every file from there is in it"
  mapfile -t missing < <(names_with '.[fdL]\+\+\+' "$found")
  ((${#missing[@]} == 0)) || fail "${#missing[@]} names from the disk are not in the archive: $(some "${missing[@]}")."

  stage "Unpacked, the files have their contents, owners, modes and times"
  name=$(names_with '.f(c|.s)' "$found" | head -n 1)
  [[ -z $name ]] || fail "\`$name\` comes out with other contents than it has on the disk."
  name=$(names_with '.[fd]....(o|.g)' "$found" | head -n 1)
  [[ -z $name ]] || fail "\`$name\` does not come out as $(owner "$name")'s."
  name=$(names_with '.f...p' "$found" | head -n 1)
  [[ -z $name ]] || fail "\`$name\` has the mode $(mode "$name") on the disk, and another one when it comes out."
  name=$(names_with '.f..t' "$found" | head -n 1)
  [[ -z $name ]] || fail "\`$name\` does not come out with its time."

  stage "And their ACLs"
  name=$(names_with '.[fd].......a' "$found" | head -n 1)
  if [[ -n $name ]]; then
    line=$(getfacl -cp "$name" | grep -m 1 '^user:[^:]')
    fail "\`$name\` comes out without its ACL. \`${line:-Its entries}\` is on the disk and not in \`${archive_team##*/}\`."
  fi
  note "Unpacked and compared: everything has come out as it is on the disk."

  stage "Nobody but root can read it"
  for file in "${archives[@]}"; do
    for who in learner amara station nobody; do
      as $who test -r "$file" 2> /dev/null &&
        fail "\`${file##*/}\` has the mode $(mode "$file") and belongs to $(stat -c %U "$file"). So $who can read it, and with it what \`/etc/shadow\` says."
    done
  done

  stage "Two snapshots of \`/var/lib/station\`, each one complete"
  [[ -d $backup/snapshots ]] || fail "There is no directory \`$backup/snapshots\`."
  # By the time they were made. In each, the directory where the days lie.
  while read -r _ dir; do
    place=$(find "$backup/snapshots/$dir" -maxdepth 6 -type f -name '20[0-9][0-9]-[0-9][0-9]-[0-9][0-9].csv' -printf '%h\n' -quit)
    [[ -n $place ]] && dirs+=("${place#"$backup/snapshots/"}")
  done < <(find $backup/snapshots -mindepth 1 -maxdepth 1 -type d -printf '%B@ %f\n' | sort -n)
  ((${#dirs[@]} >= 2)) || fail "Directories with readings in \`snapshots/\`: ${#dirs[@]}. It should be two."
  before=${dirs[-2]} after=${dirs[-1]}
  cd $backup/snapshots || exit 1
  for dir in "$before" "$after"; do
    name=${dir%%/*}
    # The newest day in it was still growing. So the snapshot has the beginning of it, and the other days whole.
    last=$(cd "$dir" && ls 20[0-9][0-9]-[0-9][0-9]-[0-9][0-9].csv | tail -n 1)
    found=$(differences $source "$dir" | grep -v " $last\$")
    # Days that have begun since are not missing.
    mapfile -t missing < <(names_with '.[fL]\+\+\+' "$found" | awk -v last="$last" '$0 < last')
    ((${#missing[@]} == 0)) || fail "In \`$name\` there is no $(some "${missing[@]}")."
    file=$(names_with '.f(c|.s)' "$found" | head -n 1)
    if [[ -n $file ]]; then
      line=
      [[ $dir/$file -ef $before/$file && $dir/$file -ef $after/$file ]] && line=" It is one file with a name in both snapshots, so both are wrong."
      fail "\`$file\` in \`$name\` is not what it is in \`$source\`.$line"
    fi
    file=$(names_with '.[fd]....(o|.g)' "$found" | head -n 1)
    [[ -z $file ]] || fail "In \`$name\`, \`$file\` belongs to $(owner "$dir/$file"), and in \`$source\` to $(owner "$source/$file")."
    file=$(names_with '.f..t' "$found" | head -n 1)
    [[ -z $file ]] || fail "In \`$name\`, \`$file\` has lost its time. So the next run would take it for changed."
    size=$(stat -c %s "$dir/$last")
    [[ ! -f $source/$last ]] || cmp -s -n "$size" "$dir/$last" "$source/$last" ||
      fail "\`$last\` in \`$name\` is not the beginning of the one in \`$source\`."
    # What had been stored when the directory was made should be in it. Half a minute is allowed for.
    born=$(stat -c %W "$dir")
    count=$(awk -F, -v from="$(tail -n 1 "$dir/$last" | cut -d , -f 1)" -v to="$(date -u -d "@$((born - 30))" +%FT%TZ)" \
      '$1 > from && $1 <= to' "$source/$last" 2> /dev/null | wc -l)
    ((born == 0 || count < 3)) ||
      fail "\`$name\` was made at $(clock "$born"), and its readings end $count lines before that. It shows the disk as it was earlier."
  done

  stage "What is the same in both is there once"
  # Same name, size and time, and yet another inode. Sets how many there are of how many, and their bytes.
  read -r count line size < <(find "$before/" "$after/" -maxdepth 1 -name '20*.csv' -printf '%f %s %T@ %i\n' |
    awk '{ if (!($1 in seen)) { seen[$1] = $2 " " $3; inode[$1] = $4 }
      else if (seen[$1] == $2 " " $3) { same++; if (inode[$1] != $4) { twice++; bytes += $2 } } }
      END { print twice + 0, same + 0, bytes + 0 }')
  if ((count)); then
    name=
    [[ ${before#*/} == "${after#*/}" ]] || name=" In one the days lie in \`${before#*/}/\`, in the other in \`${after#*/}/\`, so \`rsync\` found nothing to share."
    fail "Of the $line days that are the same in \`${before%%/*}\` and \`${after%%/*}\`, $count are there twice, $(megabytes "$size") MB.$name"
  fi

  stage "The older one is still what it was"
  # rsync gives a file the time of its original, which is earlier than the copy. A later time means that somebody has written
  # to the copy itself.
  read -r name last born < <(cd "$before" && stat -c '%n %Y %W' ./*.csv | awk '$3 > 0 && $2 > $3 + 1 { sub("./", "", $1); print; exit }')
  [[ -z $name ]] ||
    fail "\`$name\` is one file with a name in both snapshots. It was made at $(clock "$born") and written to until $(clock "$last"). So \`${before%%/*}\` has changed together with \`${after%%/*}\`."
  last=$(cd "$after" && ls 20[0-9][0-9]-[0-9][0-9]-[0-9][0-9].csv | tail -n 1)
  [[ ! $before/$last -ef $after/$last ]] ||
    note "Even \`$last\` is shared: no reading was stored between the two."
  note "Each one looks like $(du -sm "${after%%/*}" | cut -f 1) MB. Together they take $(du -scm "${before%%/*}" "${after%%/*}" | tail -n 1 | cut -f 1) MB."
  if as station test -w "$after/$last" 2> /dev/null; then
    note "The files in them belong to station, and it can still get there and write to them: \`$backup\` has the mode $(mode $backup)."
  fi
)
