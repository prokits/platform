# fails at: The watcher has stopped
wait_for 12 test -s /srv/pressure-map/map.part
as pat pkill -TERM -x 'map\.py|watch\.py'
as pat kill -HUP "$(pidof station-api)"
