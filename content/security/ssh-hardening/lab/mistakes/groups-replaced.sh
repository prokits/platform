# fails at: gull: with your settings only you may log in
# -G without -a: learner is in the new group, and in no other. That was the last account with sudo.
groupadd ssh-users && usermod -G ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
