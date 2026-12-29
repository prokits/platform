# A handler for TERM, and then a box with its own name, its own process numbers and its own /proc.
sed -i '3a trap "exit 0" TERM' /home/learner/box.sh
setsid unshare --uts --pid --fork --mount-proc /home/learner/box.sh > /dev/null 2>&1 < /dev/null &
wait_for 5 pgrep -x box.sh
sleep 1
