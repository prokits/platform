OWN=$HOME_L/.local/bin/station-api
INSTALLED=/usr/local/bin/station-api
SETTINGS=/etc/station/station.conf

# The package of the library that ldd shows. dpkg knows the file under its path in /usr, because /lib is only a link.
answer_library() {
  local file
  file=$(ldd $INSTALLED | awk '$1 ~ /^libc\./ { print $3 }')
  dpkg -S "$(realpath "$file")" | sed -E 's/:[^:]+: .*//p; s/: .*//'
}

# What a program prints with --check, started as learner. It is stopped if it does not end by itself.
says() { as "$L" timeout 5 "$1" --check 2>&1 < /dev/null; }

# The same with a different address in the settings. The files are changed only inside a mount namespace, so nobody else
# sees the change, and nothing is left of it. With "serve", the program runs as a server for a moment and gets one request.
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

# The address in the settings. The last line with an address counts, as in conf.c.
address() {
  local found
  found=$(cat $SETTINGS /etc/station/api.d/*.conf | sed -nE 's/^[[:space:]]*api_listen[[:space:]]*=[[:space:]]*([^[:space:]]+).*/\1/p' | tail -n 1)
  echo "${found:-127.0.0.1:8080}"
}

# Does this text contain the address and the port?
names() { [[ $1 == *"${2%:*}"* && $1 == *"${2##*:}"* ]]; }

# The time at which a file was changed.
at() { date -d "@$(stat -c %Z "$1")" +%H:%M; }

# A path as the learner would write it.
short() { echo "${1/#$HOME_L/\~}"; }

# All other programs with the name station-api in the home directory.
others() { find "$HOME_L" -xdev -type f -name station-api -perm -u+x ! -path "$OWN" -print 2>/dev/null; }

check_own() {
  local unit pid exe said status want file

  stage "The station still uses its own program"
  [[ -f $INSTALLED ]] || fail "The program of the station, \`$INSTALLED\`, does not exist any more. Build it again from the original source code: \`cd ~ && cp -r /usr/local/src/station original && sudo make -C original install\`."
  said=$(says $INSTALLED)
  if [[ $said == *"cannot load"* ]]; then
    fail "\`$INSTALLED --check\` prints \`$said\`. So there is a mistake in the settings in \`/etc/station\`, and not in a program."
  elif [[ $said != "station-api: configuration OK" ]]; then
    fail "The program of the station in \`/usr/local/bin\` was replaced at $(at $INSTALLED). With \`--check\`, it prints \`$said\` now. This happens if you run \`make install\` without a \`PREFIX\`. To bring the old program back, run \`cp -r /usr/local/src/station ~/original\`, and then \`sudo make -C ~/original install\`."
  fi
  for unit in station-collect station-api; do
    pid=$(main_pid $unit)
    [[ $(unit_state $unit) == active && $pid != 0 ]] || fail "The service \`$unit\` is not running. Its state is \`$(unit_state $unit)\`. Start it with \`sudo systemctl start $unit\`."
    exe=$(readlink "/proc/$pid/exe")
    [[ $exe != *"(deleted)" ]] ||
      fail "The file \`/usr/local/bin/$unit\` was replaced at $(at /usr/local/bin/$unit), and the service \`$unit\` still uses the old one. Restart it with \`sudo systemctl restart $unit\`."
    [[ $exe == "/usr/local/bin/$unit" ]] || fail "The service \`$unit\` uses the program \`$(short "$exe")\`. It should use \`/usr/local/bin/$unit\`."
  done

  stage "Your own program is installed in ~/.local/bin"
  if [[ -L $OWN && ! -e $OWN ]]; then
    fail "\`~/.local/bin/station-api\` is a link to \`$(readlink "$OWN")\`, but there is no such file."
  elif [[ ! -f $OWN ]]; then
    file=$(others | grep '/bin/station-api$' | head -n 1)
    [[ -z $file ]] || fail "The file \`~/.local/bin/station-api\` does not exist. You have installed the program in \`$(short "${file%/*}")\` instead. Write the \`PREFIX\` as a complete path: \`PREFIX=\$HOME/.local\`."
    file=$(others | head -n 1)
    [[ -z $file ]] || fail "The file \`~/.local/bin/station-api\` does not exist. You have built the program, because there is a \`$(short "$file")\`, but you have not installed it yet. Run \`make install PREFIX=\$HOME/.local\` in the directory \`~/station\`."
    [[ ! -e /root/.local/bin/station-api ]] || fail "The file \`~/.local/bin/station-api\` does not exist. The program is in \`/root/.local/bin\`, the home directory of root, so you have used \`sudo\`. Run the command again without \`sudo\`."
    fail "The file \`~/.local/bin/station-api\` does not exist, and there is no other \`station-api\` in your home directory. Go to the directory \`~/station\`, and run \`make install PREFIX=\$HOME/.local\`."
  fi
  [[ $(stat -L -c %U "$OWN") == "$L" ]] ||
    fail "The program is in the right place, but it belongs to \`$(stat -L -c %U "$OWN")\`, so you cannot change it later. This happens if you use \`sudo make install\`. Give all files back to yourself with \`sudo chown -R learner: ~/.local ~/station\`, and install the program again without \`sudo\`."
  as "$L" test -x "$OWN" || fail "You are not allowed to run the program, because it has the permissions \`$(mode "$OWN")\`. Add the permission with \`chmod u+x ~/.local/bin/station-api\`."

  stage "You have built it yourself"
  ! cmp -s "$OWN" $INSTALLED || fail "\`~/.local/bin/station-api\` is only a copy of the installed program. Build your own one from the source code in \`~/station\`."
  [[ $(head -c 4 "$OWN" | tr -d '\177') == ELF ]] || fail "\`~/.local/bin/station-api\` is not a program that a compiler has built. \`file\` says that it is $(file -bL "$OWN")."

  stage "It prints the address and the port"
  want=$(address)
  said=$(says "$OWN")
  status=$?
  case $status in
    124) fail "\`~/.local/bin/station-api --check\` does not end by itself. The check has stopped it after five seconds." ;;
    139) fail "\`~/.local/bin/station-api --check\` crashes. This happens if a placeholder does not fit its value. Use \`%s\` for the address, because it is a text, and \`%d\` for the port, because it is a number. \`make\` warns you about this mistake." ;;
  esac
  if ! names "$said" "$want"; then
    # Is there a newer one that was not installed, or source code that was not built?
    while read -r file; do
      names "$(says "$file")" "$want" &&
        fail "Your installed program prints \`$said\`, without the address. But \`$(short "$file")\` prints it, so you have built the new version and not installed it yet. Run \`make install PREFIX=\$HOME/.local\` again."
    done < <(others)
    file=$HOME_L/station/api.c
    if [[ $file -nt $OWN ]] && ! cmp -s "$file" /usr/local/src/station/api.c; then
      fail "Your program prints \`$said\`, without the address. You have changed \`~/station/api.c\` at $(date -r "$file" +%H:%M:%S), but the program was installed before that, at $(date -r "$OWN" +%H:%M:%S). Run \`make install PREFIX=\$HOME/.local\` again."
    fi
    fail "Your program prints \`$said\`. After \`OK\`, it should also print the address and the port from the settings, \`$want\`. Change line 208 in \`~/station/api.c\`."
  fi
  ((status == 0)) || fail "Your program prints the address, but then it ends with the exit status $status, which means that something is wrong. It should be 0, so leave the line \`return 0;\` as it was."
  said=$(elsewhere check "$OWN" 127.0.0.1:8099)
  [[ -z $said ]] || names "$said" 127.0.0.1:8099 ||
    fail "The check has started your program with different settings, with the port 8099, but it still printed \`$said\`. So you have written the address into the text. Use the placeholders \`%s\` and \`%d\` and the values \`conf.api_address\` and \`conf.api_port\`."

  stage "It still answers questions about the weather"
  said=$(elsewhere serve "$OWN" 127.0.0.1:8099)
  [[ $said == ok ]] || fail "The check has started your program for a moment and asked it for \`/health\`. The answer was \`${said:-nothing}\`, and it should be \`ok\`. Perhaps you have changed one more line in \`api.c\`. Compare it with the original: \`diff /usr/local/src/station/api.c ~/station/api.c\`."
  note "The check has also started your program for a moment with the port 8099, and it answered."
}
