# fails at: gull: with your settings only you may log in
# tomas was put into the group for later.
groupadd ssh-users && usermod -aG ssh-users learner && usermod -aG ssh-users tomas
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
