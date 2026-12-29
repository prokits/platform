# fails at: There are no zombies any more
wait_for 5 pgrep -r Z -x station-relay
as pat pkill -KILL -r Z -x station-relay
fsfreeze --unfreeze /mnt/archive
