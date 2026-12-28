# Lesson 6.4: pat has a program that never asks for the exit status of its children, and a copy that cannot be finished.
# The marker lives as long as the machine is on. If it exists, leave everything as the learner has left it.
[[ ! -e /run/station-states.ready ]] || return 0

cat > /usr/local/bin/station-relay <<'PY'
#!/usr/bin/python3 -S
# Sends the readings to the harbour. Not finished yet:
# the children end without sending anything.
import os
import time

for reading in range(40):
    if os.fork() == 0:
        os._exit(0)
    time.sleep(6)

while True:
    time.sleep(60)
PY
chmod 755 /usr/local/bin/station-relay

image=/run/station-archive.img
mkdir -p /mnt/archive
if ! mountpoint -q /mnt/archive; then
  if [[ ! -e $image ]]; then
    # The root directory of this filesystem belongs to pat from the beginning.
    mkfs.ext4 -q -F -E root_owner=1001:1001 "$image" 8M || return 1
  fi
  mount -o loop "$image" /mnt/archive || return 1
fi
fsfreeze --freeze /mnt/archive || return 1

# The two programs must not keep the input, the output or the files of this script open.
setpriv --reuid=pat --regid=pat --init-groups sh -c '
  setsid -f station-relay
  setsid -f cp /etc/station/station.conf /mnt/archive/
' </dev/null >/dev/null 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&-
: > /run/station-states.ready
