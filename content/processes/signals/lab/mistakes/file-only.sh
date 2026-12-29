# fails at: station-api gives the wind in knots
wait_for 12 test -s /srv/pressure-map/map.part
pkill -TERM -u pat -x 'map\.py'
pkill -KILL -u pat -x 'watch\.py'
sleep 1
