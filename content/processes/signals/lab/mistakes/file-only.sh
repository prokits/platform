# fails at: The API reports wind in knots
wait_for 12 test -s /srv/pressure-map/map.part
as pat pkill -TERM -x 'map\.py'
as pat pkill -KILL -x 'watch\.py'
