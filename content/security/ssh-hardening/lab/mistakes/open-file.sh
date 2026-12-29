# fails at: desk: you can log in with your key
# Everything is closed, and learner's own file of keys can be changed by others. sshd does not go by it, and no password is
# left to fall back on.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat
chmod 666 /home/learner/.ssh/authorized_keys
