# Lab 3.2: creating, copying, moving and finding files.

ORIGINALS=/usr/local/lib/course/items/filesystem/file-operations/originals

answer_large_files() { find /var/lib/station -type f -size +1500k | wc -l; }

check_archive() {
  local in=$HOME_L/incoming archive=$HOME_L/archive name path time copies lines line

  # Everything below is compared with what setup.sh made: the names end in a null byte, because two of them have spaces.
  stage "The exports are still in \`~/incoming\`"
  while IFS= read -r -d '' name; do
    [ -f "$in/$name" ] || fail "\`$name\` is no longer in \`~/incoming\`. The task asks for copies, with the originals left in place."
    cmp -s "$in/$name" "$ORIGINALS/$name" || fail "\`$name\` in \`~/incoming\` has changed."
  done < <(exports)

  stage "\`~/archive\` has every export"
  [ -d "$archive" ] || fail "There is no directory \`/home/learner/archive\`$([ -e "$archive" ] && echo ": there is a file of that name")."
  while IFS= read -r -d '' name; do
    [ -n "$(copy_of "$name")" ] || fail "There is no copy of \`$name\` in \`~/archive\`."
  done < <(exports)

  stage "Each copy is the same, byte for byte"
  while IFS= read -r -d '' name; do
    cmp -s "$(copy_of "$name")" "$ORIGINALS/$name" || fail "The copy of \`$name\` differs from the original."
  done < <(exports)

  stage "Each copy has kept its time"
  while IFS= read -r -d '' name; do
    path=$(copy_of "$name")
    time=$(stat -c %Y "$path")
    [ "$time" = "$(stat -c %Y "$ORIGINALS/$name")" ] || fail "The copy of \`$name\` says $(date -d "@$time" '+%-d %B, %H:%M'), and the original says $(date -r "$ORIGINALS/$name" '+%-d %B, %H:%M')."
  done < <(exports)

  stage "The unfinished exports are in \`~/incoming/bad\`"
  [ -d "$in/bad" ] || fail "There is no directory \`/home/learner/incoming/bad\`$([ -e "$in/bad" ] && echo ": there is a file of that name")."
  while IFS= read -r -d '' name; do
    [ -f "$in/bad/$name" ] || { [ -f "$in/$name" ] && fail "\`$name\` is still in \`~/incoming\` itself."; fail "\`$name\` is not in \`~/incoming/bad\`, and not in \`~/incoming\` either."; }
    cmp -s "$in/bad/$name" "$ORIGINALS/$name" || fail "\`$name\` in \`~/incoming/bad\` is not the file that was in \`~/incoming\`."
    [ ! -e "$in/$name" ] || fail "\`$name\` is in \`~/incoming/bad\` and still in \`~/incoming\` as well."
  done < <(cd "$ORIGINALS" && find . -name '*.tmp' -printf '%P\0')

  stage "\`~/found.txt\` holds the path of the note"
  [ -f "$HOME_L/found.txt" ] || fail "There is no file \`/home/learner/found.txt\` yet."
  lines=$(sed '/^[[:space:]]*$/d' "$HOME_L/found.txt")
  [ -n "$lines" ] || fail "The file is there, but it is empty."
  [ "$(head -n 1 <<< "$lines")" != "$(head -n 1 "$ORIGINALS/.handover.txt")" ] || fail "It holds the text of the note, and the task asks for its path."
  while read -r line; do
    [[ $line != '~'* ]] || fail "\`$line\` starts with a \`~\`. Only the shell knows what that means: in a file it is a character like any other."
    [[ $line == /* ]] || fail "\`$line\` is not an absolute path."
    [ -e "$line" ] || fail "There is nothing at \`$line\`."
    cmp -s "$line" "$ORIGINALS/.handover.txt" || fail "\`$line\` is there, but it is not pat's handover note."
  done <<< "$lines"
}

# The exports, as paths below ~/incoming.
exports() { (cd "$ORIGINALS" && find . -name '*.csv' -printf '%P\0'); }

# copy_of EXPORT: where it is in the archive, with its subdirectory or without.
copy_of() { find "$HOME_L/archive" -type f -name "${1##*/}" -print -quit 2>/dev/null; }
