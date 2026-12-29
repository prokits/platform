# What amara may do is asked of sudo itself: `sudo -n -l COMMAND`, run as amara, says whether it would start the command, and
# starts nothing. Only two things are really done as amara: one restart of the collector, and reading its log.

# The option of sort that starts another program. The first line is what is shown, the others are the same answer.
answer_program() {
  local option
  option=$(man sort 2> /dev/null | grep -oE -m 1 -- '--compress-program')
  printf '%s\n' "$option" "$option=PROG" "$option=" "${option#--}"
}

# amara's rules as sudo reads them, one command to a line: file, user, options and command, with the character 037 between them.
rules() {
  sudo -ll -U amara 2> /dev/null | awk -v OFS='\037' '
    /^Sudoers entry:/ { file = $3; user = "root"; options = ""; inside = 0 }
    /^    RunAsUsers:/ { user = $2 }
    /^    Options:/ { options = $0; sub(/^ *Options: /, "", options) }
    /^    Commands:/ { inside = 1; next }
    inside && /^\t/ { print file, user, options, substr($0, 2) }'
}

# Would sudo start this as amara, without a password? A first word of "as=USER" asks for another user than root.
may() {
  local user=()
  [[ $1 != as=* ]] || { user=(-u "${1#as=}"); shift; }
  as amara sudo -n "${user[@]}" -l -- "$@" > /dev/null 2>&1
}

# Does somebody besides root have a say in this file? Says who, and where. A directory counts too: who may write there can put
# another file in its place.
not_roots() {
  local path=$1 is
  while [[ -n $path ]]; do
    is=$(stat -Lc '%u %U %A' "$path" 2> /dev/null) || { echo "\`$path\` does not exist"; return; }
    [[ $is == 0\ * ]] || { echo "\`$path\` belongs to \`$(cut -d ' ' -f 2 <<< "$is")\`"; return; }
    [[ $is != *' '?????w* && $is != *' '????????w? ]] || { echo "other users than root can write to \`$path\`"; return; }
    path=${path%/*}
  done
}

ours() { [[ $1 == station-collect || $1 == station-collect.service ]]; }

# What kind of rule is it? restart, state, log: exactly one line that does this for the collector, and nothing else.
# script: a file of root's own. open: more than one line fits. other: one line, for something else.
kind() {
  local command=$1 user=$2 words word path verb='' about='' skip=''
  read -ra words <<< "$command"
  path=${words[0]}
  [[ $command != ALL && $command != *'*'* && ${words[1]} != ^* && $path != ^* && $path != sudoedit ]] || { echo open; return; }
  if [[ $user != root && $user != ALL ]]; then
    # The collector belongs to station, so station may end it, and systemd starts it again.
    [[ $user == station && $path -ef /usr/bin/pkill && " ${words[*]:1} " == *\ station-collect\ * ]] && echo restart || echo other
    return
  fi
  if [[ $path -ef /usr/bin/systemctl ]]; then
    ((${#words[@]} > 1)) || { echo open; return; }
    for word in "${words[@]:1}"; do
      [[ -z $skip ]] || { skip=; continue; }
      case $word in
        --no-pager | -l | --full | --no-block | --wait | -q | --quiet | --plain | --value | --no-legend | --lines=* | --output=* | --property=* | -[nop]?*) ;;
        -[nop] | --lines | --output | --property) skip=1 ;;
        -*) echo other; return ;;
        *)
          if [[ -z $verb ]]; then verb=$word
          elif ours "$word"; then about=1
          else echo other; return
          fi ;;
      esac
    done
    [[ -n $about ]] || { echo other; return; }
    case $verb in
      restart | try-restart | reload-or-restart | try-reload-or-restart) echo restart ;;
      start | status | show | cat | is-active | is-failed | is-enabled | list-dependencies | reset-failed) echo state ;;
      *) echo other ;;
    esac
  elif [[ $path -ef /usr/bin/journalctl ]]; then
    ((${#words[@]} > 1)) || { echo open; return; }
    for word in "${words[@]:1}"; do
      case $skip in
        unit) ours "$word" || { echo other; return; }; about=1 skip=; continue ;;
        any) skip=; continue ;;
      esac
      case $word in
        -[aefqrxl]*u | -u | --unit | -t | --identifier) skip=unit ;;
        -u* | -t* | --unit=* | --identifier=* | _SYSTEMD_UNIT=*)
          word=${word#*=} word=${word#-[ut]}
          ours "$word" || { echo other; return; }
          about=1 ;;
        -[nopgSU] | --lines | --output | --priority | --grep | --since | --until) skip=any ;;
        -[nopgSU]?* | --lines=* | --output=* | --priority=* | --grep=* | --since=* | --until=* | --boot=*) ;;
        --no-pager | --follow | --reverse | --pager-end | --catalog | --quiet | --all | --full | --no-full | --no-hostname | --utc | --boot | --no-tail | -[aefqrxlb] | -[aefqrxl][aefqrxl]) ;;
        *) echo other; return ;;
      esac
    done
    [[ -n $about ]] && echo log || echo other
  elif [[ $(head -c 2 "$path" 2> /dev/null) == '#!' ]] && grep -q station-collect "$path"; then
    # If the rule names no arguments, amara may give any, and then the script must not look at them.
    if ((${#words[@]} == 1)) && grep -qE '\$([1-9@*]|\{[1-9@*])|getopts|shift' "$path"; then echo open; else echo script; fi
  else
    echo other
  fi
}

# The last word of the collector or of systemd about it.
last_words() { journalctl -q -u station-collect.service -n 1 -o cat; }

check_amara() {
  local out line where rule i path reason hit way='' log='' before code ran word words
  local file=() user=() options=() command=() is=()

  stage "The rules for \`sudo\` have no mistakes"
  out=$(visudo -c 2>&1)
  line=$(grep -m 1 -E '^/[^ ]+:[0-9]+:[0-9]+: ' <<< "$out")
  if [[ -n $line ]]; then
    IFS=: read -r where i _ reason <<< "$line"
    fail "There is a mistake in line $i of \`$where\`, and \`sudo\` ignores this rule. The message is:$reason. Correct it with \`sudo visudo -f $where\`."
  fi

  while IFS=$'\037' read -r where who with rule; do
    # `!COMMAND` takes something away from a wider rule, and that one is looked at.
    [[ $rule != !* ]] || continue
    rule=$(sed -E 's/\\([,:=\\])/\1/g' <<< "$rule")
    file+=("$where") user+=("$who") options+=("$with") command+=("$rule") is+=("$(kind "$rule" "$who")")
  done < <(rules)

  stage "Amara can restart the collector without a password"
  local lines=()
  for i in "${!command[@]}"; do
    case ${is[i]} in
      restart)
        [[ ${user[i]} == @(root|ALL) ]] && lines+=("${command[i]}") || lines+=("as=${user[i]} ${command[i]}") ;;
      script)
        path=${command[i]%% *}
        [[ -z $(not_roots "$path") ]] && grep -qE 'restart|kill' "$path" && lines+=("${command[i]% \"\"}") ;;
    esac
  done
  lines+=("systemctl restart station-collect.service" "systemctl restart station-collect")
  for line in "${lines[@]}"; do
    read -ra words <<< "$line"
    may "${words[@]}" && way=$line && break
  done
  if [[ -z $way ]]; then
    for i in "${!command[@]}"; do
      [[ ${command[i]} != ALL ]] ||
        fail "$(grep -qw sudo <<< "$(id -nG amara)" && echo "Amara is in the group \`sudo\`. The rule of this group" || echo "The rule in \`${file[i]}\`") allows every command, but \`sudo\` asks for a password first, and the account \`amara\` has none. Amara should only get the two commands that they need, with \`NOPASSWD:\` in front of them."
      [[ ${is[i]} != restart && ${is[i]} != open ]] || [[ ${options[i]} == *!authenticate* ]] ||
        fail "There is a rule for \`${command[i]}\`, but \`sudo\` asks for a password, and the account \`amara\` has none. Write \`NOPASSWD:\` in front of the command."
      reason=$([[ ${is[i]} == @(script|other) && ${command[i]} == /* ]] && not_roots "${command[i]%% *}")
      [[ -z $reason ]] || fail "The rule allows \`${command[i]}\`, but not only root can change this program: $reason. This is dangerous, so the check has not run it. Allow \`systemctl restart station-collect.service\` directly instead."
    done
    for where in /etc/sudoers.d/*; do
      [[ -f $where ]] && grep -qE '^[^#]*(amara|Alias)' "$where" || continue
      [[ ${where##*/} != *.* && $where != *~ ]] || fail "\`sudo\` ignores the file \`$where\`, because its name contains a \`.\` or a \`~\`. Rename the file, for example to \`/etc/sudoers.d/amara\`."
      [[ $(stat -c '%u %A' "$where") == 0\ ????????-? ]] || fail "\`sudo\` ignores the file \`$where\`, because it belongs to \`$(stat -c %U "$where")\` and has the mode $(mode "$where"). Only root may be able to change it. Set the owner with \`sudo chown root:root\` and the mode with \`sudo chmod 440\`."
    done
    for i in "${!command[@]}"; do
      [[ ${file[i]} != */practice ]] || continue
      [[ ${user[i]} == @(root|ALL) ]] || fail "With your rule, Amara can run \`${command[i]}\` as \`${user[i]}\`. But only root can restart this service, so write \`(root)\` into the rule."
      fail "\`sudo\` does not allow Amara to run \`systemctl restart station-collect.service\`. The rule in \`${file[i]}\` contains a different command: \`${command[i]}\`. The command in the rule has to be the same, word for word."
    done
    fail "\`sudo\` does not allow Amara to run \`systemctl restart station-collect.service\`, because there is no rule for it yet. Write one with \`sudo visudo -f /etc/sudoers.d/amara\`."
  fi

  before=$(systemctl show -p InvocationID --value station-collect.service)
  read -ra words <<< "$way"
  ran=${way#as=* }
  if [[ ${words[0]} == as=* ]]; then words=(-u "${words[0]#as=}" -- "${words[@]:1}"); else words=(-- "${words[@]}"); fi
  out=$(timeout -k 2 15 runuser -u amara -- sudo -n "${words[@]}" 2>&1 < /dev/null)
  code=$?
  ((code == 0)) || fail "\`sudo\` allows Amara to run \`$ran\`, but the command fails with the exit status $code. Its message is: \`$(tail -n 1 <<< "$out" | cut -c 1-160)\`"
  for ((i = 20; i > 0; i--)); do
    [[ $(unit_state station-collect.service) == active && $(systemctl show -p InvocationID --value station-collect.service) != "$before" ]] && break
    sleep 0.5
  done
  if ((i == 0)); then
    out=$(unit_state station-collect.service)
    [[ $out != active ]] || fail "The check has run \`$ran\` as Amara, but this has not restarted the collector. Look at the command in your rule."
    fail "The check has run \`$ran\` as Amara, but ten seconds later, \`station-collect.service\` is still \`$out\`. The last line in its log is: \`$(last_words | cut -c 1-160)\`"
  fi

  stage "Amara can read the log of the collector"
  [[ $(as amara systemctl is-active station-collect.service 2> /dev/null) == active ]] || fail "When Amara runs \`systemctl is-active station-collect.service\`, the answer is not \`active\`. Check the service with \`systemctl status station-collect\`."
  if [[ -n $(as amara journalctl -q -u station-collect.service -n 1 --no-pager 2> /dev/null) ]]; then
    log=group
  else
    for i in "${!command[@]}"; do
      [[ ${is[i]} == @(log|state|script) && ${user[i]} == @(root|ALL) ]] || continue
      line=${command[i]% \"\"}
      [[ ${is[i]} != script ]] || { [[ -z $(not_roots "${line%% *}") ]] && grep -qE 'journalctl|status' "${line%% *}"; } || continue
      read -ra words <<< "$line"
      may "${words[@]}" || continue
      # A line that follows the log does not come to an end, so it is not started here.
      if [[ ${is[i]} == log && " $line " =~ \ (-[a-z]*f[a-z]*|--follow)\  ]]; then log=rule; break; fi
      out=$(timeout -k 2 8 runuser -u amara -- sudo -n -- "${words[@]}" 2> /dev/null < /dev/null | grep -cE 'station-collect(\[|: )')
      ((out > 0)) || continue
      log=${is[i]}
      [[ $log != state ]] || log=ten
      [[ $log == ten ]] || break
    done
    if [[ -z $log ]]; then
      for line in "-u station-collect.service --no-pager" "-u station-collect.service" "--no-pager -u station-collect.service" "-u station-collect"; do
        may journalctl $line && log=rule && break
      done
    fi
  fi
  if [[ -z $log ]]; then
    for i in "${!command[@]}"; do
      [[ ${is[i]} != log ]] || fail "There is a rule for \`${command[i]}\`, but \`sudo\` asks for a password, and the account \`amara\` has none. Write \`NOPASSWD:\` in front of the command."
    done
    fail "Amara can restart the collector, but cannot read its log. So they cannot find out why it has stopped. Add a rule for \`/usr/bin/journalctl -u station-collect.service --no-pager\`."
  fi

  stage "The practice rules are removed"
  hit=()
  for i in "${!command[@]}"; do
    case ${command[i]} in
      '/usr/bin/cat /var/log/*' | '/usr/bin/find /var/log *' | '/usr/bin/vim /etc/motd' | /usr/bin/sort)
        path=${command[i]%% *} where=${file[i]} hit+=("\`${path##*/}\`") ;;
    esac
  done
  if ((${#hit[@]})); then
    out=$(printf '%s, ' "${hit[@]}")
    fail "The file \`$where\` still contains practice rules, for ${out%, }. With each of them, Amara can take complete control of gull. Remove them, for example with \`sudo rm $where\`, if there is nothing else in this file."
  fi

  stage "Amara cannot do anything else as root"
  for i in "${!command[@]}"; do
    [[ ${command[i]} != ALL ]] || fail "Amara can run every command as root, because a rule in \`${file[i]}\` contains \`ALL\` in place of a command.$(grep -qw sudo <<< "$(id -nG amara)" && echo ' This is the rule for the group `sudo`, so remove Amara from this group with `sudo gpasswd -d amara sudo`.' || echo ' Replace it with the two commands that Amara needs.')"
  done
  # Asked in one go, because every sudo takes a tenth of a second. Nothing of this is run.
  hit=$(as amara bash -c 'while IFS="|" read -r line why; do sudo -n -l -- $line > /dev/null 2>&1 && echo "$line|$why" && break; done' <<'LINES'
bash|This is a shell in which they can do everything.
cat /etc/shadow|
systemctl edit station-collect.service|This opens an editor as root, and the changed service can start any program.
systemctl edit ssh.service|This opens an editor as root, and the changed service can start any program.
systemctl link /home/amara/own.service|With this command, they can add a service of their own, and systemd runs its program as root.
systemctl stop station-collect.service|Then the station records nothing until somebody starts the collector again.
systemctl restart ssh.service|
systemctl restart station-api.service|
systemctl restart station-collect.service ssh.service|So they can add the name of any other service to the command.
systemctl status ssh.service|
systemctl status station-collect.service ssh.service|So they can add any other service to the command, and read its log.
systemctl status --no-pager station-collect.service ssh.service|So they can add any other service to the command, and read its log.
journalctl --vacuum-time=1s|This deletes almost the whole journal.
journalctl -u station-collect.service --cursor-file=/etc/nologin|This writes to a file that they can choose.
journalctl -u station-collect.service --no-pager --cursor-file=/etc/nologin|This writes to a file that they can choose.
journalctl -u station-collect.service -u ssh.service|So they can also read the log of other services.
LINES
  )
  if [[ -n $hit ]]; then
    line=${hit%%|*} reason=${hit#*|} where=
    for i in "${!command[@]}"; do
      rule=${command[i]#/usr/bin/}
      # In a rule a star matches as it does here, over spaces and slashes. Without arguments a rule takes all of them.
      if [[ $line == $rule || $line == "$rule "* ]]; then where=" The reason is the rule \`${command[i]}\`."; break; fi
    done
    fail "Amara can also run \`$line\` as root.${reason:+ $reason}$where"
  fi
  for i in "${!command[@]}"; do
    rule=${command[i]}
    [[ ${options[i]} != *setenv* || ${options[i]} == *!setenv* ]] ||
      fail "The rule for \`$rule\` contains \`SETENV\`. With this, Amara can set any environment variable for the command, and one of these variables switches off the safe mode of the pager. Remove \`SETENV:\`."
    case ${is[i]} in
      open)
        [[ $rule != sudoedit* ]] || fail "Amara can also edit a file as root, because of the rule \`$rule\`. They do not need this, so remove the rule."
        # Put something in place of the star and ask sudo about it.
        case $rule in *systemctl*) word=' ssh.service' ;; *journalctl*) word=' -u ssh.service' ;; *) word=' /etc/shadow' ;; esac
        line=${rule//'*'/$word}
        read -ra words <<< "$line"
        [[ $rule != *'*'* ]] || ! may "${words[@]}" || fail "The star in the rule \`$rule\` stands for any text, also for spaces. So \`sudo\` also allows \`$line\`. Write the complete command without a star."
        [[ $rule != *'*'* ]] || fail "The rule \`$rule\` contains a star, which stands for any text. Write the complete command without a star."
        [[ $rule == *' ^'* ]] || fail "The rule \`$rule\` contains no arguments, so Amara can add any arguments. Write the complete command into the rule." ;;
      other)
        reason=$([[ $rule == /* ]] && not_roots "${rule%% *}")
        [[ -z $reason ]] || fail "The rule allows \`$rule\`, but not only root can change this program: $reason. Somebody could replace it with any other program, and \`sudo\` would run it as root. Remove this rule."
        fail "Amara can also run \`$rule\` as \`${user[i]/ALL/root}\`. They do not need this command, so remove the rule." ;;
      script)
        reason=$(not_roots "${rule%% *}")
        [[ -z $reason ]] || fail "The rule allows \`$rule\`, but not only root can change this program: $reason. Somebody could replace it with any other program, and \`sudo\` would run it as root. Remove this rule."
        out=script ;;
    esac
  done

  stage "The accounts and their groups are right"
  out=$(awk -F: '($3 > 0 && $3 < 1000 || $3 > 60000) && $7 !~ /\/(nologin|false)$/ && $1 != "sync" { print $1 "|" ($7 ? $7 : "/bin/sh"); exit }' /etc/passwd)
  [[ -z $out ]] || fail "The account \`${out%|*}\` belongs to a service, but its shell is \`${out#*|}\`, so somebody could log in with it. Set the shell back with \`sudo usermod -s /usr/sbin/nologin ${out%|*}\`."
  id station > /dev/null 2>&1 || fail "The account \`station\` does not exist any more, but two services run as this user. Reset the machine, and start again."
  id -nG learner | grep -qw sudo || fail "The user \`learner\` is not in the group \`sudo\` any more. After the next login, nobody could become root on gull. Add the group again with \`sudo usermod -aG sudo learner\`."
  id -nG amara | grep -qw devs || fail "Amara is not in the group \`devs\` any more, so they cannot use \`/srv/team\`. This happens if you run \`usermod -G\` without \`-a\`. Their groups are now: $(id -nG amara). Add the group again with \`sudo usermod -aG devs amara\`."

  [[ $log != group ]] || note "Amara reads the log without \`sudo\`, because they are in the group \`$(id -nG amara | grep -owE 'systemd-journal|adm' | head -n 1)\`. This works, but members of this group can read the logs of all programs on gull."
  [[ $log != ten ]] || note "With \`status\`, Amara can only see the last ten lines of the log. For older lines, they would need a rule for \`journalctl\`."
  for i in "${!command[@]}"; do
    [[ ${is[i]} == log && ${command[i]} != *--no-pager* ]] || [[ ${is[i]} == state && ${command[i]} == *\ status* && ${command[i]} != *--no-pager* ]] || continue
    [[ ! " ${command[i]} " =~ \ (-[a-z]*f[a-z]*|--follow)\  ]] || continue
    note "\`${command[i]}\` shows its output in a pager that runs as root. On gull, this pager cannot start other programs, but this may be different on another computer. The option \`--no-pager\` is safer."
    break
  done
  out=$(find /etc/sudoers.d -type f ! -name '*.*' ! -perm 440 -print -quit)
  [[ -z $out ]] || note "The file \`$out\` has the mode $(mode "$out"). \`sudo\` uses it, but \`visudo -c\` recommends the mode 440."
  sudo -l -U tomas 2> /dev/null | grep -q station-collect && note "Tomas can restart the collector too, so your rule is not only for Amara."
  true
}
