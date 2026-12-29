# A small file with four lines to read from, and a service that opens its log again for every line and never closes it.
dir=$HOME_L/fd
give "$dir/names" <<'END'
amara
tomas
learner
station
END
if [[ ! -e /etc/systemd/system/tide-feed.service ]]; then
  mkdir -p /var/log/tide /var/lib/course
  # One line for each minute since eight o'clock.
  awk 'BEGIN { for (m = 0; m < 60; m++) printf "2027-01-12 08:%02d:00 %.2f m\n", m, 2.1 + 1.7 * sin(6.28319 * m / 745) }' > /var/log/tide/tide.log
  touch -d '2027-01-12 08:59' /var/log/tide/tide.log
  sha /var/log/tide/tide.log > /var/lib/course/tide
  install -m 755 /dev/stdin /usr/local/bin/tide-feed <<'END'
#!/bin/bash
# tide-feed: add the height of the tide to a log, once a second.

log=/var/log/tide/tide.log

# The tide as a simple wave of 12 hours and 25 minutes.
# The result is in centimetres.
height() {
  local half=22357 p h
  p=$((EPOCHSECONDS % half))
  h=$((680 * p * (half - p) / (half * half)))
  if ((EPOCHSECONDS / half % 2)); then h=$((-h)); fi
  cm=$((210 + h))
}

# Add one line to the log.
add() {
  local out
  exec {out}>> "$log" || return
  echo "$1" >&"$out"
}

while true; do
  height
  printf -v line '%(%F %T)T %d.%02d m' -1 \
    $((cm / 100)) $((cm % 100))
  add "$line"
  sleep 1
done
END
  cat > /etc/systemd/system/tide-feed.service <<'END'
[Unit]
Description=Height of the tide, once a second

[Service]
ExecStart=/usr/local/bin/tide-feed
LimitNOFILE=64

[Install]
WantedBy=multi-user.target
END
  systemctl daemon-reload
  systemctl enable -q --now tide-feed
fi
