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

  stage "gull: the journal still goes back to the first attempt"
  # gull was running all through December. If the journal has no line from before the 27th, its beginning has been deleted.
  lines=$(journalctl --until 2026-12-27 --no-pager -q -n 1)
  [[ -n $lines ]] ||
    fail "gull's journal now begins on $(date -u -d "@$(journalctl --no-pager -q -o short-unix | awk '{ print int($1); exit }')" '+%-d %B %Y'). What came before is deleted, and with it the original of your evidence. A reload of the page brings it back, and your own files on both computers stay."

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
  tell FIRST "$(grep -F -m 1 "$address" <<< "$lines" | cut -d . -f 1)"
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
    1) fail "\`$1:\` says \`$2\`, and there is no time of day in it." ;;
    2) fail "\`$1:\` says \`$2\`. The time of day is there, and the day is missing." ;;
    *) fail "\`$1:\` says \`$2\`, and no calendar has that day." ;;
  esac
}

check_incident() {
  local dir=$HOME_L/incident report=$HOME_L/incident/report.txt all value name at port missing key found entered second own

  stage "desk: \`~/incident\` has the journal of \`ssh\`, from the first attempt on"
  if [[ ! -d $dir ]]; then
    [[ -z $ON_GULL ]] || fail "There is no directory \`~/incident\` on desk. There is one on gull, and that is the computer that somebody got into."
    fail "There is no directory \`~/incident\` on desk."
  fi
  all=$(mktemp) && trap 'rm -f "$all"' EXIT
  contents "$dir" > "$all"
  [[ -s $all ]] || fail "\`~/incident\` on desk is there, and there is no evidence in it."
  missing=0
  while read -r at port; do
    grep -qaE "Accepted [a-z]+ for $ACCOUNT from $ADDRESS port $port " "$all" || missing=$((missing + 1))
  done <<< "$LOGINS"
  value=$(comm -13 <(grep -aoE "Failed password for (invalid user )?[^ ]+ from $ADDRESS port [0-9]+" "$all" | sed -E 's/.* for (invalid user )?([^ ]+) from .* ([0-9]+)$/\2 \3/' | sort -u) <(cut -d ' ' -f 2,3 <<< "$FAILED" | sort -u) | grep -c .)
  found=$(cut -d ' ' -f 2,3 <<< "$FAILED" | sort -u | wc -l)
  if ((missing > 0)); then
    ((value == found)) && fail "No file in \`~/incident\` has what gull's \`sshd\` wrote about these logins."
    fail "The files in \`~/incident\` have failed attempts, but $( ((missing > 1)) && echo "none" || echo "only one") of the lines in which gull let somebody in before 5 January."
  fi
  ((value < found)) || fail "The files in \`~/incident\` have the logins that succeeded, and none of the attempts that failed. How it came to the first one belongs to the evidence."
  ((value == 0)) || fail "In \`~/incident\` the failed attempts of $value connections are missing, out of $found. The journal is wanted from 27 December until 5 January."
  read -r entered _ <<< "$LOGINS"
  # The hour may be written for another zone, so it is left out. JSON and the export format count seconds, and a journal file
  # begins with these eight letters.
  grep -qaE "$(date -u -d "@$entered" +:%M:%S)|$entered|^LPKSHHRH" "$all" ||
    fail "The files in \`~/incident\` have the lines, but not when each of them was written. That format leaves the time out, and gull's journal does not keep the lines for ever."

  stage "desk: \`~/incident\` has the key, as it was found"
  found=
  while read -r key; do
    ssh-keygen -lf - <<< "$key" 2> /dev/null | grep -qF "$PRINT" && found=$key && break
  done < <(grep -aoE '(ssh|ecdsa|sk)-[a-z0-9@.-]+ AAAA[A-Za-z0-9+/=]+( [[:print:]]*)?' "$all" | sort -ru)
  if [[ -z $found ]]; then
    value="The key that opened the second login is not in \`~/incident\`."
    ssh-keygen -lf - < <(grep -aoE '(ssh|ecdsa|sk)-[a-z0-9@.-]+ AAAA[A-Za-z0-9+/=]+' "$all" | head -n 1) > /dev/null 2>&1 &&
      value="There is a key in \`~/incident\`, but it is not the one that opened the second login: the fingerprints differ."
    [[ -n $LEFT ]] || fail "$value On gull it is gone as well, so nobody can show any more what opened that login. A reload of the page puts it back there. Your own files stay."
    fail "$value It still lies on gull."
  fi
  [[ $(wc -w <<< "$found") -gt 2 ]] || note "The key in \`~/incident\` has lost its comment, the last word of the line on gull. Whoever wrote it, it is part of what was found."

  stage "desk: \`~/incident/report.txt\` says what happened"
  if [[ ! -f $report ]]; then
    value=$(find "$dir" -maxdepth 1 -iname '*report*' -printf '%f\n' | head -n 1)
    fail "There is no \`report.txt\` in \`~/incident\`.${value:+ There is a \`$value\`.}"
  fi
  missing=
  for name in address account first entered fingerprint; do
    [[ -n $(line "$name") ]] || missing+="${missing:+, }\`$name:\`"
  done
  [[ -z $missing ]] || fail "In \`report.txt\` nothing is filled in for $missing."

  value=$(line address)
  if [[ ! $value =~ (^|[^0-9.])"$ADDRESS"([^0-9.]|\.?$) ]]; then
    [[ $value =~ [0-9]+\.[0-9]+\.[0-9]+\.[0-9]+ ]] || fail "\`address:\` says \`$value\`, and there is no address in it, four numbers with dots."
    fail "\`address:\` says \`$value\`. It was compared with the lines in gull's journal in which somebody was let in before 5 January, and those have another address."
  fi

  value=$(line account)
  if ! grep -qiE "(^|[^a-z0-9_-])$ACCOUNT([^a-z0-9_-]|$)" <<< "$value"; then
    name=$(grep -oE '[a-z0-9_-]+' <<< "${value,,}" | grep -xF "$(cut -d ' ' -f 2 <<< "$FAILED" | sort -u)" | head -n 1)
    [[ -z $name ]] || fail "\`account:\` says \`$value\`. Passwords were tried for \`$name\` too, but no line in gull's journal says that one was accepted."
    fail "\`account:\` says \`$value\`. It was compared with the lines in gull's journal in which somebody was let in before 5 January, and those name another account."
  fi

  value=$(line first)
  time_in first "$value"
  if ! is_time "$FIRST" 3; then
    value="\`first:\` was read as $(said "$AT")."
    other_zone "$FIRST" && fail "$value The minutes are right, and the hour is not. gull's journal is written in UTC, and a time in the report without a zone was taken for UTC."
    ((AT < FIRST)) && fail "$value gull's journal has nothing from that address at that time. Its first line from there is later."
    fail "$value gull's journal has an earlier line from that address."
  fi

  value=$(line entered)
  time_in entered "$value"
  second=$(sed -n '2s/ .*//p' <<< "$LOGINS")
  if ! is_time "$entered"; then
    value="\`entered:\` was read as $(said "$AT")."
    other_zone "$entered" && fail "$value The minutes are right, and the hour is not. gull's journal is written in UTC, and a time in the report without a zone was taken for UTC."
    ! is_time "$second" || fail "$value That is a login from this address, but not the first."
    while read -r at _; do
      is_time "$at" 0 && fail "$value At that moment gull's \`sshd\` wrote \`Failed password\`. Nobody was let in by it."
    done <<< "$FAILED"
    ((AT < entered)) && fail "$value Until then gull's \`sshd\` had let nobody in. The line that is wanted is later."
    fail "$value gull's \`sshd\` had let somebody in before."
  fi

  value=$(line fingerprint)
  own=${PRINT#SHA256:}
  key=$(sed -E 's/^.*sha256:?[[:space:]]*//I; s/[[:space:]].*$//; s/=+$//' <<< "$value")
  if [[ $value != *"$own"* ]] && ! ssh-keygen -E md5 -lf - <<< "$found" | grep -qF "$(grep -oE '([0-9a-f]{2}:){15}[0-9a-f]{2}' <<< "$value" || echo none)"; then
    [[ $value != *AAAA* ]] || fail "\`fingerprint:\` has the key itself, or a part of it. Its fingerprint is shorter, and begins with \`SHA256:\`."
    key=${key%%[^A-Za-z0-9+/]*}
    [[ ${#key} -lt 6 || $own != "$key"* ]] || fail "\`fingerprint:\` breaks off after ${#key} characters. The beginning is right."
    [[ ${key,,} != "${own,,}" ]] || fail "\`fingerprint:\` is right but for capitals. In a fingerprint they matter."
    ! as "$L" ssh-keygen -lf "$HOME_L/.ssh/id_ed25519.pub" 2> /dev/null | grep -qF "${key:-none}" || fail "\`fingerprint:\` has the fingerprint of your own key, the one with which desk logs in."
    fail "\`fingerprint:\` says \`$value\`. It was compared with the one that gull's \`sshd\` wrote when it accepted a key before 5 January, and it is another."
  fi

  stage "gull: no account takes this key any more"
  [[ -z $LEFT ]] || fail "The key is still in \`$LEFT\` on gull, and whoever has the private half can log in with it, whatever becomes of the password. If you had deleted it already: a reload of the page puts it back."

  stage "gull: pat's account and the rest of pat's home are still there"
  case $STATE in
    account) fail "gull has no account \`$ACCOUNT\` any more. What belonged to it now belongs to a number." ;;
    home) fail "The home directory of \`$ACCOUNT\` is gone from gull, and with it everything of pat's that nobody has looked at yet. Only the key was to go." ;;
    emptied) fail "The home directory of \`$ACCOUNT\` on gull has lost more than the key: \`.bash_history\` is not there any more." ;;
  esac
}
