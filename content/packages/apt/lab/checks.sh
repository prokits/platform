# The package that apt would take away to make room for chrony.
answer_lost() {
  apt-get install -s chrony | awk '/^Remv/ { print $2; found = 1 } END { if (!found) print "systemd-timesyncd" }'
}

# When cowsay was installed, from apt's own log. The time to the minute will do as well.
answer_arrived() {
  grep -B 3 '^Install:.*cowsay' /var/log/apt/history.log |
    awk '$1 == "Start-Date:" { print $3; print substr($3, 1, 5) }'
}

# The two letters that dpkg has for a package, "ii" if it is installed. Nothing if dpkg does not know it.
letters() { dpkg-query -W -f '${db:Status-Abbrev}' "$1" 2>/dev/null | tr -d ' '; }

# The title of the page that somebody gives out at an address, or of nginx's own answer when there is none.
title() { curl -s -m 5 "http://$1/" | sed -n 's|.*<title>\(.*\)</title>.*|\1|p' | head -n 1; }

# Is that the station's page, byte for byte as it is on the disk?
is_page() { curl -s -m 5 "http://$1/" | cmp -s - /var/www/station/index.html; }

# If nginx goes on with older settings, say since when, and what its log has about that. A reload that works starts new
# workers, so the age of a worker is the age of the settings.
why() {
  local loaded changed last
  loaded=$(date -d "$(ps -C nginx -o lstart=,args= | sed -n 's/ *nginx: worker.*//p' | head -n 1)" +%s)
  changed=$(stat -c %Z /etc/nginx/sites-enabled /etc/nginx/sites-enabled/station /etc/nginx/sites-available/station 2>/dev/null | sort -n | tail -n 1)
  ((changed >= loaded)) || return
  printf ' The nginx that is running has its settings from %(%T)T, and the sites have changed since, at %(%T)T.' "$loaded" "$changed"
  last=$(grep -F '[emerg]' /var/log/nginx/error.log | grep -v 'still could not' | tail -n 1)
  # A new attempt after the change that failed.
  if [[ -n $last ]] && (($(date -d "$(cut -d' ' -f1,2 <<< "${last//\//-}")" +%s) >= changed)); then
    printf ' It has tried to take them since then. In `/var/log/nginx/error.log`: `%s`' "${last#*: }"
  fi
}

check_site() {
  local enabled=/etc/nginx/sites-enabled available=/etc/nginx/sites-available
  local is state fault file root address shown

  stage "nginx is installed, runs and starts with gull"
  is=$(letters nginx)
  [[ -n $is && $is != un ]] || fail "The package \`nginx\` is not installed.$([[ $(letters nginx-common) == rc ]] && echo " Of \`nginx-common\` the settings are left: \`dpkg -l\` has it as \`rc\`.")"
  state=$(systemctl is-active nginx)
  fault=$(nginx -t 2>&1 | grep -m 1 -F '[emerg]')
  [[ $state == active ]] || fail "\`nginx.service\` is \`$state\`.${fault:+ \`nginx -t\` finds: \`${fault#*\[emerg\] }\`}"
  [[ $is == ii ]] || fail "\`dpkg -l\` has \`nginx\` as \`$is\`: it is not completely installed."
  state=$(systemctl is-enabled nginx)
  [[ $state == enabled ]] || fail "nginx is running now. After the next start of gull it will not be: \`nginx.service\` is \`$state\`."

  stage "The station's site is enabled"
  if [[ -L $enabled/station && ! -e $enabled/station ]]; then
    fail "\`sites-enabled/station\` is a link to \`$(readlink $enabled/station)\`. Seen from \`sites-enabled\`, there is no such file."
  elif [[ ! -e $enabled/station ]]; then
    file=$(grep -lsE '^[[:space:]]*root[[:space:]]+"?/var/www/station/?"?;' $enabled/* | head -n 1)
    [[ -z $file ]] || fail "The station's directory is served by \`sites-enabled/${file##*/}\`. The site should have the name \`station\`, because later lessons look for it."
    [[ ! -e $available/station ]] || fail "\`sites-available\` has a file \`station\`, but nothing in \`sites-enabled\` leads to it. nginx reads only what is in \`sites-enabled\`."
    if is_page 127.0.0.1; then
      fail "The page that nginx gives out is a copy of the station's page in another directory. A change in \`/var/www/station\` will not reach it. nginx has no site \`station\`."
    fi
    fail "Neither \`sites-available\` nor \`sites-enabled\` in \`/etc/nginx\` has a site \`station\`."
  fi
  [[ -z $fault ]] || fail "\`nginx -t\` finds a fault: \`${fault#*\[emerg\] }\`"
  root=$(sed -nE 's/^[[:space:]]*root[[:space:]]+"?([^";]+)"?;.*/\1/p' $enabled/station | head -n 1)
  [[ ${root%/} -ef /var/www/station ]] || fail "The site \`station\` takes its files from \`${root:-nowhere}\`, and the page is in \`/var/www/station\`."
  [[ -L $enabled/station ]] || note "\`sites-enabled/station\` is a file of its own and not a link. A change to the one in \`sites-available\` will not reach nginx."

  stage "No other site is enabled"
  if [[ -e $enabled/default ]]; then
    for address in $(hostname -I) 127.0.0.1; do
      shown=$(title "$address")
      [[ $shown == *nginx* ]] && fail "\`sites-enabled/default\` is there too, and it answers whoever comes to \`$address\`: “$shown”"
    done
    fail "\`sites-enabled/default\` is there too, the site that came with the package."
  fi
  # Every file that nginx reads and that has a server in it.
  file=$(nginx -T 2>/dev/null | awk '/^# configuration file / { file = $4 } /^[ \t]*server[ \t]*({|$)/ { print file }' | sed 's/:$//' | grep -vxF $enabled/station | head -n 1)
  [[ -z $file ]] || fail "nginx reads another site as well, from \`$file\`."

  stage "The nginx that is running serves the station's page"
  if ! curl -s -o /dev/null -m 5 http://127.0.0.1/; then
    fail "Nobody answers at \`127.0.0.1\`, port 80.$(why)"
  fi
  for address in 127.0.0.1 $(hostname -I); do
    shown=$(title "$address")
    # Nobody at gull's other address: that is how the station's file has it.
    [[ -n $shown ]] || curl -s -o /dev/null -m 5 "http://$address/" || continue
    is_page "$address" || fail "Whoever comes to \`$address\` gets another page: “${shown:-without a title}”.$(why)"
  done

  stage "cowsay is gone"
  if [[ $(letters cowsay) == ii ]]; then
    [[ -e /usr/games/cowsay ]] || fail "The program is deleted, but \`dpkg\` still has \`cowsay\` as \`ii\`, with $(dpkg -L cowsay | wc -l) paths in its list."
    fail "\`cowsay\` is still installed: \`dpkg -l\` has it as \`ii\`."
  fi
}
