OWN=$HOME_L/.local/bin/station-api
INSTALLED=/usr/local/bin/station-api
SETTINGS=/etc/station/station.conf

# The package of the library that ldd names. dpkg has its path below /usr, where the link /lib leads.
answer_library() {
  local file
  file=$(ldd $INSTALLED | awk '$1 ~ /^libc\./ { print $3 }')
  dpkg -S "$(realpath "$file")" | sed -E 's/:[^:]+: .*//p; s/: .*//'
}

# What a program prints with --check, run as learner. One that does not end is stopped.
says() { as "$L" timeout 5 "$1" --check 2>&1 < /dev/null; }

# The same with another address in the settings. The files are changed in a mount namespace of their own, so nobody else
# sees that, and nothing is left of it. With "serve" the program runs as a server for a moment and gets one question.
elsewhere() {
  unshare --mount bash -s "$@" <<'INSIDE' 2>/dev/null
    mode=$1 program=$2 address=$3
    mount -t tmpfs none /mnt && mount -t tmpfs none /etc/station/api.d || exit
    sed '/^[[:space:]]*api_listen/d' /etc/station/station.conf > /mnt/conf
    echo "api_listen = $address" >> /mnt/conf
    mount --bind /mnt/conf /etc/station/station.conf || exit
    if [[ $mode == check ]]; then
      runuser -u learner -- timeout 5 "$program" --check 2>&1 < /dev/null
    else
      runuser -u learner -- timeout 8 "$program" > /dev/null 2>&1 < /dev/null &
      curl -s -m 5 --retry 12 --retry-delay 1 --retry-max-time 7 --retry-connrefused "http://$address/health"
      kill %1
    fi
INSIDE
}

# The address in the settings. The last line that has one counts, as in conf.c.
address() {
  local found
  found=$(cat $SETTINGS /etc/station/api.d/*.conf | sed -nE 's/^[[:space:]]*api_listen[[:space:]]*=[[:space:]]*([^[:space:]]+).*/\1/p' | tail -n 1)
  echo "${found:-127.0.0.1:8080}"
}

# Is the address in this text, in one piece or with other words between host and port?
names() { [[ $1 == *"${2%:*}"* && $1 == *"${2##*:}"* ]]; }

# When a file got its present content, as a time of day.
at() { date -d "@$(stat -c %Z "$1")" +%H:%M; }

# A path as the learner would write it.
short() { echo "${1/#$HOME_L/\~}"; }

# Every other station-api in the home directory that can be run.
others() { find "$HOME_L" -xdev -type f -name station-api -perm -u+x ! -path "$OWN" -print 2>/dev/null; }

check_own() {
  local unit pid exe said status want file

  stage "The station runs its installed program, as before"
  [[ -f $INSTALLED ]] || fail "\`$INSTALLED\` is not there any more."
  said=$(says $INSTALLED)
  if [[ $said == *"cannot load"* ]]; then
    fail "\`$INSTALLED --check\` prints \`$said\`. The fault is in the settings in \`/etc/station\`, and not in a program."
  elif [[ $said != "station-api: configuration OK" ]]; then
    fail "\`$INSTALLED\` is another program since $(at $INSTALLED). With \`--check\` it prints \`$said\`."
  fi
  for unit in station-collect station-api; do
    pid=$(main_pid $unit)
    [[ $(unit_state $unit) == active && $pid != 0 ]] || fail "\`$unit.service\` is \`$(unit_state $unit)\`."
    exe=$(readlink "/proc/$pid/exe")
    [[ $exe != *"(deleted)" ]] ||
      fail "\`/usr/local/bin/$unit\` was replaced at $(at /usr/local/bin/$unit). \`$unit.service\` still runs the file that was there before."
    [[ $exe == "/usr/local/bin/$unit" ]] || fail "\`$unit.service\` runs \`$(short "$exe")\`, and not the installed program."
  done

  stage "Your station-api is in ~/.local/bin"
  if [[ -L $OWN && ! -e $OWN ]]; then
    fail "\`~/.local/bin/station-api\` is a link to \`$(readlink "$OWN")\`, and there is no such file."
  elif [[ ! -f $OWN ]]; then
    file=$(others | grep '/bin/station-api$' | head -n 1)
    [[ -z $file ]] || fail "There is none. An installed one is in \`$(short "${file%/*}")\`."
    file=$(others | head -n 1)
    [[ -z $file ]] || fail "There is none. \`$(short "$file")\` is built, and has not been installed."
    [[ ! -e /root/.local/bin/station-api ]] || fail "There is none. An installed one is in \`/root/.local/bin\`, root's home directory."
    fail "There is no such file, and no \`station-api\` that has been built anywhere in your home directory."
  fi
  [[ $(stat -L -c %U "$OWN") == "$L" ]] ||
    fail "The file belongs to \`$(stat -L -c %U "$OWN")\`, although it is in your home directory. You could not write to it without \`sudo\`."
  as "$L" test -x "$OWN" || fail "The file has the mode \`$(mode "$OWN")\`, so you cannot run it."

  stage "It is built from source"
  ! cmp -s "$OWN" $INSTALLED || fail "It is the installed program, byte for byte: a copy, and not one that you have built."
  [[ $(head -c 4 "$OWN" | tr -d '\177') == ELF ]] || fail "It is not a compiled program, but $(file -bL "$OWN")."

  stage "With --check it names the address and the port"
  want=$(address)
  said=$(says "$OWN")
  status=$?
  case $status in
    124) fail "\`~/.local/bin/station-api --check\` does not end. The check stopped it after five seconds." ;;
    139) fail "\`~/.local/bin/station-api --check\` crashes (status 139). \`printf\` and its relatives do that when a value does not have the type that the text announces." ;;
  esac
  if ! names "$said" "$want"; then
    # Is there a newer one that was not installed, or a source that was not built?
    while read -r file; do
      names "$(says "$file")" "$want" &&
        fail "It prints \`$said\`, without them. \`$(short "$file")\` names them, but that one has not been installed."
    done < <(others)
    file=$HOME_L/station/api.c
    if [[ $file -nt $OWN ]] && ! cmp -s "$file" /usr/local/src/station/api.c; then
      fail "It prints \`$said\`, without them. \`~/station/api.c\` was last changed at $(date -r "$file" +%H:%M:%S), and this program was installed at $(date -r "$OWN" +%H:%M:%S)."
    fi
    fail "It prints \`$said\`. The settings say \`$want\`."
  fi
  ((status == 0)) || fail "It names them, but then it ends with status $status, as if the settings were wrong."
  said=$(elsewhere check "$OWN" 127.0.0.1:8099)
  [[ -z $said ]] || names "$said" 127.0.0.1:8099 ||
    fail "With \`api_listen = 127.0.0.1:8099\` in the settings it prints \`$said\`. So the address is part of the text, and does not come from the settings."

  stage "It still answers requests"
  said=$(elsewhere serve "$OWN" 127.0.0.1:8099)
  [[ $said == ok ]] || fail "Started with port 8099 in the settings, it answers \`/health\` with \`${said:-nothing}\`. The installed one answers \`ok\`."
  note "The check started it for a moment with port 8099 in its settings, and it answered."
}
