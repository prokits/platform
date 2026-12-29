# fails at: The first process of the box has the number 1
sed -i '3a trap "exit 0" TERM' /home/learner/box.sh
setsid unshare --uts /home/learner/box.sh > /dev/null 2>&1 < /dev/null &
sleep 2
