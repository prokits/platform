# The card is a file, and so is every copy of it. Nothing is mounted here: an image that may be in use is copied, and the
# copy is looked at.
card=/var/tmp/card.img
as_made=cef169bd4f29c243a33405c337a720bf7d425523b61a1e505f002a6007fc07ef
card_uuid=8f4e2c61-7d0b-4a35-b1c9-30e5a7d2f614

# The UUID in a superblock, whose bytes 104 to 119 it is: the first one's, or that of the copy in block 8193.
uuid_of() {
  od -An -tx1 -v -j $((${2:-1} * 1024 + 104)) -N 16 "$1" 2>/dev/null | tr -d ' \n' |
    sed -E 's/^(.{8})(.{4})(.{4})(.{4})(.{12})$/\1-\2-\3-\4-\5/'
}
label() { printf '`%s`' "${1/#$HOME_L/\~}"; }
made_at() { date -d "$(dumpe2fs -h "$1" 2>/dev/null | sed -n 's/^Filesystem created: *//p')" +%H:%M; }

# What does e2fsck say to a copy of an image? Sets found and code. If somebody has the image mounted, the copy looks as after
# a power cut, so its journal is finished first, as mount would do it.
examine() {
  local work
  work=$(mktemp -d)
  sync "$1"
  cp --sparse=always "$1" "$work/image"
  e2fsck -p -E journal_only "$work/image" > /dev/null 2>&1
  found=$(e2fsck -fn "$work/image" 2>&1)
  code=$?
  rm -rf "$work"
}

check_card() {
  local want file=$HOME_L/2025-11-30.csv path code found first copies=() others=() state=changed names mine
  want=$(cut -d ' ' -f 1 /var/tmp/card.sha256 2>/dev/null)
  [[ $want =~ ^[0-9a-f]{64}$ ]] || want=0c4d4dd2ff154408acd04f274ed5e9e81bff8dcf16c161dcf504f5003faa01a7

  if [[ ! -f $card ]]; then
    state=gone
  elif [[ $(head -c 3M $card | sha256sum) == "$as_made  -" ]]; then
    state=same
  elif [[ $(uuid_of $card) != "$card_uuid" && $(uuid_of $card 8193) != "$card_uuid" ]]; then
    state=formatted
  fi
  # Images in the two places, the newest first: those that began as the card, and others, without the learner's own image
  # and its copies.
  mine=$(uuid_of /var/tmp/own.img)
  while IFS= read -r path; do
    [[ $path != "$card" ]] || continue
    if [[ $(uuid_of "$path") == "$card_uuid" || $(uuid_of "$path" 8193) == "$card_uuid" ]]; then
      copies+=("$path")
    elif [[ $(uuid_of "$path") != "$mine" ]]; then
      others+=("$path")
    fi
  done < <(find /var/tmp "$HOME_L" -xdev -maxdepth 3 -type f -size +9M -printf '%T@ %p\n' 2>/dev/null | sort -rn | cut -d ' ' -f 2-)
  # Whoever has worked on the card itself has no copy, and the same questions go to the card.
  [[ $state != changed ]] || copies+=("$card")

  stage "\`2025-11-30.csv\` is in your home directory, whole"
  if [[ ! -f $file ]]; then
    path=$(find "$HOME_L" -xdev -maxdepth 3 -type f -size 448k -exec sha256sum {} + 2>/dev/null | sed -n "s/^\\\\\?$want  //p" | head -n 1)
    [[ -z $path ]] || fail "There is no file \`~/2025-11-30.csv\`. $(label "$path") has the readings, whole, under another name."
    [[ $state != formatted ]] ||
      fail "There is no file \`~/2025-11-30.csv\`, and \`card.img\` has a new, empty filesystem since $(made_at $card). The readings were on it, and nowhere else. This is a course: open the lesson again, and there is a new card."
    for path in "${copies[@]}"; do
      names=$(debugfs -R 'ls -p /lost+found' "$path" 2>/dev/null | grep -c '/#[0-9]*/')
      ((names == 0)) || fail "There is no file \`~/2025-11-30.csv\`. In $(label "$path") the directory \`lost+found\` has $names entries that have a number for a name."
    done
    ((${#copies[@]} > 0 || ${#others[@]} == 0)) || [[ -z $(uuid_of "${others[0]}") ]] ||
      fail "There is no file \`~/2025-11-30.csv\`. $(label "${others[0]}") has a new filesystem, made at $(made_at "${others[0]}"). It has another UUID than the card's, and no readings."
    fail "There is no file \`~/2025-11-30.csv\`."
  fi
  if [[ $(sha "$file") != "$want" ]]; then
    first=$(head -n 1 "$file" | cut -c 1-40)
    fail "\`~/2025-11-30.csv\` is not the file that was on the card: the checksum differs. It has $(stat -c %s "$file") bytes in $(wc -l < "$file") lines, and the first begins with \`${first//\`/}\`. The card's had 457,981 bytes."
  fi

  stage "There is a mended image of the card's filesystem"
  if ((${#copies[@]} == 0)); then
    ((${#others[@]} == 0)) || fail "No image in \`/var/tmp\` or in your home directory has the card's filesystem, other than the card. $(label "${others[0]}") has a filesystem with another UUID."
    fail "The readings are saved. But there is no copy of the card in \`/var/tmp\` or in your home directory, and on the card itself nothing has been mended."
  fi
  # One good copy is enough. If there is none, the message is about the newest.
  first=
  for path in "${copies[@]}"; do
    examine "$path"
    ((code == 0)) && break
    first=${first:-$path}
  done
  if ((code != 0)); then
    examine "$first"
    if [[ $(uuid_of "$first") != "$card_uuid" ]]; then
      fail "$(label "$first") still has no superblock in block 1. \`e2fsck -fn\` ends with status $code."
    fi
    fail "$(label "$first") has a superblock again, and that was not all: \`e2fsck -fn\` ends with status $code and says \`$(grep -m 1 -E '\?|WARNING' <<< "$found" | sed 's/  */ /g; s/ [A-Z][a-z]*? no$//')\`"
  fi

  stage "\`card.img\` is as it was"
  case $state in
    gone) fail "There is no \`card.img\` any more. It was the only one, and your copy is what you have made of it. This is a course: open the lesson again, and there is a new card." ;;
    formatted) fail "\`card.img\` has a new, empty filesystem since $(made_at $card). Your copy was all that stood between that and the loss of the readings. This is a course: open the lesson again, and there is a new card." ;;
    changed) fail "It has gone well, and it was done on \`card.img\` itself. Had one answer been wrong, or the power gone in the middle, there would be no card to begin again with. This is a course: open the lesson again, and there is a new card." ;;
  esac
}
