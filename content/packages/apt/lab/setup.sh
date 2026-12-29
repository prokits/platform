# after: systemd/writing-a-service systemd/the-journal
# The software of the station contains a site for nginx. Lesson 13.2 explains its language. In this lesson it is only enabled.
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

# cowsay is installed by apt, so that the log of apt contains an entry that the learner did not cause. This happens only
# once, because the learner removes it again. Without the files of apt.conf.d, the installation takes half the time.
if ! grep -qs ' install cowsay:' /var/log/dpkg.log; then
  echo 'Dir::Etc::parts "/dev/null";' > /run/apt-quick.conf
  APT_CONFIG=/run/apt-quick.conf DEBIAN_FRONTEND=noninteractive apt-get install -y cowsay > /dev/null
  rm /run/apt-quick.conf
fi
