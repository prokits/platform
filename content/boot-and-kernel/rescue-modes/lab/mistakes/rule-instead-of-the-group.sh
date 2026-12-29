# fails at: The right comes from the group sudo
echo 'learner ALL=(ALL:ALL) NOPASSWD: ALL' > /etc/sudoers.d/learner
chmod 440 /etc/sudoers.d/learner
