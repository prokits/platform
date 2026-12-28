# fails at: station-api was not interrupted
wait_for 12 test -s /srv/pressure-map/map.part
pkill -TERM -u pat
sleep 2
pkill -KILL -u pat
sleep 1
