# fails at: station-api was not interrupted
wait_for 12 test -s /srv/pressure-map/map.part
pkill -TERM -u pat -x 'map\.py'
pkill -KILL -u pat -x 'watch\.py'
kill -TERM "$(pidof station-api)"
as pat setsid -f station-api </dev/null >/dev/null 2>&1 9>&-
wait_for 5 pidof station-api
