# Lesson 3.1: the directory tree and where things live.

answer_tmp_type() { findmnt --noheadings --output FSTYPE /tmp; }

check_paths() {
  local file=$HOME_L/paths.txt program settings data path real found=()
  program=/usr/local/bin/station-collect
  settings=/etc/station/station.conf
  data=$(sed -n 's/^data_dir *= *//p' "$settings")

  stage "\`paths.txt\` is in your home directory"
  [ -f "$file" ] || fail "There is no file \`/home/learner/paths.txt\` yet."
  [ -s "$file" ] || fail "The file is there, but it is empty."

  stage "It holds three absolute paths"
  while read -r path; do
    [ -n "$path" ] || continue
    [[ $path != *' /'* ]] || fail "There is more than one path on the line \`$path\`."
    [[ $path == /* ]] || fail "\`$path\` does not start at the root, so it is not an absolute path."
    [ -e "$path" ] || fail "There is nothing on this machine at \`$path\`."
    found+=("$path")
  done < <(cat "$file"; echo)
  [ "${#found[@]}" -eq 3 ] || fail "It holds ${#found[@]} $([ "${#found[@]}" -eq 1 ] && echo path || echo paths), and the task asks for three."

  # In any order, and by any name that leads there. A directory that holds nothing else will do as well.
  stage "One is the program"
  among "$program" || fail "None of them is the program that runs when somebody types \`station-collect\`."
  stage "One is its settings"
  among "$settings" "${settings%/*}" || fail "None of them is the file that the collector reads its settings from."
  stage "One is its data"
  among "$data" "${data%/*}" || fail "None of them is the directory that the collector writes its readings to."
}

# among PATH...: is one of these in `found`, which check_paths has filled?
among() {
  local path want
  for path in "${found[@]}"; do
    for want in "$@"; do [ "$(realpath "$path")" = "$want" ] && return 0; done
  done
  return 1
}
