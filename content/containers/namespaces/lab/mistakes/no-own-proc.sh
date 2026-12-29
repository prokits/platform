# fails at: The box sees only its own processes
sed -i '3a trap "exit 0" TERM' /home/learner/box.sh
setsid unshare --uts --pid --fork /home/learner/box.sh > /dev/null 2>&1 < /dev/null &
sleep 2
