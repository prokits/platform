# The exercise with the storm: sudo ~/drill start. Nothing happens before the learner starts it.
give "$HOME_L/drill" 755 <<'END'
#!/bin/bash
# Start the exercise: sudo ~/drill start
# Remove everything again: sudo ~/drill stop
#
# If you read on, you know the reason before you have looked for it.
[ "$(id -u)" = 0 ] || { echo "Please use sudo: sudo ~/drill start"; exit 1; }
D=/var/lib/course/drill
U=/etc/systemd/system

# systemd writes messages to the screen when it reads its files again.
quiet() {
  local level
  level=$(cut -f1 /proc/sys/kernel/printk)
  dmesg -n 1
  "$@"
  dmesg -n "$level"
}
remove() {
  systemctl -q disable --now camera watchman 2> /dev/null
  rm -rf "$U"/{camera,watchman}.service /usr/local/bin/{camera,watchman} \
    /var/lib/{camera,watchman} /etc/sudoers.d/tomas "$D"
  systemctl daemon-reload
}

case $1 in
stop) quiet remove; echo "The exercise is over. gull is as it was before."; exit ;;
start) ;;
*) echo "Usage: sudo ~/drill start"; exit 1 ;;
esac

echo "Preparing the exercise ..."
quiet remove
[ ! -x /home/learner/broken ] || /home/learner/broken 0 > /dev/null
mkdir -p "$D/readings"
cp -l /var/lib/station/readings/*.csv "$D/readings"
cat /proc/sys/kernel/random/boot_id > "$D/boot"
(cd /var/lib/station/readings &&
  sha256sum $(ls | grep 'csv$' | grep -v "$(date -u +%F)")) > "$D/readings.sum"

cat > /usr/local/bin/watchman <<'W'
#!/bin/bash
# Asks four questions about gull every ten seconds. When an answer
# changes, it writes a line: the time, OK or ALERT, and the reason.
readings=/var/lib/station/readings
log=/var/lib/watchman/log

age() { echo $(($(date +%s) - $(date -d "$1" +%s))); }

display() {   # Does the page show a reading of the last minute?
  local answer time
  answer=$(curl -sfk -m 5 https://gull.station.internal/api/latest) ||
    { echo "The page gets no reading within 5 seconds"; return 1; }
  time=$(sed 's/.*"time":"\([^"]*\)".*/\1/' <<< "$answer")
  (($(age "$time") < 60)) || { echo "The page shows an old reading"; return 1; }
  echo "The page shows a new reading"
}
readings() {  # Has the file of today grown in the last minute?
  local time
  time=$(tail -n 1 "$readings/$(date -u +%F).csv" | cut -d, -f1)
  (($(age "$time") < 60)) || { echo "No new line since ${time:11:8}"; return 1; }
  echo "The file of today is growing"
}
disk() {      # Is less than 90% of the disk used?
  local used
  used=$(df --output=pcent / | tr -dc 0-9)
  echo "$used% of the disk is used"
  ((used < 90))
}
backup() {    # Was there a backup in the last 24 hours?
  local time
  time=$(systemctl show station-backup.timer -p LastTriggerUSec --value)
  echo "The last backup ran on ${time:4:10} at ${time:15:5}"
  (($(age "$time") < 86400))
}

declare -A before
while true; do
  for question in display readings disk backup; do
    if reason=$($question 2> /dev/null); then now=OK; else now=ALERT; fi
    [ "$now" = "${before[$question]}" ] ||
      echo "$(date '+%F %T') $now $question $reason" | tee -a "$log"
    before[$question]=$now
  done
  sleep 10
done
W
cat > "$U/watchman.service" <<'W'
[Unit]
Description=Asks four questions about gull every ten seconds
After=nginx.service station-api.service station-collect.service

[Service]
ExecStart=/usr/local/bin/watchman
StateDirectory=watchman
SyslogIdentifier=watchman
Restart=always

[Install]
WantedBy=multi-user.target
W

cat > /usr/local/bin/camera <<'C'
#!/bin/bash
# Takes a picture of the harbour every second, for the new page.
# Tomas

# Tell the station that the camera is here, and stay connected.
# If the connection ends, try again after 15 seconds.
hello() {
  while true; do
    exec 3<> /dev/tcp/127.0.0.1/8080 && cat <&3
    sleep 15
  done
}
hello 2> /dev/null &

# Save the pictures. The real camera comes next week. Until then,
# each picture is an empty file with the right size.
while true; do
  fallocate -l 900K "/var/lib/camera/$(date +%F-%H%M%S).raw"
  sleep 1
done
C
cat > "$U/camera.service" <<'C'
[Unit]
Description=Pictures of the harbour for the new page
After=station-api.service

[Service]
User=tomas
ExecStart=/usr/local/bin/camera
StateDirectory=camera
Restart=always

[Install]
WantedBy=multi-user.target
C
chmod 755 /usr/local/bin/{watchman,camera}
cp /usr/local/bin/camera "$U/camera.service" "$D"

cat > /etc/sudoers.d/tomas <<'C'
# Tomas may start and stop his camera.
tomas ALL=(root) NOPASSWD: /usr/bin/systemctl * camera.service, \
  /usr/bin/systemctl enable --now camera.service
C
chmod 440 /etc/sudoers.d/tomas

[ -e /home/learner/incident.md ] || install -o learner -g learner -m 644 /dev/stdin /home/learner/incident.md <<R
# Incident on $(date '+%-d %B')

## What happened
(Two or three sentences for somebody who was not there.)

## Effect
(Who noticed it, and for how long? Were readings lost?)

## Timeline
(At least four lines. Begin each line with a time, for example 09:05.)

## Causes
(At least two lines. What made this incident possible?)

## What we change
(At least two lines. What do we do, and who does it?)
R

begin() {
  systemctl daemon-reload
  systemctl -q enable --now watchman
  for i in {1..20}; do
    [ "$(cat /var/lib/watchman/log 2> /dev/null | wc -l)" -ge 4 ] && break
    sleep 0.5
  done
  date +%s > "$D/started"
  cd /home/tomas
  runuser -u tomas -- sudo -n systemctl enable --now camera.service 2> /dev/null
}
quiet begin
echo "It is $(date +%H:%M). The watchman is running."
END
