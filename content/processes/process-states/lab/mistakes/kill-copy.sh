# fails at: No uninterruptible waits
wait_for 5 pgrep -r D -x cp
as pat pkill -KILL -r D -x cp
