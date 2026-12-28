# fails at: The program watch.py of pat has ended
wait_for 12 test -s /srv/pressure-map/map.part
pkill -TERM -u pat -x 'map\.py|watch\.py'
kill -HUP "$(pidof station-api)"
sleep 1
