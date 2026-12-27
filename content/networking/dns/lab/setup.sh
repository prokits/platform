# desk gets one old line in its hosts file. Only once: a learner who has taken it out does not find it there again.
# on: desk
mark=/var/lib/course/dns
if [[ ! -e $mark ]]; then
  # Whatever the learner has written into the file already stays.
  cat >> /etc/hosts <<'LINES'
# gull has moved, DNS is still behind. pat, May 2024
10.20.0.9	gull.station.internal	gull
LINES
  mkdir -p "${mark%/*}" && touch $mark
fi
true
