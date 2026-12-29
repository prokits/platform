# check: station
# fails at: Every user still has their account and their groups
# Without -a the new group takes the place of all others. In a new session the learner is not in the group sudo any more.
echo 'amara ALL=(root) NOPASSWD: /usr/bin/systemctl restart station-collect.service, /usr/bin/journalctl -u station-collect.service --no-pager' > /etc/sudoers.d/amara
chmod 440 /etc/sudoers.d/amara
groupadd ssh-users
usermod -G ssh-users learner
