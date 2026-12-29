# fails at: The copy of station.conf is complete
wait_for 5 pgrep -r D -x cp
as pat pkill -KILL -r D -x cp
as pat pkill -TERM -r S,R -x station-relay
fsfreeze -u /mnt/archive
sleep 1
