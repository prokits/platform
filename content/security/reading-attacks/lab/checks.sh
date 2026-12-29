# What happened stands in gull's journal, in the days before 5 January 2027. All right answers are read from there, so
# nothing is repeated here. gull tells what it knows, and all stages but the first are looked at on desk: the evidence comes
# before the key on gull, because in the other order there would be nothing left to keep.

# The time at which somebody was let in for the first time. The first line is the shortest true answer, the others are
# other ways to write it.
answer_entered() {
  local at form
  at=$(journalctl -u ssh --until 2027-01-05 --no-pager -o short-unix | awk '/: Accepted / { print int($1); exit }')
  for form in %T %R '%b %d %T' '%b %d %R' '%-d %B %T' '%-d %B %R' '%-d %B, %T' '%-d %B, %R' '%F %T' '%F %R'; do
    date -u -d "@$at" "+$form"
  done
}

check_incident() {
  local lines let_in address account print home file user left='' state=there

  stage "gull: the journal still has all messages about the attack"
  # gull was running all through December. If the journal has no line from before the 27th, its beginning has been deleted.
  lines=$(journalctl --until 2026-12-27 --no-pager -q -n 1)
  [[ -n $lines ]] ||
    fail "The journal of gull now begins on $(date -u -d "@$(journalctl --no-pager -q -o short-unix | awk '{ print int($1); exit }')" '+%-d %B %Y'), so somebody has deleted the older messages. They are the original of your evidence, and you should keep them. Reload the page to get them back. Your own files stay."

  # "1798949568.123456 gull sshd-session[1325]: Accepted password for ..."
  lines=$(journalctl -u ssh --until 2027-01-05 --no-pager -q -o short-unix)
  let_in=$(grep ': Accepted ' <<< "$lines")
  address=$(sed -nE '1s/.* from ([0-9.]+) port .*/\1/p' <<< "$let_in")
  account=$(sed -nE '1s/.* for ([^ ]+) from .*/\1/p' <<< "$let_in")
  print=$(grep -oE 'SHA256:[A-Za-z0-9+/]+' <<< "$let_in" | head -n 1)
  tell ADDRESS "$address"
  tell ACCOUNT "$account"
  tell PRINT "$print"
  tell LOGINS "$(sed -E 's/^([0-9]+).* port ([0-9]+).*/\1 \2/' <<< "$let_in")"
  tell FAILED "$(sed -nE "s/^([0-9]+).*: Failed password for (invalid user )?([^ ]+) from $address port ([0-9]+).*/\1 \3 \4/p" <<< "$lines")"

  # Every file from which sshd takes keys, in every home directory.
  while IFS=: read -r user _ _ _ _ home _; do
    for file in "$home/.ssh/authorized_keys" "$home/.ssh/authorized_keys2"; do
      [[ -f $file ]] && ssh-keygen -lf "$file" 2> /dev/null | grep -qF "$print" && left+="$file "
    done
  done < /etc/passwd
  tell LEFT "${left%% *}"
  if ! home=$(getent passwd "$account"); then state=account
  else
    home=$(cut -d : -f 6 <<< "$home")
    [[ -d $home ]] || state=home
    [[ $state != there || -e $home/.bash_history ]] || state=emptied
  fi
  tell STATE "$state"
  tell ON_GULL "$([[ -d $HOME_L/incident ]] && echo yes)"
}

# on: desk

# All that lies in a directory, one file after the other, unpacked. The report is not evidence.
contents() {
  local file
  while IFS= read -r -d '' file; do
    case $(head -c 4 "$file" | od -An -tx1 | tr -d ' \n') in
      1f8b*) gzip -dc "$file" ;;
      fd377a58) xz -dc "$file" ;;
      *) cat "$file" ;;
    esac
    echo
  done < <(find "$1" -type f ! -path "$1/report.txt" -size -40M -print0) 2> /dev/null
}

# The value behind a name in the report. If the name is there twice, the last one that has a value.
line() { tr -d '\r' < "$report" | sed -nE "s/^[[:space:]*-]*$1[[:space:]]*[:=][[:space:]]*(.*[^[:space:]])[[:space:]]*$/\1/Ip" | tail -n 1; }

said() { date -u -d "@$1" '+%-d %B %Y, %T UTC'; }

# Read a time as people write it: "Jan 03 04:12:48", "3 January 2027, 04:12", "2027-01-03T04:12:48+0000", "3.1.2027 04:12".
# Sets AT, and EXACT if there are seconds. Without a zone it is UTC, without a year the last such day.
read_time() {
  local text=${1,,} clock zone rest day month year name i
  AT='' EXACT=''
  [[ $text =~ ([0-9]{1,2}):([0-9]{2})(:([0-9]{2}))?([.,][0-9]+)?[[:space:]]*(z|utc|gmt|[+-][0-9]{2}:?[0-9]{2})? ]] || return 1
  clock="${BASH_REMATCH[1]}:${BASH_REMATCH[2]}:${BASH_REMATCH[4]:-00}" EXACT=${BASH_REMATCH[4]} zone=${BASH_REMATCH[6]:-utc}
  rest=${text/"${BASH_REMATCH[0]}"/ }
  if [[ $rest =~ (20[0-9]{2})[-/.]([0-9]{1,2})[-/.]([0-9]{1,2}) ]]; then
    year=${BASH_REMATCH[1]} month=${BASH_REMATCH[2]} day=${BASH_REMATCH[3]}
  elif [[ $rest =~ ([0-9]{1,2})[-/.]([0-9]{1,2})[-/.](20[0-9]{2})? ]]; then
    day=${BASH_REMATCH[1]} month=${BASH_REMATCH[2]} year=${BASH_REMATCH[3]}
    ((10#$month <= 12)) || { i=$day day=$month month=$i; }
  else
    i=0
    for name in jan feb mar apr may jun jul aug sep oct nov dec; do
      i=$((i + 1))
      [[ $rest =~ (^|[^a-z])$name ]] && month=$i && break
    done
    [[ $rest =~ (^|[^0-9])([0-9]{1,2})([^0-9]|$) ]] && day=${BASH_REMATCH[2]}
    [[ $rest =~ (20[0-9]{2}) ]] && year=${BASH_REMATCH[1]}
  fi
  [[ -n $day && -n $month ]] || return 2
  AT=$(date -u -d "${year:-$(date -u +%Y)}-$month-$day $clock $zone" +%s 2> /dev/null) || return 3
  if [[ -z $year ]] && ((AT > $(date -u +%s))); then
    AT=$(date -u -d "$(($(date -u +%Y) - 1))-$month-$day $clock $zone" +%s 2> /dev/null) || return 3
  fi
}

# Is AT this moment? With seconds it may be a little beside it, because one attempt takes some. Without, the minute counts.
is_time() { if [[ -n $EXACT ]]; then ((AT >= $1 - 1 && AT <= $1 + ${2:-1})); else ((AT / 60 == $1 / 60)); fi; }

# Right but for the hour, or the half hour: a time from another zone.
other_zone() { local off=$((AT - $1 / 60 * 60)); [[ -z $EXACT ]] || off=$((AT - $1)); ((off != 0 && off % 900 == 0 && off >= -50400 && off <= 50400)); }

# read_time for one line of the report, or the reason why it cannot be read.
time_in() {
  read_time "$2" && return
  case $? in
    1) fail "The report says \`$1: $2\`, but there is no time in it. Write the date and the time, for example \`27 December 2026, 07:54\`." ;;
    2) fail "The report says \`$1: $2\`, but the date is missing. Write the date and the time, for example \`27 December 2026, 07:54\`." ;;
    *) fail "The report says \`$1: $2\`, but this date does not exist. Check the day and the month." ;;
  esac
}

check_incident() {
  local dir=$HOME_L/incident report=$HOME_L/incident/report.txt all value name at port missing key found entered second

  stage "desk: \`~/incident\` contains the log"
  if [[ ! -d $dir ]]; then
    [[ -z $ON_GULL ]] || fail "The directory \`~/incident\` is on gull, but it should be on desk. The attacker has already been on gull, so the evidence is not safe there. Create the directory on desk, and copy the files with \`scp\`."
    fail "There is no directory \`~/incident\` on desk yet. Create it with \`mkdir ~/incident\`."
  fi
  all=$(mktemp) && trap 'rm -f "$all"' EXIT
  contents "$dir" > "$all"
  [[ -s $all ]] || fail "The directory \`~/incident\` on desk does not contain any evidence yet. Copy the log and the key from gull into it."
  missing=0
  while read -r at port; do
    grep -qaE "Accepted [a-z]+ for $ACCOUNT from $ADDRESS port $port " "$all" || missing=$((missing + 1))
  done <<< "$LOGINS"
  value=$(comm -13 <(grep -aoE "Failed password for (invalid user )?[^ ]+ from $ADDRESS port [0-9]+" "$all" | sed -E 's/.* for (invalid user )?([^ ]+) from .* ([0-9]+)$/\2 \3/' | sort -u) <(cut -d ' ' -f 2,3 <<< "$FAILED" | sort -u) | grep -c .)
  found=$(cut -d ' ' -f 2,3 <<< "$FAILED" | sort -u | wc -l)
  if ((missing > 0)); then
    ((value == found)) && fail "The log is missing in \`~/incident\`. On desk, copy it with \`scp gull:ssh.log ~/incident/\`."
    fail "The log in \`~/incident\` contains failed attempts, but $( ((missing > 1)) && echo "none of the two successful logins" || echo "only one of the two successful logins"). It should contain all messages of \`ssh\` until 5 January."
  fi
  ((value < found)) || fail "The log in \`~/incident\` only contains the successful logins. The failed attempts are important too, because they show how the attacker found the password. Copy the complete file \`ssh.log\`."
  ((value == 0)) || fail "The log in \`~/incident\` is not complete, because the failed attempts of $value connections are missing. It should contain all messages of \`ssh\` from 27 December until 5 January."
  read -r entered _ <<< "$LOGINS"
  # The hour may be written for another zone, so it is left out. JSON and the export format count seconds, and a journal file
  # begins with these eight letters.
  grep -qaE "$(date -u -d "@$entered" +:%M:%S)|$entered|^LPKSHHRH" "$all" ||
    fail "The log in \`~/incident\` contains the messages, but not their dates and times. Create it again with \`sudo journalctl -u ssh --until 2027-01-05 > ssh.log\`, without the option \`-o\`."

  stage "desk: \`~/incident\` contains the key of the attacker"
  found=
  while read -r key; do
    ssh-keygen -lf - <<< "$key" 2> /dev/null | grep -qF "$PRINT" && found=$key && break
  done < <(grep -aoE '(ssh|ecdsa|sk)-[a-z0-9@.-]+ AAAA[A-Za-z0-9+/=]+( [[:print:]]*)?' "$all" | sort -ru)
  if [[ -z $found ]]; then
    value="The key of the attacker is missing in \`~/incident\`."
    ssh-keygen -lf - < <(grep -aoE '(ssh|ecdsa|sk)-[a-z0-9@.-]+ AAAA[A-Za-z0-9+/=]+' "$all" | head -n 1) > /dev/null 2>&1 &&
      value="There is a key in \`~/incident\`, but it is not the key of the attacker, because its fingerprint is different."
    [[ -n $LEFT ]] || fail "$value You have already deleted it on gull, so you cannot copy it any more. Reload the page to get it back on gull. Your own files stay. Then copy the key before you delete it."
    fail "$value On gull, save it with \`sudo cat $LEFT > pat_keys\`, and then copy the file \`pat_keys\` to desk."
  fi
  [[ $(wc -w <<< "$found") -gt 2 ]] || note "The key in \`~/incident\` has lost its comment, which is the last word of the line on gull. Evidence should be complete, so it is better to copy the whole file."

  stage "desk: the report describes what happened"
  if [[ ! -f $report ]]; then
    value=$(find "$dir" -maxdepth 1 -iname '*report*' -printf '%f\n' | head -n 1)
    fail "There is no file \`report.txt\` in \`~/incident\` yet.${value:+ But there is a file with the name \`$value\`. Rename it.}"
  fi
  missing=
  for name in address account entered; do
    [[ -n $(line "$name") ]] || missing+="${missing:+, }\`$name:\`"
  done
  [[ -z $missing ]] || fail "The report does not contain a value for $missing yet. Each line has a name, a colon and a value, for example \`account: root\`."

  value=$(line address)
  if [[ ! $value =~ (^|[^0-9.])"$ADDRESS"([^0-9.]|\.?$) ]]; then
    [[ $value =~ [0-9]+\.[0-9]+\.[0-9]+\.[0-9]+ ]] || fail "The report says \`address: $value\`. This is not an IP address. An IP address has four numbers with dots between them."
    fail "The report says \`address: $value\`, but the attacker used another address. You find it in the lines with \`Accepted\` in \`ssh.log\`."
  fi

  value=$(line account)
  if ! grep -qiE "(^|[^a-z0-9_-])$ACCOUNT([^a-z0-9_-]|$)" <<< "$value"; then
    name=$(grep -oE '[a-z0-9_-]+' <<< "${value,,}" | grep -xF "$(cut -d ' ' -f 2 <<< "$FAILED" | sort -u)" | head -n 1)
    [[ -z $name ]] || fail "The report says \`account: $value\`. The attacker also tried passwords for \`$name\`, but none of these attempts was successful. Look for the account in the lines with \`Accepted\`."
    fail "The report says \`account: $value\`, but the attacker used another account. You find it in the lines with \`Accepted\` in \`ssh.log\`."
  fi

  value=$(line entered)
  time_in entered "$value"
  second=$(sed -n '2s/ .*//p' <<< "$LOGINS")
  if ! is_time "$entered"; then
    value="In the report, the time after \`entered:\` is $(said "$AT")."
    other_zone "$entered" && fail "$value The minutes are right, but the hour is not. The journal of gull uses the time zone UTC, so write the time as you see it in \`ssh.log\`."
    ! is_time "$second" || fail "$value This is the second successful login. Write down the first one."
    while read -r at _; do
      is_time "$at" 0 && fail "$value But this attempt failed, because the password was wrong. Look for the first line with \`Accepted\`."
    done <<< "$FAILED"
    ((AT < entered)) && fail "$value But the first successful login was later. Look for the first line with \`Accepted\` in \`ssh.log\`."
    fail "$value But the first successful login was earlier. Look for the first line with \`Accepted\` in \`ssh.log\`."
  fi

  stage "gull: the attacker cannot use the key any more"
  [[ -z $LEFT ]] || fail "The key of the attacker is still in the file \`$LEFT\` on gull, so they can log in with it, even if somebody changes the password. Delete this file. (If you have already deleted it, you have probably reloaded the page, and this has brought it back.)"

  stage "gull: the account pat and its other files are still there"
  case $STATE in
    account) fail "The account \`$ACCOUNT\` does not exist on gull any more. You should only remove the key, because pat may still need the account. Reload the page to get it back." ;;
    home) fail "The home directory of \`$ACCOUNT\` does not exist on gull any more. You should only remove the file with the key, because the other files belong to pat, and they may contain more evidence. Reload the page to get them back." ;;
    emptied) fail "In the home directory of \`$ACCOUNT\`, not only the key is missing, but also the file \`.bash_history\`. You should only remove the file with the key. Reload the page to get the other files back." ;;
  esac
}
