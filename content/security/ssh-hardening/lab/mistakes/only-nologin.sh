# fails at: gull: the account pat is closed
# No shell for pat. A tunnel needs none.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
usermod -L -s /usr/sbin/nologin pat
