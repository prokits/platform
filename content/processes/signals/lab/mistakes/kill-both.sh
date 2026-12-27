# fails at: No lock or unfinished map
wait_for 12 test -s /srv/pressure-map/map.part
as pat pkill -KILL -x 'map\.py|watch\.py'
as pat kill -HUP "$(pidof station-api)"
