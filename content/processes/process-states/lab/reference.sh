# The relay never waits. End the parent, not its dead children.
as pat pkill -TERM -x -r S,R station-relay
# Only root can release the freeze. A pending KILL can now take effect.
if pgrep -r D -x cp >/dev/null; then
  fsfreeze --unfreeze /mnt/archive
fi
