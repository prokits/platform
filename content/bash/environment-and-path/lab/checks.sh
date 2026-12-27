answer_hello() {
  as "$L" /bin/bash -lc 'command -v hello'
}

shell_settings() {
  local shell=$1 path=$2 editor=$3 dir count=0
  local -a dirs
  stage "Search path in the $shell shell"
  IFS=: read -ra dirs <<< "$path"
  for dir in "${dirs[@]}"; do
    [[ $dir != '~/bin' ]] ||
      fail 'One entry is literally `~/bin`. The tilde stayed quoted.'
    if [[ $dir == /* && $dir -ef $HOME_L/bin ]]; then
      ((count+=1))
    fi
  done
  ((count)) || fail "The $shell shell has no \`~/bin\` on its PATH."
  ((count == 1)) || fail "The $shell PATH lists \`~/bin\` $count times."
  [[ $4 ]] || fail "The $shell shell can no longer find \`ls\`."

  stage "Editor in the $shell environment"
  [[ $editor ]] || fail "The $shell shell passes no EDITOR to programs."
  case ${editor##*/} in
    nano|vim) ;;
    *) fail "Programs receive EDITOR=\`$editor\`, not nano or vim." ;;
  esac
}

check_settings() {
  local probe before after actual
  local -a rows
  stage "A personal command directory"
  [[ -d $HOME_L/bin ]] || fail 'There is no `~/bin` directory.'

  # Descriptor 3 keeps startup greetings out of the results. Start the
  # interactive shell with the actual exports of a fresh login.
  probe='
    printf "%s\n" "$PATH" "$(/usr/bin/printenv EDITOR)" \
      "$(type -P ls)" >&3
  '
  before=$(tail -n 5 "$READINGS/$(today).csv")
  mapfile -t rows < <(
    cd /tmp || exit
    as "$L" env -u EDITOR /bin/bash -lc "$probe"'
      exec /bin/bash -ic "$1"
    ' bash "$probe"'
      type -t today >&3
      today >&3
    ' 3>&1 >/dev/null 2>/dev/null
  )
  shell_settings login "${rows[@]:0:3}"
  shell_settings interactive "${rows[@]:3:3}"

  stage "Five readings from today"
  [[ ${rows[6]} == alias || ${rows[6]} == function ]] ||
    fail 'There is no interactive alias or function called `today`.'
  # A new reading can arrive while the two shells start.
  after=$(tail -n 5 "$READINGS/$(today).csv")
  printf -v actual '%s\n' "${rows[@]:7}"
  [[ $actual == "$before"$'\n' || $actual == "$after"$'\n' ]] ||
    fail 'From `/tmp`, `today` did not print the latest five readings.'
}
