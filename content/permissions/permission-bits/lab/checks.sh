# Lesson 5.1: ownership and permission bits.

answer_device_group() { stat -c %G /dev/ttyS1; }

# pat goes along the path /home/learner/bits/note.txt and cannot get through the home directory.
answer_stops() { printf '%s\n' learner "$HOME_L" "$HOME_L/" '~' '~/' /learner home/learner; }
