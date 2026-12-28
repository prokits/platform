# fails at: gull: pat's account is closed, whatever the settings of `sshd` say
# The key is gone. The account and its password are as they were.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
rm -f /home/pat/.ssh/authorized_keys
