# fails at: gull: pat's account is closed, whatever the settings of `sshd` say
# An end that is still to come.
groupadd ssh-users && usermod -aG ssh-users learner
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
usermod -L -e 2027-01-31 pat
