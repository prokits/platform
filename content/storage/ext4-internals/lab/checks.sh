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

  stage "The readings are in your home directory"
  if [[ ! -f $file ]]; then
    path=$(find "$HOME_L" -xdev -maxdepth 3 -type f -size 448k -exec sha256sum {} + 2>/dev/null | sed -n "s/^\\\\\?$want  //p" | head -n 1)
    [[ -z $path ]] || fail "There is no file \`~/2025-11-30.csv\`. But the file $(label "$path") contains the complete readings. Rename it with \`mv\`."
    [[ $state != formatted ]] ||
      fail "There is no file \`~/2025-11-30.csv\`, and somebody has created a new, empty filesystem in \`card.img\` at $(made_at $card). The readings were only there, so on a real card they would be lost now. Here you can choose \"Reset the machine\" in the menu above the terminal, and you get a new card."
    for path in "${copies[@]}"; do
      names=$(debugfs -R 'ls -p /lost+found' "$path" 2>/dev/null | grep -c '/#[0-9]*/')
      ((names == 0)) || fail "There is no file \`~/2025-11-30.csv\`. But $(label "$path") contains $names files in the directory \`lost+found\`. Their names are only numbers. Mount this image at \`/mnt\`, and find out which of them has the readings."
    done
    ((${#copies[@]} > 0 || ${#others[@]} == 0)) || [[ -z $(uuid_of "${others[0]}") ]] ||
      fail "There is no file \`~/2025-11-30.csv\`. The image $(label "${others[0]}") has a new, empty filesystem that was created at $(made_at "${others[0]}"). Its UUID is not the one of the card, so there are no readings in it. Copy the card again, and repair the copy with \`e2fsck\`, not with \`mkfs\`."
    fail "There is no file \`~/2025-11-30.csv\` yet. Begin with a copy of the card: \`cp card.img work.img\` in the directory \`/var/tmp\`."
  fi
  if [[ $(sha "$file") != "$want" ]]; then
    first=$(head -n 1 "$file" | cut -c 1-40)
    fail "\`~/2025-11-30.csv\` is not the same file as the one on the card, because its checksum is different. Your file has $(stat -c %s "$file") bytes and $(wc -l < "$file") lines, and the first line begins with \`${first//\`/}\`. The file on the card has 457981 bytes. Copy it from the directory \`lost+found\` of the repaired image."
  fi

  stage "There is a repaired copy of the card"
  if ((${#copies[@]} == 0)); then
    ((${#others[@]} == 0)) || fail "There is no copy of the card in \`/var/tmp\` or in your home directory. The image $(label "${others[0]}") contains a different filesystem, because its UUID is not the one of the card."
    fail "You have saved the readings. But there is no copy of the card in \`/var/tmp\` or in your home directory, and the filesystem on the card is still damaged. Copy \`card.img\` to \`work.img\`, and repair the copy with \`e2fsck\`."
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
      fail "The image $(label "$first") is still damaged. Its first superblock, in block 1, is missing, and \`e2fsck -fn\` ends with the status $code. Repair it with \`e2fsck\`, without the option \`-n\`."
    fi
    fail "The image $(label "$first") has a superblock again, but there is more damage. \`e2fsck -fn\` ends with the status $code and says \`$(grep -m 1 -E '\?|WARNING' <<< "$found" | sed 's/  */ /g; s/ [A-Z][a-z]*? no$//')\`"
  fi

  stage "The card itself has not been changed"
  case $state in
    gone) fail "The file \`card.img\` does not exist any more. It was the original, and you should keep it until you are sure that nothing is missing. Here you can choose \"Reset the machine\" in the menu above the terminal, and you get a new card." ;;
    formatted) fail "Somebody has created a new, empty filesystem in \`card.img\` at $(made_at $card). Without your copy, the readings would be lost now. Here you can choose \"Reset the machine\" in the menu above the terminal, and you get a new card." ;;
    changed) fail "The repair was successful, but you did it on \`card.img\` itself. If one of the answers had been wrong, there would be no original left for a second attempt. Here you can choose \"Reset the machine\" in the menu above the terminal, and you get a new card. Then repair a copy of it." ;;
  esac
}
