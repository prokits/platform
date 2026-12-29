backup=/srv/archive/backup
source=/var/lib/station/readings

# "a", "a and b", "a, b and 3 other files"
some() {
  local shown=("${@:1:2}") more=$(($# - 2))
  if ((more > 0)); then
    printf '`%s`, `%s` and %d other %s' "${shown[@]}" $more $( ((more == 1)) && echo file || echo files)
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

  stage "The archive is complete, and it contains \`/etc\` and \`/srv/team\`"
  [[ -d $backup ]] || fail "The directory \`$backup\` does not exist. Create it with \`sudo install -d -m 700 $backup\`. If you had already created it, you have probably reloaded the page. Then the second disk is as it was at the beginning."
  look_at_archives
  ((${#archives[@]})) || fail "There is no archive in the directory \`$backup\` that \`tar\` can read. Create one with \`sudo tar --acls -czf\`."
  if [[ -z $archive_etc || -z $archive_team ]] && ((${#broken[@]})); then
    fail "The archive \`${broken[0]##*/}\` is not complete. \`tar\` prints this error: \`$(tar -tf "${broken[0]}" 2>&1 > /dev/null | grep -m 1 -i 'unexpected\|error\|corrupt')\`. Delete the archive, and make a new one."
  fi
  [[ -n $archive_etc ]] || fail "The archive \`${archives[0]##*/}\` can be read to its end, but it does not contain \`/etc\`. Write both directories at the end of the \`tar\` command: \`/etc /srv/team\`."
  [[ -n $archive_team ]] || fail "The archive \`${archives[0]##*/}\` can be read to its end, but it does not contain \`/srv/team\`. Write both directories at the end of the \`tar\` command: \`/etc /srv/team\`."

  found=$(unpack_and_compare "$archive_etc" "$place_etc" /etc "$lists/etc" | sed 's|^\([^ ]* \)|\1/etc/|'
    unpack_and_compare "$archive_team" "$place_team" /srv/team "$lists/team" | sed 's|^\([^ ]* \)|\1/srv/team/|')

  stage "No files are missing from the archive"
  mapfile -t missing < <(names_with '.[fdL]\+\+\+' "$found")
  ((${#missing[@]} == 0)) || fail "These files are on the disk, but not in the archive: $(some "${missing[@]}"). Only root can read all files, so make the archive with \`sudo\`."

  stage "The unpacked files have the right contents, owners, permissions and times"
  name=$(names_with '.f(c|.s)' "$found" | head -n 1)
  [[ -z $name ]] || fail "The file \`$name\` in the archive has different contents from the file on the disk. Make a new archive."
  name=$(names_with '.[fd]....(o|.g)' "$found" | head -n 1)
  [[ -z $name ]] || fail "On the disk, \`$name\` belongs to $(owner "$name"). After the archive is unpacked, it belongs to somebody else. Pack the original directories with \`sudo\`, and not a copy of them."
  name=$(names_with '.f...p' "$found" | head -n 1)
  [[ -z $name ]] || fail "On the disk, \`$name\` has the mode $(mode "$name"). After the archive is unpacked, it has a different mode. Pack the original directories with \`sudo\`, and not a copy of them."
  name=$(names_with '.f..t' "$found" | head -n 1)
  [[ -z $name ]] || fail "The time of the last change of \`$name\` is different in the archive. Pack the original directories with \`sudo\`, and not a copy of them."

  stage "The unpacked files have their ACLs"
  name=$(names_with '.[fd].......a' "$found" | head -n 1)
  if [[ -n $name ]]; then
    line=$(getfacl -cp "$name" | grep -m 1 '^user:[^:]')
    fail "The ACL of \`$name\` is not in the archive \`${archive_team##*/}\`.${line:+ On the disk, the file has the entry \`$line\`.} \`tar\` only stores ACLs with the option \`--acls\`. Make the archive again with this option."
  fi
  note "The check has unpacked your archive and compared it with the disk. Everything is the same."

  stage "Only root can read the archive"
  for file in "${archives[@]}"; do
    for who in learner amara station nobody; do
      as $who test -r "$file" 2> /dev/null &&
        fail "The user $who can read the archive \`${file##*/}\`, and so also the copy of \`/etc/shadow\` in it. The file belongs to $(stat -c %U "$file") and has the mode $(mode "$file"). Close the directory for everybody except root: \`sudo chown root:root $backup\` and \`sudo chmod 700 $backup\`."
    done
  done

  stage "There are two complete snapshots of \`/var/lib/station\`"
  [[ -d $backup/snapshots ]] || fail "The directory \`$backup/snapshots\` does not exist. Create it with \`sudo install -d -m 700 $backup/snapshots\`, and make two snapshots in it."
  # By the time they were made. In each, the directory where the days lie.
  while read -r _ dir; do
    place=$(find "$backup/snapshots/$dir" -maxdepth 6 -type f -name '20[0-9][0-9]-[0-9][0-9]-[0-9][0-9].csv' -printf '%h\n' -quit)
    [[ -n $place ]] && dirs+=("${place#"$backup/snapshots/"}")
  done < <(find $backup/snapshots -mindepth 1 -maxdepth 1 -type d -printf '%B@ %f\n' | sort -n)
  ((${#dirs[@]} >= 2)) || fail "There should be two snapshots with readings in \`$backup/snapshots\`, but the number of snapshots there is ${#dirs[@]}. Make each one with \`sudo rsync -a\` in a directory of its own."
  before=${dirs[-2]} after=${dirs[-1]}
  cd $backup/snapshots || exit 1
  for dir in "$before" "$after"; do
    name=${dir%%/*}
    # The newest day in it was still growing. So the snapshot has the beginning of it, and the other days whole.
    last=$(cd "$dir" && ls 20[0-9][0-9]-[0-9][0-9]-[0-9][0-9].csv | tail -n 1)
    found=$(differences $source "$dir" | grep -v " $last\$")
    # Days that have begun since are not missing.
    mapfile -t missing < <(names_with '.[fL]\+\+\+' "$found" | awk -v last="$last" '$0 < last')
    ((${#missing[@]} == 0)) || fail "The snapshot \`$name\` is not complete. These files are missing: $(some "${missing[@]}"). Delete the snapshot, and make it again."
    file=$(names_with '.f(c|.s)' "$found" | head -n 1)
    if [[ -n $file ]]; then
      line=
      [[ $dir/$file -ef $before/$file && $dir/$file -ef $after/$file ]] && line=" It is one file with a name in both snapshots, so both of them are wrong. Delete both, and make them again."
      fail "The file \`$file\` in the snapshot \`$name\` has different contents from the original in \`$source\`.${line:- Delete the snapshot, and make it again.}"
    fi
    file=$(names_with '.[fd]....(o|.g)' "$found" | head -n 1)
    line="the file \`$file\`"
    [[ $file != */ ]] || line="the directory \`${file%/}\`"
    [[ $file != ./ ]] || line="the directory with the readings"
    [[ -z $file ]] || fail "In the snapshot \`$name\`, $line belongs to $(owner "$dir/$file"). The original belongs to $(owner "$source/$file"). Only root can create files for another user, so delete the snapshots, and make them again with \`sudo rsync -a\`."
    file=$(names_with '.f..t' "$found" | head -n 1)
    [[ -z $file ]] || fail "In the snapshot \`$name\`, the file \`$file\` does not have the time of the original. So \`rsync\` would think that the file has changed. Delete the snapshots, and make them again with the option \`-a\`."
    size=$(stat -c %s "$dir/$last")
    [[ ! -f $source/$last ]] || cmp -s -n "$size" "$dir/$last" "$source/$last" ||
      fail "The file \`$last\` in the snapshot \`$name\` contains lines that are not in the original. Delete the snapshot, and make it again."
    # What had been stored when the directory was made should be in it. Half a minute is allowed for.
    born=$(stat -c %W "$dir")
    count=$(awk -F, -v from="$(tail -n 1 "$dir/$last" | cut -d , -f 1)" -v to="$(date -u -d "@$((born - 30))" +%FT%TZ)" \
      '$1 > from && $1 <= to' "$source/$last" 2> /dev/null | wc -l)
    ((born == 0 || count < 3)) ||
      fail "You made the snapshot \`$name\` at $(clock "$born"), but the last $count readings from before that time are missing. So it is a copy of something older, and not of \`/var/lib/station\`. Delete it, and make it again."
  done

  stage "The snapshots share the files that have not changed"
  # Same name, size and time, and yet another inode. Sets how many there are of how many, and their bytes.
  read -r count line size < <(find "$before/" "$after/" -maxdepth 1 -name '20*.csv' -printf '%f %s %T@ %i\n' |
    awk '{ if (!($1 in seen)) { seen[$1] = $2 " " $3; inode[$1] = $4 }
      else if (seen[$1] == $2 " " $3) { same++; if (inode[$1] != $4) { twice++; bytes += $2 } } }
      END { print twice + 0, same + 0, bytes + 0 }')
  if ((count)); then
    name=
    [[ ${before#*/} == "${after#*/}" ]] || name=" In one snapshot, the readings are in \`${before#*/}/\`, and in the other one in \`${after#*/}/\`. So \`rsync\` did not find the older files. The path \`/var/lib/station/\` has to end with a slash both times."
    fail "$line files are the same in \`${before%%/*}\` and \`${after%%/*}\`, and $count of them are stored twice. This needs $(megabytes "$size") MB more than necessary.${name:- Delete the second snapshot, and make it again with \`--link-dest=../${before%%/*}\`.}"
  fi

  stage "Nobody has changed the older snapshot"
  # rsync gives a file the time of its original, which is earlier than the copy. A later time means that somebody has written
  # to the copy itself.
  read -r name last born < <(cd "$before" && stat -c '%n %Y %W' ./*.csv | awk '$3 > 0 && $2 > $3 + 1 { sub("./", "", $1); print; exit }')
  [[ -z $name ]] ||
    fail "The file \`$name\` is one file with a name in both snapshots. It was created at $(clock "$born"), and somebody changed it in place at $(clock "$last"). So the older snapshot \`${before%%/*}\` has changed too. Delete both snapshots, and make them again with \`rsync\` and without \`--inplace\`."
  last=$(cd "$after" && ls 20[0-9][0-9]-[0-9][0-9]-[0-9][0-9].csv | tail -n 1)
  [[ ! $before/$last -ef $after/$last ]] ||
    note "Your two snapshots even share the file \`$last\`, because there was no new reading between them."
  note "Each snapshot seems to need $(du -sm "${after%%/*}" | cut -f 1) MB. Both together only need $(du -scm "${before%%/*}" "${after%%/*}" | tail -n 1 | cut -f 1) MB."
  if as station test -w "$after/$last" 2> /dev/null; then
    note "One thing could be better: the user station owns the files in the snapshots, and it can change them, because the directory \`$backup\` has the mode $(mode $backup). With \`sudo chmod 700 $backup\`, only root can open it."
  fi
)
