# The package that apt would remove if somebody installed chrony.
answer_lost() {
  apt-get install -s chrony | awk '/^Remv/ { print $2; found = 1 } END { if (!found) print "systemd-timesyncd" }'
}

# When cowsay was installed. The log of apt has the answer. Hours and minutes are enough.
answer_arrived() {
  grep -B 3 '^Install:.*cowsay' /var/log/apt/history.log |
    awk '$1 == "Start-Date:" { print $3; print substr($3, 1, 5) }'
}

# The two letters that dpkg has for a package, "ii" if it is installed. Nothing if dpkg does not know it.
letters() { dpkg-query -W -f '${db:Status-Abbrev}' "$1" 2>/dev/null | tr -d ' '; }

# The title of the page that nginx sends for an address.
title() { curl -s -m 5 "http://$1/" | sed -n 's|.*<title>\(.*\)</title>.*|\1|p' | head -n 1; }

# Does nginx send the page of the station for this address, exactly as it is on the disk?
is_page() { curl -s -m 5 "http://$1/" | cmp -s - /var/www/station/index.html; }

# nginx reads its files only when it starts. If they have changed since then, this explains it, and it also shows the last
# error from the log of nginx. A reload that works starts new workers, so the age of a worker is the age of the settings.
why() {
  local loaded changed last
  loaded=$(date -d "$(ps -C nginx -o lstart=,args= | sed -n 's/ *nginx: worker.*//p' | head -n 1)" +%s)
  changed=$(stat -c %Z /etc/nginx/sites-enabled /etc/nginx/sites-enabled/station /etc/nginx/sites-available/station 2>/dev/null | sort -n | tail -n 1)
  ((changed >= loaded)) || return
  printf ' nginx read its files at %(%T)T, but the files of the sites were changed after that, at %(%T)T. So nginx does not know the changes yet. Run `sudo systemctl restart nginx`.' "$loaded" "$changed"
  last=$(grep -F '[emerg]' /var/log/nginx/error.log | grep -v 'still could not' | tail -n 1)
  # There was an attempt after the change, and it failed.
  if [[ -n $last ]] && (($(date -d "$(cut -d' ' -f1,2 <<< "${last//\//-}")" +%s) >= changed)); then
    printf ' It has already tried to read them once, and it wrote this error into `/var/log/nginx/error.log`: `%s`' "${last#*: }"
  fi
}

check_site() {
  local enabled=/etc/nginx/sites-enabled available=/etc/nginx/sites-available
  local is state fault file root address shown

  stage "nginx is running, and it starts with the computer"
  is=$(letters nginx)
  [[ -n $is && $is != un && $is != rc ]] || fail "The package \`nginx\` is not installed. Run \`sudo apt install nginx\`."
  state=$(systemctl is-active nginx)
  fault=$(nginx -t 2>&1 | grep -m 1 -F '[emerg]')
  [[ $state == active ]] || fail "nginx is installed, but it is not running. The state of \`nginx.service\` is \`$state\`.${fault:+ There is a mistake in its settings, and \`sudo nginx -t\` describes it: \`${fault#*\[emerg\] }\`}"
  [[ $is == ii ]] || fail "The installation of \`nginx\` was not finished. \`dpkg -l nginx\` shows the letters \`$is\`, and they should be \`ii\`. Run \`sudo dpkg --configure -a\` to finish it."
  state=$(systemctl is-enabled nginx)
  [[ $state == enabled ]] || fail "nginx is running now, but it would not start with the computer, because \`nginx.service\` is \`$state\`. Run \`sudo systemctl enable nginx\`."

  stage "The site of the station is enabled"
  if [[ -L $enabled/station && ! -e $enabled/station ]]; then
    fail "The link \`station\` in \`sites-enabled\` leads to \`$(readlink $enabled/station)\`, and there is no such file. If a link contains a short path, this path begins at the directory of the link, and not at the directory in which you were. Delete the link with \`sudo rm $enabled/station\`, and create it again with both paths written out completely."
  elif [[ ! -e $enabled/station ]]; then
    file=$(grep -lsE '^[[:space:]]*root[[:space:]]+"?/var/www/station/?"?;' $enabled/* | head -n 1)
    [[ -z $file ]] || fail "The page of the station is in the site \`${file##*/}\`. Please give this site the name \`station\`, in \`sites-available\` and in \`sites-enabled\`, because later lessons use this name."
    [[ ! -e $available/station ]] || fail "The file \`station\` is in \`sites-available\`, but there is no link to it in \`sites-enabled\`. nginx reads only the sites in \`sites-enabled\`, so it does not know this one."
    if is_page 127.0.0.1; then
      fail "nginx sends a copy of the page from another directory. When somebody changes the page in \`/var/www/station\`, the copy stays as it is. Give nginx a site with the name \`station\` that uses the original directory."
    fi
    fail "There is no site with the name \`station\` yet. Copy the file \`/usr/local/share/station/nginx-site.conf\` to \`$available/station\`, and create a link to the copy in \`$enabled\`."
  fi
  [[ -z $fault ]] || fail "There is a mistake in the settings of nginx. \`sudo nginx -t\` describes it: \`${fault#*\[emerg\] }\`"
  root=$(sed -nE 's/^[[:space:]]*root[[:space:]]+"?([^";]+)"?;.*/\1/p' $enabled/station | head -n 1)
  [[ ${root%/} -ef /var/www/station ]] || fail "The line \`root\` in your site names the directory \`${root:-(none)}\`, but the page of the station is in \`/var/www/station\`."
  [[ -L $enabled/station ]] || note "\`station\` in \`sites-enabled\` is a file and not a link. This works, but if you change the file in \`sites-available\` later, nginx will not notice it."

  stage "No other site is enabled"
  if [[ -e $enabled/default ]]; then
    for address in $(hostname -I) 127.0.0.1; do
      shown=$(title "$address")
      [[ $shown == *nginx* ]] && fail "The site \`default\` is still enabled. Everybody who opens the address \`$address\` sees its page with the title \"$shown\". Delete the link \`default\` in \`sites-enabled\`."
    done
    fail "The site \`default\`, which came with the package, is still enabled. Delete the link \`default\` in \`sites-enabled\`."
  fi
  # Every file that nginx reads and that contains a server.
  file=$(nginx -T 2>/dev/null | awk '/^# configuration file / { file = $4 } /^[ \t]*server[ \t]*({|$)/ { print file }' | sed 's/:$//' | grep -vxF $enabled/station | head -n 1)
  [[ -z $file ]] || fail "nginx reads one more site, from the file \`$file\`. Only the site of the station should be enabled."

  stage "nginx sends the page of the station"
  if ! curl -s -o /dev/null -m 5 http://127.0.0.1/; then
    fail "nginx is running, but nobody answers at the address \`127.0.0.1\` on port 80.$(why)"
  fi
  for address in 127.0.0.1 $(hostname -I); do
    shown=$(title "$address")
    # Nobody answers at the other address of gull. The file of the station is written like that.
    [[ -n $shown ]] || curl -s -o /dev/null -m 5 "http://$address/" || continue
    is_page "$address" || fail "The files are right, but nginx still sends a different page for the address \`$address\`. Its title is \"${shown:-(none)}\".$(why)"
  done
}
