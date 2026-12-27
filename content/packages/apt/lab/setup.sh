# after: systemd/writing-a-service systemd/the-journal
# The station's software comes with a site file for nginx. Lesson 13.2 takes its language apart; here it is only enabled.
site=/usr/local/share/station/nginx-site.conf
if [[ ! -e $site ]]; then
  mkdir -p "${site%/*}"
  cat > $site <<'SITE'
# The page of the weather station.
server {
    listen 127.0.0.1:80;
    server_name _;
    root /var/www/station;
    index index.html;
}
SITE
fi

# Something to remove, installed by apt, so that its log tells of it. Only once: whoever has removed it is done with it.
# Without the files of apt.conf.d, apt does not look for questions to ask first. That halves the time.
if ! grep -qs ' install cowsay:' /var/log/dpkg.log; then
  echo 'Dir::Etc::parts "/dev/null";' > /run/apt-quick.conf
  APT_CONFIG=/run/apt-quick.conf DEBIAN_FRONTEND=noninteractive apt-get install -y cowsay > /dev/null
  rm /run/apt-quick.conf
fi
