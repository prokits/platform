# fails at: The program map.py of pat has ended
wait_for 12 test -s /srv/pressure-map/map.part
pkill -STOP -u pat -x 'map\.py'
pkill -TERM -u pat -x 'map\.py'
pkill -KILL -u pat -x 'watch\.py'
kill -HUP "$(pidof station-api)"
