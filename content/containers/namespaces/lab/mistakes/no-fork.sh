# fails at: A box with the name box is running
sed -i '3a trap "exit 0" TERM' /home/learner/box.sh
setsid unshare --uts --pid /home/learner/box.sh > /dev/null 2>&1 < /dev/null &
sleep 2
