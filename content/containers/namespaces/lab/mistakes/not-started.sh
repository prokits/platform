# fails at: A box with the name box is running
sed -i '3a trap "exit 0" TERM' /home/learner/box.sh
