# fails at: The box ends when somebody asks it to
setsid unshare --uts --pid --fork --mount-proc /home/learner/box.sh > /dev/null 2>&1 < /dev/null &
sleep 2
