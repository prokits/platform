# fails at: No process is stuck in the state D
wait_for 5 pgrep -r D -x cp
as pat pkill -TERM -r S,R -x station-relay
as pat pkill -KILL -r D -x cp
