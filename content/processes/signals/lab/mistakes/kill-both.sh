# fails at: It has left no files behind
wait_for 12 test -s /srv/pressure-map/map.part
pkill -KILL -u pat -x 'map\.py|watch\.py'
kill -HUP "$(pidof station-api)"
sleep 1
