# Lab 3.2: creating, copying, moving and finding files.

ORIGINALS=/usr/local/lib/course/items/filesystem/file-operations/originals

answer_csv_size() { stat -c %s "$ORIGINALS/gull-2026-12-25.csv"; }
answer_large_files() { find /var/lib/station -type f -size +1500k | wc -l; }
answer_backup_script() { echo /usr/local/sbin/station-backup; }

check_archive() {
  local in=$HOME_L/incoming archive=$HOME_L/archive name path time

  # Everything below is compared with what setup.sh made: the names end in a null byte, because two of them have spaces.
  stage "The original \`.csv\` files are still in \`~/incoming\`"
  while IFS= read -r -d '' name; do
    [ -f "$in/$name" ] || fail "The file \`$name\` is no longer in \`~/incoming\`. You need \`cp\` here and not \`mv\`, because the originals should stay where they are. To get the files back, choose \"Reset the machine\" in the menu above the terminal."
    cmp -s "$in/$name" "$ORIGINALS/$name" || fail "The contents of \`$name\` in \`~/incoming\` have changed. To get the original back, choose \"Reset the machine\" in the menu above the terminal."
  done < <(exports)

  stage "The directory \`~/archive\` contains a copy of each file"
  [ -e "$archive" ] || fail "There is no directory \`~/archive\` yet. Create it with \`mkdir ~/archive\`."
  [ -d "$archive" ] || fail "\`~/archive\` is a file and not a directory. This happens when you copy a file to \`~/archive\` before the directory exists. Delete the file with \`rm ~/archive\`, and then create the directory."
  while IFS= read -r -d '' name; do
    [ -f "$archive/$name" ] || fail "There is no copy of the file \`$name\` in \`~/archive\`."
  done < <(exports)

  stage "Each copy has the same contents as its original"
  while IFS= read -r -d '' name; do
    cmp -s "$archive/$name" "$ORIGINALS/$name" || fail "The file \`$name\` in \`~/archive\` does not have the same contents as the original."
  done < <(exports)

  stage "Each copy has the date of its original"
  while IFS= read -r -d '' name; do
    path=$archive/$name
    time=$(stat -c %Y "$path")
    [ "$time" = "$(stat -c %Y "$ORIGINALS/$name")" ] || fail "The original of \`$name\` was changed on $(date -r "$ORIGINALS/$name" '+%-d %B at %H:%M'), but the copy says $(date -d "@$time" '+%-d %B at %H:%M'). Copy the files again with the option \`-p\`, which keeps the date."
  done < <(exports)

  stage "The \`.tmp\` files are in \`~/incoming/bad\`"
  [ -e "$in/bad" ] || fail "There is no directory \`~/incoming/bad\` yet. Create it with \`mkdir ~/incoming/bad\`."
  [ -d "$in/bad" ] || fail "\`~/incoming/bad\` is a file and not a directory. This happens when you move a file to \`bad\` before the directory exists. Choose \"Reset the machine\" in the menu above the terminal, and create the directory first."
  while IFS= read -r -d '' name; do
    [ -f "$in/bad/$name" ] || { [ -f "$in/$name" ] && fail "The file \`$name\` is still in \`~/incoming\`. Move it into the directory \`bad\`."; fail "The file \`$name\` is neither in \`~/incoming/bad\` nor in \`~/incoming\`. If you deleted it, choose \"Reset the machine\" in the menu above the terminal to get it back."; }
    cmp -s "$in/bad/$name" "$ORIGINALS/$name" || fail "The file \`$name\` in \`~/incoming/bad\` does not have the contents that it had before."
    [ ! -e "$in/$name" ] || fail "The file \`$name\` is in \`~/incoming/bad\`, but it is also still in \`~/incoming\`. Move the file with \`mv\`, or delete the one in \`~/incoming\`."
  done < <(cd "$ORIGINALS" && find . -name '*.tmp' -printf '%P\0')
}

# The exports in ~/incoming itself. The ones in older/ are not part of the task.
exports() { (cd "$ORIGINALS" && find . -maxdepth 1 -name '*.csv' -printf '%P\0'); }
