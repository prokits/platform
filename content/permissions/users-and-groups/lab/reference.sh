# Account administration runs as root. An account that exists already keeps its other groups.
getent group devs >/dev/null || groupadd devs
if getent passwd tomas >/dev/null; then
  usermod -aG devs -s /bin/bash tomas
  home=$(getent passwd tomas | cut -d: -f6)
  [[ -d $home ]] || install -d -o tomas -g "$(id -gn tomas)" -m 700 "$home"
else
  useradd -m -s /bin/bash -c Tomas -G devs tomas
fi

# A temporary password. The last command makes Tomas change it at the first login.
echo 'tomas:start-gull-1' | chpasswd
chage -d 0 tomas

# Erik has left. The account stays, so that the files keep their owner.
chage -E 2026-12-01 erik
