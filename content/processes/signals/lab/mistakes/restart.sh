# fails at: The original API is running
wait_for 12 test -s /srv/pressure-map/map.part
as pat pkill -TERM -x 'map\.py'
as pat pkill -KILL -x 'watch\.py'
as pat kill -TERM "$(pidof station-api)"
as pat setsid -f station-api </dev/null >/dev/null 2>&1 9>&-
wait_for 5 pidof station-api
