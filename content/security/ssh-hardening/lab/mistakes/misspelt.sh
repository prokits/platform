# fails at: gull: the settings of the SSH server are correct
# One letter too many. The reload fails, and the old settings go on.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentification no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh || true
chage -E 0 pat
