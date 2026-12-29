# Run as root. End the parent of the zombies. systemd then asks for the exit status of all its children.
as pat pkill -TERM -x -r S,R station-relay

# The program cp waits until the filesystem accepts changes again. fsfreeze prints an error if it is not frozen.
if pgrep -r D -x cp >/dev/null; then
  fsfreeze --unfreeze /mnt/archive
  wait_for 5 eval '! pgrep -x cp'
fi

# If cp got the signal KILL before, the file is empty. Make the copy again.
cmp -s /etc/station/station.conf /mnt/archive/station.conf ||
  as pat cp /etc/station/station.conf /mnt/archive/
