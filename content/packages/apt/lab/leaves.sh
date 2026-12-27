# What lesson 9.2 leaves on the server: nginx, installed and running, with the station's site as its file ships and no other
# one, and no cowsay. A site of the learner's own, or of a later lesson, stays if nginx works with it.
enabled=/etc/nginx/sites-enabled available=/etc/nginx/sites-available
ship=/usr/local/share/station/nginx-site.conf

if [[ ! -e $ship ]]; then
  mkdir -p "${ship%/*}"
  cat > $ship <<'SITE'
# The page of the weather station.
server {
    listen 127.0.0.1:80;
    server_name _;
    root /var/www/station;
    index index.html;
}
SITE
fi

letters() { dpkg-query -W -f '${db:Status-Abbrev}' "$1" 2>/dev/null | tr -d ' '; }

# nginx's own page at any address of gull, where only the station's should be.
stranger() {
  local address
  for address in 127.0.0.1 $(hostname -I); do
    curl -s -m 5 "http://$address/" | grep -q 'Welcome to nginx' && return 0
  done
  return 1
}

suits() {
  [[ $(letters nginx) == ii && $(systemctl is-enabled nginx 2>/dev/null) == enabled && $(systemctl is-active nginx) == active ]] &&
    [[ -L $enabled/station && $enabled/station -ef $available/station && ! -e $enabled/default ]] &&
    grep -q '/var/www/station' $available/station && nginx -t -q 2>/dev/null &&
    ss -Htln 'sport = 80' | grep -q . && ! stranger
}

# When systemd reads its files again, one of its helpers writes to the console, which is the learner's terminal.
read -r level _ < /proc/sys/kernel/printk
echo 1 > /proc/sys/kernel/printk

if ! suits; then
  if [[ $(letters nginx) != ii || $(letters nginx-common) != ii ]]; then
    # The same installation in half the time: no questions to look for, and systemd is told of it once, at the end.
    echo 'Dir::Etc::parts "/dev/null";' > /run/apt-quick.conf
    env APT_CONFIG=/run/apt-quick.conf DEBIAN_FRONTEND=noninteractive SYSTEMD_OFFLINE=1 \
      apt-get install -y -o Dpkg::Options::=--force-confold nginx > /dev/null 2>&1
    rm -f /run/apt-quick.conf
  fi
  # A site that was copied to sites-enabled goes where a site belongs.
  [[ -f $enabled/station && ! -L $enabled/station ]] && mv $enabled/station $available/station
  grep -qs '^[^#]*/var/www/station' $available/station || cp $ship $available/station
  ln -sfn ../sites-available/station $enabled/station
  rm -f $enabled/default
  nginx -t -q 2> /dev/null || cp $ship $available/station
  # The fault is in the main file, then. Take the package's own.
  nginx -t -q 2> /dev/null || dpkg-deb --fsys-tarfile /srv/mirror/pool/nginx-common_*.deb | tar -xO ./etc/nginx/nginx.conf > /etc/nginx/nginx.conf
  # Each of these takes seconds, so only what is needed.
  [[ $(systemctl is-enabled nginx 2> /dev/null) == masked* ]] && systemctl unmask nginx 2> /dev/null
  systemctl daemon-reload
  [[ $(systemctl is-enabled nginx 2> /dev/null) == enabled ]] || systemctl enable nginx 2> /dev/null
  systemctl restart nginx
fi

# The cowsay that this lesson's own setup.sh has installed. One that the learner asked for is theirs.
if [[ $(letters cowsay) == ii ]] &&
  awk 'BEGIN { RS = "" } /\nInstall:.*cowsay/ { ours = !/\nRequested-By:/ } END { exit !ours }' /var/log/apt/history.log; then
  DEBIAN_FRONTEND=noninteractive apt-get purge -y cowsay > /dev/null 2>&1
fi

echo "$level" > /proc/sys/kernel/printk
true
