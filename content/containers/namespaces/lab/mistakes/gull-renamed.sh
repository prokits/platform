# fails at: gull still has its own name
sed -i '3a trap "exit 0" TERM' /home/learner/box.sh
setsid unshare --pid --fork --mount-proc /home/learner/box.sh > /dev/null 2>&1 < /dev/null &
sleep 2
