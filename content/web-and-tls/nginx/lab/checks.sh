# Nearly everything is asked on gull, at the address that other computers use, because gull has the files and the logs that
# say why an answer is wrong. Then desk asks once more, as a visitor.
#
# The task says beforehand that the API is stopped for a moment. That comes last on gull, when everything else is right, and
# the API is started again whatever happens.

# http://gull$1 as another computer gets it: CODE, TYPE and BODY, and MODIFIED if it is a file. Chapter 13 later sends
# port 80 on to HTTPS, so this follows.
ask() {
  local got
  got=$(curl -skL -m 8 --connect-to ::10.20.0.2: -w '\n%{http_code}|%{content_type}|%header{last-modified}' "http://gull$1")
  BODY=${got%$'\n'*}
  IFS='|' read -r CODE TYPE MODIFIED <<< "${got##*$'\n'}"
}

# Is it the API that has said "I know no such path"? Its words are not nginx's. The Server header does not help: nginx puts
# its own name there.
api_404() { [[ $CODE == 404 && $TYPE == text/plain* && $BODY == 'not found'* ]]; }

# What nginx has written down about the last request for a path: "open() "/var/www/station/x" failed (2: No such file ...)".
reason() {
  grep -F "client: 10.20.0.2" /var/log/nginx/error.log 2> /dev/null | grep -F "\"GET $1 " | tail -n 1 |
    sed -E 's/^[^*]*\*[0-9]+ //; s/, client: .*(, upstream: "[^"]*").*/\1/; s/, client: .*//'
}

# The path that the API is asked for when a visitor asks for $1. The API itself is watched while it reads.
arrives() {
  local pid log=/run/check-arrives
  timeout 4 strace -qq -s 200 -e trace=read -o $log -p "$(main_pid station-api)" 2> /dev/null &
  pid=$!
  sleep 0.7
  ask "$1"
  sleep 0.2
  kill "$pid" 2> /dev/null; wait "$pid" 2> /dev/null
  sed -nE 's/.*"GET ([^ ]+) HTTP.*/\1/p' $log | head -n 1
  rm -f $log
}

# When nginx last read its files, and when one of them was last changed, in seconds. "1799157790 station".
read_at() { echo $(($(date +%s) - $(ps -C nginx -o etimes=,args= | grep 'worker process$' | awk '{ print $1 }' | sort -n | head -n 1))); }
changed_at() {
  local file
  for file in /etc/nginx/nginx.conf /etc/nginx/conf.d/*.conf /etc/nginx/sites-enabled/*; do
    [[ -e $file ]] && echo "$(stat -Lc %Z "$file") ${file##*/}"
  done | sort -n | tail -n 1
}

check_wind() {
  local who state fault value file at path newest watch

  stage "gull: the API answers, and listens on 127.0.0.1 alone"
  value=$(ss -Htlnp 'sport = 8080' | sed -nE 's/^LISTEN +[0-9]+ +[0-9]+ +(.*):8080 .*\(\("([^"]*)".*/\1 \2/p' | sort -u)
  who=$(grep -v '^127\.' <<< "$value" | head -n 1)
  [[ -z $who ]] || fail "On gull, \`${who#* }\` listens on \`${who% *}:8080\`, and not on 127.0.0.1 alone. nginx is the one that the network may ask."
  state=$(systemctl is-active station-api)
  who=${value#* }
  [[ $state == active ]] ||
    fail "On gull, \`station-api.service\` is \`$state\`$([[ -n $value ]] && echo ", and \`$who\` listens in its place" || echo ", and nobody listens on 127.0.0.1:8080"). Then nginx has nobody to pass a question on to."
  newest=$(curl -s -m 5 http://127.0.0.1:8080/latest)
  [[ $newest == *'"wind'* ]] || fail "On gull, \`station-api\` runs, but \`http://127.0.0.1:8080/latest\` gives no reading: \`${newest:0:80}\`"

  stage "gull: nginx runs with its files as they are now"
  fault=$(nginx -t 2>&1 | sed -nE 's/^.*\[emerg\] ([0-9]+#[0-9]+: )?//p' | head -n 1)
  state=$(systemctl is-active nginx)
  if [[ $state != active ]]; then
    [[ -z $fault ]] || fail "\`nginx.service\` on gull is \`$state\`, and the page is gone. It cannot start with its files: \`$fault\`"
    fail "\`nginx.service\` on gull is \`$state\`, and the page is gone. Its files are in order, but nobody has started it since."
  fi
  [[ -z $fault ]] || fail "nginx on gull goes on with settings that it read earlier. With its files as they are now it could not start: \`$fault\`"
  read -r at file <<< "$(changed_at)"
  value=$(read_at)
  ((at <= value)) ||
    fail "The file \`$file\` was changed at $(date -d "@$at" +%T), and nginx last read its files at $(date -d "@$value" +%T). It goes on with what it read then."

  stage "gull: the page and what belongs to it still come from the files"
  for path in / /style.css /status.js; do
    ask "$path"
    if api_404; then
      fail "\`http://gull$path\` gives \`not found\`, and those are the API's words. nginx passes on more than the paths below \`/api/\`."
    fi
    [[ $CODE == 200 ]] || fail "\`http://gull$path\` is answered with ${CODE/000/nothing}. $(value=$(reason "$path"); [[ -n $value ]] && echo "nginx has written down why: \`$value\`")"
    [[ $path != / || $BODY == *'Weather station'* ]] || fail "\`http://gull/\` opens, and it is not the station's page."
  done
  value=$(grep -oE 'fetch\([^)]*\)' <<< "$BODY" | head -n 1)
  [[ $value != *//* && $value != *8080* ]] ||
    fail "The page's script asks \`$value\` now. A visitor's browser cannot get there: the API is open to gull alone."
  [[ $BODY == */api/latest* ]] || fail "The page's script, \`status.js\`, no longer asks for \`/api/latest\`."

  stage "gull: \`/api/latest\` gives the API's newest reading"
  ask /api/latest
  if api_404; then
    value=$(arrives /api/latest)
    fail "\`/api/latest\` gets as far as the API, and the API says \`not found\`.$([[ -n $value ]] && echo " It was asked for \`$value\`, and knows \`/latest\`.")"
  fi
  if [[ $CODE != 200 ]]; then
    value=$(reason /api/latest)
    fault=$(nginx -t 2>&1 | sed -nE 's/^.*\[warn\] ([0-9]+#[0-9]+: )?//p' | head -n 1)
    case $CODE:$value in
      404:open*) fail "For \`/api/latest\` nginx looks for a file: \`$value\`. In the site that answers for \`gull\`, nothing sends this path to the API.${fault:+ And \`nginx -t\` warns: \`$fault\`}" ;;
      *) fail "\`/api/latest\` is answered with ${CODE/000/nothing}.${value:+ nginx has written down why: \`$value\`}" ;;
    esac
  fi
  [[ -z $MODIFIED ]] || fail "\`/api/latest\` gives a reading, but out of a file that was last written on ${MODIFIED#*, }. It will say the same tomorrow."
  value=$(sed -nE 's/.*"time":"([^"]*)".*/\1/p' <<< "$BODY")
  [[ -n $value ]] || fail "\`/api/latest\` is answered, but not with a reading: \`${BODY:0:80}\`"
  newest=$(curl -s -m 5 http://127.0.0.1:8080/latest | sed -nE 's/.*"time":"([^"]*)".*/\1/p')
  (($(date -d "$newest" +%s) - $(date -d "$value" +%s) <= 30)) ||
    fail "\`/api/latest\` gives a reading of ${value:11:8}, and the API's newest is of ${newest:11:8}. Somebody keeps an old answer."

  stage "gull: so does every other path below \`/api/\`, wrong ones too"
  ask /api/health
  [[ $CODE == 200 && $BODY == ok* ]] || fail "\`/api/latest\` works, and \`/api/health\` is answered with $CODE. $(value=$(reason /api/health); [[ -n $value ]] && echo "\`$value\`")"
  ask /api/day/1999-01-01
  [[ $BODY == 'no readings for that day'* ]] || fail "The API's answer to \`/day/1999-01-01\` is \`no readings for that day\`. Whoever asks for \`/api/day/1999-01-01\` gets $CODE, and other words."
  ask /api/nothing
  api_404 || fail "\`/api/nothing\` is answered with $CODE, and not by the API. $(value=$(reason /api/nothing); [[ -n $value ]] && echo "nginx looked for a file: \`$value\`")"

  stage "gull: and nothing else goes to the API"
  for path in /latest /apix /apix/latest; do
    ask "$path"
    if api_404 || [[ $BODY == '{"'* ]]; then
      fail "\`http://gull$path\` goes to the API as well, and it does not lie below \`/api/\`."
    fi
    [[ $CODE != 5* ]] || fail "\`http://gull$path\` is answered with $CODE. It does not lie below \`/api/\`, so it is a question about a file."
  done

  stage "gull: while the API is stopped, the page stays and \`/api/latest\` says so"
  # A process of its own starts the API again if this check is cut short.
  setsid bash -c 'sleep 25; systemctl start station-api' > /dev/null 2>&1 < /dev/null &
  watch=$!
  trap 'systemctl start station-api; kill -- "-$watch" 2> /dev/null' EXIT
  systemctl stop station-api
  ask /
  [[ $CODE == 200 && $BODY == *'Weather station'* ]] || fail "Without the API, \`http://gull/\` is answered with ${CODE/000/nothing}. The page lies in files, and does not need it."
  ask /api/latest
  if [[ $CODE == 200 ]]; then
    value=$(sed -nE 's/.*"time":"([^"]*)".*/\1/p' <<< "$BODY")
    fail "The API was stopped, and \`/api/latest\` was still answered with 200$([[ -n $value ]] && echo " and a reading of ${value:11:8}"). So nobody would notice that it is down."
  fi
  [[ $CODE == 50[234] ]] || fail "The API was stopped, and \`/api/latest\` was answered with $CODE. That does not say that the program behind nginx is down."
  systemctl start station-api
  wait_for 6 curl -fsS -m 2 http://127.0.0.1:8080/health || fail "The API was stopped, and does not come back: \`station-api.service\` is \`$(systemctl is-active station-api)\`."
  # `localhost` in proxy_pass is two addresses. nginx then leaves both alone for ten seconds after they have failed.
  wait_for 12 curl -fskL -m 2 --connect-to ::10.20.0.2: http://gull/api/health || fail "The API runs again, and \`/api/health\` still does not reach it."

  value=$(nginx -T 2> /dev/null | sed 's/#.*//')
  grep -qiE 'proxy_set_header[[:space:]]+(X-Forwarded-For|X-Real-IP|Forwarded)[[:space:]]' <<< "$value" ||
    note "The API is not told who has asked. For it, every visitor is 127.0.0.1."
  [[ ! -e /etc/nginx/sites-enabled/try ]] || note "The site \`try\` is still switched on."
}

# on: desk
check_wind() {
  local got
  # The title of an error page, or what curl or somebody else says.
  short() { { sed -nE 's|.*<title>(.*)</title>.*|\1|p' <<< "$got"; grep . <<< "$got"; } | head -n 1 | cut -c 1-80; }

  stage "desk: the page opens, and its script gets a reading"
  got=$(as "$L" curl -sSkL -m 8 http://gull/ 2>&1)
  [[ $got == *'Weather station'* ]] || fail "On desk, \`http://gull/\` does not open the station's page: \`$(short)\`"
  got=$(as "$L" curl -sSkL -m 8 http://gull/api/latest 2>&1)
  [[ $got == *'"wind'* ]] || fail "gull itself gets a reading from \`http://gull/api/latest\`, and desk does not: \`$(short)\`"
}
