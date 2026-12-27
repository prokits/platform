# fails at: Pat can write to the archive
as pat pkill -TERM -r S,R -x station-relay
fsfreeze -u /mnt/archive
sleep 1
fsfreeze -f /mnt/archive
