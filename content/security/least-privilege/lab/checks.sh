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
    [[ $is != *' '?????w* && $is != *' '????????w? ]] || { echo "\`$path\` can be written by others than root"; return; }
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

  stage "sudo reads its rules without an error"
  out=$(visudo -c 2>&1)
  line=$(grep -m 1 -E '^/[^ ]+:[0-9]+:[0-9]+: ' <<< "$out")
  if [[ -n $line ]]; then
    IFS=: read -r where i _ reason <<< "$line"
    fail "sudo cannot read line $i of \`$where\`:$reason. What it cannot read it passes over."
  fi

  while IFS=$'\037' read -r where who with rule; do
    # `!COMMAND` takes something away from a wider rule, and that one is looked at.
    [[ $rule != !* ]] || continue
    rule=$(sed -E 's/\\([,:=\\])/\1/g' <<< "$rule")
    file+=("$where") user+=("$who") options+=("$with") command+=("$rule") is+=("$(kind "$rule" "$who")")
  done < <(rules)

  stage "amara can restart the collector, and needs no password"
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
        fail "$(grep -qw sudo <<< "$(id -nG amara)" && echo "amara is in the group \`sudo\`. Its rule" || echo "The rule in \`${file[i]}\`") covers every command, and sudo asks for amara's password first. amara has none on gull, and with one they could do everything."
      [[ ${is[i]} != restart && ${is[i]} != open ]] || [[ ${options[i]} == *!authenticate* ]] ||
        fail "There is a rule, \`${command[i]}\`, and sudo asks for amara's password before it. amara has none on gull."
      reason=$([[ ${is[i]} == @(script|other) && ${command[i]} == /* ]] && not_roots "${command[i]%% *}")
      [[ -z $reason ]] || fail "The rule \`${command[i]}\` starts something that is not root's own: $reason. The check does not run that as root."
    done
    for where in /etc/sudoers.d/*; do
      [[ -f $where ]] && grep -qE '^[^#]*(amara|Alias)' "$where" || continue
      [[ ${where##*/} != *.* && $where != *~ ]] || fail "sudo passes over \`$where\`, because there is a \`.\` or a \`~\` in its name. What is in it has no effect."
      [[ $(stat -c '%u %A' "$where") == 0\ ????????-? ]] || fail "sudo passes over \`$where\`: it belongs to \`$(stat -c %U "$where")\` and has the mode $(mode "$where"), so somebody other than root could write a rule into it."
    done
    for i in "${!command[@]}"; do
      [[ ${file[i]} != */practice ]] || continue
      [[ ${user[i]} == @(root|ALL) ]] || fail "The rule \`${command[i]}\` lets amara be \`${user[i]}\`. systemd takes such an order from root."
      fail "sudo refuses \`systemctl restart station-collect.service\` to amara. In \`${file[i]}\` it reads \`${command[i]}\`, and that is another text."
    done
    fail "sudo refuses \`systemctl restart station-collect.service\` to amara. No rule allows it."
  fi

  before=$(systemctl show -p InvocationID --value station-collect.service)
  read -ra words <<< "$way"
  ran=${way#as=* }
  if [[ ${words[0]} == as=* ]]; then words=(-u "${words[0]#as=}" -- "${words[@]:1}"); else words=(-- "${words[@]}"); fi
  out=$(timeout -k 2 15 runuser -u amara -- sudo -n "${words[@]}" 2>&1 < /dev/null)
  code=$?
  ((code == 0)) || fail "amara may run \`$ran\`, and it ends with $code: \`$(tail -n 1 <<< "$out" | cut -c 1-160)\`"
  for ((i = 20; i > 0; i--)); do
    [[ $(unit_state station-collect.service) == active && $(systemctl show -p InvocationID --value station-collect.service) != "$before" ]] && break
    sleep 0.5
  done
  if ((i == 0)); then
    out=$(unit_state station-collect.service)
    [[ $out != active ]] || fail "amara ran \`$ran\`, and the collector was not started anew by that."
    fail "amara ran \`$ran\`, and ten seconds later \`station-collect.service\` is \`$out\`. The last words in its log: \`$(last_words | cut -c 1-160)\`"
  fi

  stage "amara can see its state and its log"
  [[ $(as amara systemctl is-active station-collect.service 2> /dev/null) == active ]] || fail "\`systemctl\` does not tell amara that \`station-collect.service\` is active."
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
      [[ ${is[i]} != log ]] || fail "There is a rule, \`${command[i]}\`, and sudo asks for amara's password before it. amara has none on gull."
    done
    fail "amara sees that the collector is \`active\`, and not what it has written. To amara the journal is closed, and sudo refuses \`journalctl -u station-collect.service --no-pager\` as well."
  fi

  stage "The practice rules are gone"
  hit=()
  for i in "${!command[@]}"; do
    case ${command[i]} in
      '/usr/bin/cat /var/log/*' | '/usr/bin/find /var/log *' | '/usr/bin/vim /etc/motd' | /usr/bin/sort)
        path=${command[i]%% *} where=${file[i]} hit+=("\`${path##*/}\`") ;;
    esac
  done
  if ((${#hit[@]})); then
    out=$(printf '%s, ' "${hit[@]}")
    fail "sudo still reads \`$where\`, and there amara has ${out%, }. Each of them is a way to everything on gull."
  fi

  stage "As root, amara can do nothing else"
  for i in "${!command[@]}"; do
    [[ ${command[i]} != ALL ]] || fail "amara may run every command as root: \`ALL\` in \`${file[i]}\`.$(grep -qw sudo <<< "$(id -nG amara)" && echo ' amara is in the group `sudo`.')"
  done
  # Asked in one go, because every sudo takes a tenth of a second. Nothing of this is run.
  hit=$(as amara bash -c 'while IFS="|" read -r line why; do sudo -n -l -- $line > /dev/null 2>&1 && echo "$line|$why" && break; done' <<'LINES'
bash|That is a shell with the rights of root.
cat /etc/shadow|
systemctl edit station-collect.service|That opens an editor that runs as root, and the unit it changes can start any program.
systemctl edit ssh.service|That opens an editor that runs as root, and the unit it changes can start any program.
systemctl link /home/amara/own.service|With that amara can hand systemd a unit of their own, and it starts what is in there as root.
systemctl stop station-collect.service|Then there are no readings until somebody starts it again.
systemctl restart ssh.service|
systemctl restart station-api.service|
systemctl restart station-collect.service ssh.service|A second unit gets through as well.
systemctl status ssh.service|
systemctl status station-collect.service ssh.service|A second unit gets through as well, with its log.
systemctl status --no-pager station-collect.service ssh.service|A second unit gets through as well, with its log.
journalctl --vacuum-time=1s|That deletes almost the whole journal.
journalctl -u station-collect.service --cursor-file=/etc/nologin|That writes to a file that amara names, as root.
journalctl -u station-collect.service --no-pager --cursor-file=/etc/nologin|That writes to a file that amara names, as root.
journalctl -u station-collect.service -u ssh.service|The log of another service gets through as well.
LINES
  )
  if [[ -n $hit ]]; then
    line=${hit%%|*} reason=${hit#*|} where=
    for i in "${!command[@]}"; do
      rule=${command[i]#/usr/bin/}
      # In a rule a star matches as it does here, over spaces and slashes. Without arguments a rule takes all of them.
      if [[ $line == $rule || $line == "$rule "* ]]; then where=" The rule behind it is \`${command[i]}\`."; break; fi
    done
    fail "amara may also run \`$line\` as root.${reason:+ $reason}$where"
  fi
  for i in "${!command[@]}"; do
    rule=${command[i]}
    [[ ${options[i]} != *setenv* || ${options[i]} == *!setenv* ]] ||
      fail "The rule \`$rule\` has \`SETENV\`: amara may set any variable for what runs as root. One of them unlocks the pager of \`systemctl\` and \`journalctl\`."
    case ${is[i]} in
      open)
        [[ $rule != sudoedit* ]] || fail "amara may also edit a file as root: \`$rule\`. That was not among the wishes."
        # Put something in place of the star and ask sudo about it.
        case $rule in *systemctl*) word=' ssh.service' ;; *journalctl*) word=' -u ssh.service' ;; *) word=' /etc/shadow' ;; esac
        line=${rule//'*'/$word}
        read -ra words <<< "$line"
        [[ $rule != *'*'* ]] || ! may "${words[@]}" || fail "The star in \`$rule\` takes whatever is typed there, with spaces in it. sudo also says yes to \`$line\`."
        [[ $rule != *'*'* ]] || fail "The rule \`$rule\` has a star, and a star takes whatever is typed there."
        [[ $rule == *' ^'* ]] || fail "The rule \`$rule\` says nothing about arguments, so amara may give it any." ;;
      other)
        reason=$([[ $rule == /* ]] && not_roots "${rule%% *}")
        [[ -z $reason ]] || fail "The rule \`$rule\` starts something that is not root's own: $reason. Whoever may change it decides what root runs."
        fail "amara may also run \`$rule\` as \`${user[i]/ALL/root}\`. That was not among the wishes." ;;
      script)
        reason=$(not_roots "${rule%% *}")
        [[ -z $reason ]] || fail "The rule \`$rule\` starts something that is not root's own: $reason. Whoever may change it decides what root runs."
        out=script ;;
    esac
  done

  stage "The accounts are in order"
  out=$(awk -F: '($3 > 0 && $3 < 1000 || $3 > 60000) && $7 !~ /\/(nologin|false)$/ && $1 != "sync" { print $1 "|" ($7 ? $7 : "/bin/sh"); exit }' /etc/passwd)
  [[ -z $out ]] || fail "\`${out%|*}\` is the account of a service and has the login shell \`${out#*|}\`. Nobody is meant to log in as \`${out%|*}\`."
  id station > /dev/null 2>&1 || fail "The account \`station\` is gone, and two services run as \`station\`."
  id -nG learner | grep -qw sudo || fail "You are not in the group \`sudo\` any more. In a new session nobody could become root on gull."
  id -nG amara | grep -qw devs || fail "amara is no longer in the group \`devs\`, and so has lost \`/srv/team\`. The groups of amara are now: $(id -nG amara)."

  [[ $log != group ]] || note "amara reads the log without sudo, as a member of \`$(id -nG amara | grep -owE 'systemd-journal|adm' | head -n 1)\`. That opens the log of every program on gull, and not only the collector's."
  [[ $log != ten ]] || note "\`status\` shows amara the last ten lines of the log. What is older stays closed."
  for i in "${!command[@]}"; do
    [[ ${is[i]} == log && ${command[i]} != *--no-pager* ]] || [[ ${is[i]} == state && ${command[i]} == *\ status* && ${command[i]} != *--no-pager* ]] || continue
    [[ ! " ${command[i]} " =~ \ (-[a-z]*f[a-z]*|--follow)\  ]] || continue
    note "\`${command[i]}\` opens a pager that runs as root. On gull systemd keeps it from starting programs. Do not count on that on another machine."
    break
  done
  out=$(find /etc/sudoers.d -type f ! -name '*.*' ! -perm 440 -print -quit)
  [[ -z $out ]] || note "\`$out\` has the mode $(mode "$out"). sudo reads it, and \`visudo -c\` complains: it expects 440."
  sudo -l -U tomas 2> /dev/null | grep -q station-collect && note "tomas can do the same. The rule is for more than amara."
  true
}
