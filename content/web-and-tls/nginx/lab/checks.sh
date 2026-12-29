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

# What the last `ask` has got, as a sentence.
answered() { [[ $CODE == 000 ]] && echo "There was no answer." || echo "The status is $CODE."; }

check_wind() {
  local who state fault value file at path newest watch

  stage "gull: the API works, and it only listens on 127.0.0.1"
  value=$(ss -Htlnp 'sport = 8080' | sed -nE 's/^LISTEN +[0-9]+ +[0-9]+ +(.*):8080 .*\(\("([^"]*)".*/\1 \2/p' | sort -u)
  who=$(grep -v '^127\.' <<< "$value" | head -n 1)
  [[ -z $who ]] || fail "On gull, \`${who#* }\` listens on \`${who% *}:8080\`, so other computers can reach this port. It should only listen on 127.0.0.1, because visitors should use nginx. Look at the line with \`api_listen\` in \`/etc/station/station.conf\`."
  state=$(systemctl is-active station-api)
  who=${value#* }
  [[ $state == active ]] ||
    fail "The service \`station-api\` on gull is not running, so nginx cannot ask it.$([[ -n $value ]] && echo " The program \`$who\` is using its port, so end this program first with \`kill %1\` or \`pkill $who\`.") Start it with \`sudo systemctl start station-api\`."
  newest=$(curl -s -m 5 http://127.0.0.1:8080/latest)
  [[ $newest == *'"wind'* ]] || fail "The service \`station-api\` on gull is running, but \`http://127.0.0.1:8080/latest\` does not return a reading. It returns: \`${newest:0:80}\`"

  stage "gull: nginx is running with its current settings"
  fault=$(nginx -t 2>&1 | sed -nE 's/^.*\[emerg\] ([0-9]+#[0-9]+: )?//p' | head -n 1)
  state=$(systemctl is-active nginx)
  if [[ $state != active ]]; then
    [[ -z $fault ]] || fail "nginx is not running on gull, so nobody can open the page. It cannot start, because there is a mistake in its settings. \`sudo nginx -t\` says: \`$fault\`"
    fail "nginx is not running on gull, so nobody can open the page. There is no mistake in its settings, so start it with \`sudo systemctl start nginx\`."
  fi
  [[ -z $fault ]] || fail "There is a mistake in the settings of nginx, so it is still using the old ones. \`sudo nginx -t\` says: \`$fault\`"
  read -r at file <<< "$(changed_at)"
  value=$(read_at)
  ((at <= value)) ||
    fail "You have changed the file \`$file\`, but nginx has not read it again since then. Run \`sudo systemctl reload nginx\`."

  stage "gull: the page and its files still open"
  for path in / /style.css /status.js; do
    ask "$path"
    if api_404; then
      fail "For \`http://gull$path\`, the answer is \`not found\`. This text comes from the API, so nginx passes too many paths on to it. It should only pass on paths that begin with \`/api/\`."
    fi
    [[ $CODE == 200 ]] || fail "\`http://gull$path\` does not open any more. $(answered)$(value=$(reason "$path"); [[ -n $value ]] && echo " The log of nginx says: \`$value\`")"
    [[ $path != / || $BODY == *'Weather station'* ]] || fail "\`http://gull/\` opens, but it is not the page of the station."
  done
  value=$(grep -oE 'fetch\([^)]*\)' <<< "$BODY" | head -n 1)
  [[ $value != *//* && $value != *8080* ]] ||
    fail "The program \`status.js\` in the page now contains \`$value\`. But a browser on another computer cannot reach this address, because the API only listens on 127.0.0.1. Change it back to \`/api/latest\`, and let nginx ask the API."
  [[ $BODY == */api/latest* ]] || fail "The program \`status.js\` in the page does not ask for \`/api/latest\` any more. Undo your change in this file."

  stage "gull: \`/api/latest\` returns the newest reading"
  ask /api/latest
  if api_404; then
    value=$(arrives /api/latest)
    fail "nginx passes \`/api/latest\` on to the API, but the API answers \`not found\`.$([[ -n $value ]] && echo " It received the path \`$value\`, but it only knows \`/latest\`.") Check the slashes after \`location\` and at the end of \`proxy_pass\`."
  fi
  if [[ $CODE != 200 ]]; then
    value=$(reason /api/latest)
    fault=$(nginx -t 2>&1 | sed -nE 's/^.*\[warn\] ([0-9]+#[0-9]+: )?//p' | head -n 1)
    case $CODE:$value in
      404:open*) fail "For \`/api/latest\`, nginx still looks for a file. Its log says: \`$value\` In the website that nginx uses for the name \`gull\`, there is no \`location\` block for this path.${fault:+ \`sudo nginx -t\` also shows a warning: \`$fault\`}" ;;
      *) fail "\`http://gull/api/latest\` does not return a reading. $(answered)${value:+ The log of nginx says: \`$value\`}" ;;
    esac
  fi
  [[ -z $MODIFIED ]] || fail "\`/api/latest\` returns a reading, but it comes from a file that was written on ${MODIFIED#*, }. So visitors will always see the same reading. Delete the file, and let nginx ask the API."
  value=$(sed -nE 's/.*"time":"([^"]*)".*/\1/p' <<< "$BODY")
  [[ -n $value ]] || fail "\`/api/latest\` returns something, but it is not a reading: \`${BODY:0:80}\`"
  newest=$(curl -s -m 5 http://127.0.0.1:8080/latest | sed -nE 's/.*"time":"([^"]*)".*/\1/p')
  (($(date -d "$newest" +%s) - $(date -d "$value" +%s) <= 30)) ||
    fail "\`/api/latest\` returns a reading from ${value:11:8}, but the newest reading of the API is from ${newest:11:8}. So this answer was stored somewhere. nginx should ask the API each time."

  stage "gull: all other paths below \`/api/\` go to the API too"
  ask /api/health
  [[ $CODE == 200 && $BODY == ok* ]] || fail "\`/api/latest\` works, but \`/api/health\` does not. $(answered)$(value=$(reason /api/health); [[ -n $value ]] && echo " The log of nginx says: \`$value\`") The \`location\` block should match all paths that begin with \`/api/\`."
  ask /api/day/1999-01-01
  [[ $BODY == 'no readings for that day'* ]] || fail "\`/api/day/1999-01-01\` does not return the answer of the API, which is \`no readings for that day\`. $(answered) The API should receive the path \`/day/1999-01-01\`."
  ask /api/nothing
  api_404 || fail "The path \`/api/nothing\` does not exist, and the API should say so with the text \`not found\`. But the answer does not come from the API. $(answered)$(value=$(reason /api/nothing); [[ -n $value ]] && echo " The log of nginx says: \`$value\`")"

  stage "gull: no other paths go to the API"
  for path in /latest /apix /apix/latest; do
    ask "$path"
    if api_404 || [[ $BODY == '{"'* ]]; then
      fail "nginx also passes \`http://gull$path\` on to the API. But this path does not begin with \`/api/\`. Write the \`location\` with a slash at the end."
    fi
    [[ $CODE != 5* ]] || fail "The path \`$path\` does not begin with \`/api/\`, so nginx should look for a file and answer with 404. $(answered)"
  done

  stage "gull: the page still opens while the API is stopped"
  # A process of its own starts the API again if this check is cut short.
  setsid bash -c 'sleep 25; systemctl start station-api' > /dev/null 2>&1 < /dev/null &
  watch=$!
  trap 'systemctl start station-api; kill -- "-$watch" 2> /dev/null' EXIT
  systemctl stop station-api
  ask /
  [[ $CODE == 200 && $BODY == *'Weather station'* ]] || fail "The check has stopped the API, and then \`http://gull/\` did not open any more. $(answered) The page consists of files, so it should not depend on the API."
  ask /api/latest
  if [[ $CODE == 200 ]]; then
    value=$(sed -nE 's/.*"time":"([^"]*)".*/\1/p' <<< "$BODY")
    fail "The check has stopped the API, but \`/api/latest\` still answered with the status 200$([[ -n $value ]] && echo " and a reading from ${value:11:8}"). So nobody would notice that the API does not work. Do not let nginx send an old answer."
  fi
  [[ $CODE == 50[234] ]] || fail "The check has stopped the API, and \`/api/latest\` answered with the status $CODE. The status should be 502, so that everybody can see that the program behind nginx does not run."
  systemctl start station-api
  wait_for 6 curl -fsS -m 2 http://127.0.0.1:8080/health || fail "The check has stopped the API, and now it does not start again. Look at \`systemctl status station-api\`, and start it with \`sudo systemctl start station-api\`."
  # `localhost` in proxy_pass is two addresses. nginx then leaves both alone for ten seconds after they have failed.
  wait_for 12 curl -fskL -m 2 --connect-to ::10.20.0.2: http://gull/api/health || fail "The check has stopped the API and started it again. The API is running, but \`/api/health\` still does not reach it. $(answered)"

  value=$(nginx -T 2> /dev/null | sed 's/#.*//')
  grep -qiE 'proxy_set_header[[:space:]]+(X-Forwarded-For|X-Real-IP|Forwarded)[[:space:]]' <<< "$value" ||
    note "nginx does not tell the API the address of the visitor, so the API thinks that all requests come from 127.0.0.1. You can add the two lines with \`proxy_set_header\` to change this."
  [[ ! -e /etc/nginx/sites-enabled/try ]] || note "The website \`try\` is still switched on. You can switch it off with \`sudo rm /etc/nginx/sites-enabled/try\` and a reload of nginx."
}

# on: desk
check_wind() {
  local got
  # The title of an error page, or what curl or somebody else says.
  short() { { sed -nE 's|.*<title>(.*)</title>.*|\1|p' <<< "$got"; grep . <<< "$got"; } | head -n 1 | cut -c 1-80; }

  stage "desk: the page opens, and it gets a reading"
  got=$(as "$L" curl -sSkL -m 8 http://gull/ 2>&1)
  [[ $got == *'Weather station'* ]] || fail "On desk, \`http://gull/\` does not open the page of the station. The answer is: \`$(short)\`"
  got=$(as "$L" curl -sSkL -m 8 http://gull/api/latest 2>&1)
  [[ $got == *'"wind'* ]] || fail "gull itself gets a reading from \`http://gull/api/latest\`, but desk does not. The answer is: \`$(short)\` Is there a line with \`allow\` or \`deny\` in your settings? Visitors have to be able to use this path."
}
